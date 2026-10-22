"""Encode ordered CAT answers as padded (concept, correctness) sequences.

Each batch contains integer arrays with shape [sessions, steps]. A training
process can pass them directly to torch.tensor(..., dtype=torch.long), using
mask to exclude padding. Concept index 0 is reserved for padding.
"""

from collections import OrderedDict


def encode_interactions(rows, vocabulary, batch_size=32):
    """Rows are (session_id, topic_id, is_correct, interaction_id) in time order."""
    if batch_size < 1:
        raise ValueError("batch_size must be positive")
    sequences = OrderedDict()
    for session_id, topic_id, is_correct, _ in rows:
        concept = vocabulary[str(topic_id)]
        sequences.setdefault(str(session_id), []).append((concept, int(is_correct)))

    sessions = list(sequences.items())
    batches = []
    for offset in range(0, len(sessions), batch_size):
        chunk = sessions[offset:offset + batch_size]
        width = max(len(answers) for _, answers in chunk)
        concept_ids, correctness, mask, lengths = [], [], [], []
        for _, answers in chunk:
            length = len(answers)
            lengths.append(length)
            concept_ids.append([concept for concept, _ in answers] + [0] * (width - length))
            correctness.append([correct for _, correct in answers] + [0] * (width - length))
            mask.append([1] * length + [0] * (width - length))
        batches.append({
            "ct": concept_ids,
            "rt": correctness,
            "mask": mask,
            "lengths": lengths,
            "session_ids": [session_id for session_id, _ in chunk],
            "shape": [len(chunk), width],
        })
    return {"format_version": 1, "padding_concept_id": 0, "dtype": "int64", "batches": batches}


def to_torch_tensors(batch):
    """Convert one stored batch in a PyTorch training environment."""
    import torch

    return {
        "ct": torch.tensor(batch["ct"], dtype=torch.long),
        "rt": torch.tensor(batch["rt"], dtype=torch.long),
        "mask": torch.tensor(batch["mask"], dtype=torch.bool),
        "lengths": torch.tensor(batch["lengths"], dtype=torch.long),
    }


def build_student_batches(student_id, database_url, batch_size=32):
    """Rebuild the student's batch snapshot inside one serialized transaction."""
    import psycopg2
    from psycopg2.extras import Json

    connection = psycopg2.connect(database_url.replace("postgresql+psycopg2://", "postgresql://"))
    try:
        with connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_xact_lock(%s, hashtext(%s))", (310005, student_id))
                cursor.execute("""
                    SELECT i.session_id::text, q.topic_id::text, i.is_correct, i.id
                    FROM user_interactions AS i
                    JOIN cat_sessions AS s ON s.id = i.session_id
                    JOIN questions AS q ON q.id = i.question_id
                    WHERE i.student_id = %s AND s.student_id = %s
                    ORDER BY s.started_at, s.id, i.step_number, i.id
                """, (student_id, student_id))
                rows = cursor.fetchall()
                if not rows:
                    return {"student_id": student_id, "interaction_count": 0, "sequence_count": 0}

                topics = sorted({row[1] for row in rows})
                for topic_id in topics:
                    cursor.execute("""
                        INSERT INTO concept_vocabulary (topic_id) VALUES (%s)
                        ON CONFLICT (topic_id) DO NOTHING
                    """, (topic_id,))
                cursor.execute("SELECT id, topic_id::text FROM concept_vocabulary WHERE topic_id = ANY(%s::uuid[])",
                               (topics,))
                vocabulary = {topic_id: concept_id for concept_id, topic_id in cursor.fetchall()}
                payload = encode_interactions(rows, vocabulary, batch_size)
                cursor.execute("""
                    INSERT INTO interaction_tensor_batches
                        (student_id, source_last_interaction_id, interaction_count, sequence_count, payload)
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT (student_id) DO UPDATE SET
                        source_last_interaction_id = EXCLUDED.source_last_interaction_id,
                        interaction_count = EXCLUDED.interaction_count,
                        sequence_count = EXCLUDED.sequence_count,
                        payload = EXCLUDED.payload,
                        updated_at = NOW()
                """, (student_id, max(row[3] for row in rows), len(rows),
                      sum(len(batch["session_ids"]) for batch in payload["batches"]), Json(payload)))
                return {"student_id": student_id, "interaction_count": len(rows),
                        "sequence_count": sum(len(batch["session_ids"]) for batch in payload["batches"]),
                        "batch_shapes": [batch["shape"] for batch in payload["batches"]]}
    finally:
        connection.close()
