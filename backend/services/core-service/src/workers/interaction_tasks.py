"""Durable outbox dispatcher and incremental, restart-safe PyTorch snapshots."""
from datetime import datetime, timedelta, timezone
import logging
import math
import os
import pickle
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import create_engine, or_, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from src.core.config import settings
from src.models.assessment import UserInteraction
from src.models.encoding import ConceptIndex, InteractionEncodingState
from src.workers.celery_app import celery_app

logger = logging.getLogger(__name__)
ENCODING_VERSION = 1


def session_factory():
    # No pooled connections cross Celery fork/process boundaries.
    return sessionmaker(create_engine(settings.SYNC_DATABASE_URL, poolclass=NullPool), expire_on_commit=False)


def dirty_condition():
    return or_(InteractionEncodingState.requested_through > InteractionEncodingState.encoded_through,
               InteractionEncodingState.encoding_version != ENCODING_VERSION,
               InteractionEncodingState.sequence_length != settings.ENCODING_SEQUENCE_LENGTH)


@celery_app.task(name='tasks.dispatch_interaction_encoding', autoretry_for=(Exception,),
                 retry_backoff=True, retry_jitter=True, max_retries=5)
def dispatch_interaction_encoding():
    now = datetime.now(timezone.utc)
    with session_factory().begin() as db:
        rows = db.scalars(select(InteractionEncodingState).where(
            dirty_condition(), or_(InteractionEncodingState.next_attempt_at.is_(None),
                                  InteractionEncodingState.next_attempt_at <= now)
        ).order_by(InteractionEncodingState.updated_at).limit(100).with_for_update(skip_locked=True)).all()
        students = [str(row.student_id) for row in rows]
        for row in rows:
            # A lost publish or worker crash is rediscovered after this lease.
            row.next_attempt_at = now + timedelta(seconds=60)
    for student in students:
        encode_interactions.delay(student)
    return {'dispatched': len(students)}


def encode_student(student_id, task_id, factory=None, output_dir=None, sequence_length=None):
    import torch
    from src.services.sequence_encoding import encode_batch, MAPPING_VERSION

    factory = factory or session_factory()
    output = Path(output_dir or settings.ENCODING_OUTPUT_DIR).resolve()
    length = sequence_length or settings.ENCODING_SEQUENCE_LENGTH
    student = UUID(str(student_id))
    with factory.begin() as db:
        # Advisory lock excludes duplicate encoders, without blocking the API's
        # outbox update while tensors are computed or written to disk.
        locked = db.scalar(text('SELECT pg_try_advisory_xact_lock(:key)'),
                           {'key': int.from_bytes(student.bytes[:8], 'big', signed=True)})
        if not locked:
            return {'status': 'BUSY'}
        state = db.get(InteractionEncodingState, student)
        if state is None:
            return {'status': 'IDLE'}
        watermark = state.requested_through
        path = output / state.artifact_path if state.artifact_path else None
        reusable = (state.encoding_version == ENCODING_VERSION and state.sequence_length == length
                    and path is not None and path.is_file() and output in path.resolve().parents)
        previous = []
        after = 0
        if reusable:
            try:
                cached = torch.load(path, map_location='cpu', weights_only=True)
                if not isinstance(cached, dict) or not isinstance(cached['concept_mapping'], dict):
                    raise ValueError('Invalid snapshot structure')
                if (cached['student_ids'] != [str(student)] or cached['encoding_version'] != ENCODING_VERSION
                        or cached['encoded_through'] != state.encoded_through
                        or cached['sequence_length'] != length or cached['mapping_version'] != MAPPING_VERSION):
                    raise ValueError('Snapshot metadata mismatch')
                cached_events = cached['events']
                if (not isinstance(cached_events, list) or any(not isinstance(event, dict) for event in cached_events)
                        or len(cached_events) > length or len({event['id'] for event in cached_events}) != len(cached_events)
                        or any(type(event['id']) is not int or not 0 < event['id'] <= state.encoded_through
                               for event in cached_events)
                        or cached_events != sorted(cached_events, key=lambda event: (event['created_at'], event['id']))):
                    raise ValueError('Invalid cached interaction ordering')
                expected = encode_batch([[(event['concept_id'], event['response']) for event in cached_events]],
                                        cached['concept_mapping'], length)
                if cached['padding_index'] != 0 or cached['mapping_revision'] != max(cached['concept_mapping'].values(), default=0) or any(
                    not isinstance(cached[key], torch.Tensor) or cached[key].dtype != tensor.dtype
                    or not torch.equal(cached[key], tensor) for key, tensor in expected.items()
                ):
                    raise ValueError('Snapshot tensor contract mismatch')
                previous = cached['events']
                after = state.encoded_through
                if after >= watermark:
                    if state.status != 'READY' or state.last_error is not None:
                        db.execute(update(InteractionEncodingState).where(
                            InteractionEncodingState.student_id == student,
                            InteractionEncodingState.requested_through == watermark).values(
                                status='READY', failures=0, last_error=None, next_attempt_at=None, last_task_id=task_id))
                    return {'status': 'UNCHANGED', 'encoded_through': watermark}
            except (OSError, ValueError, KeyError, TypeError, RuntimeError, EOFError, pickle.UnpicklingError):
                logger.warning('Rebuilding missing or invalid encoding snapshot for %s', student)
        # Existing rows with unknown concepts stay untouched, never inferred
        # from a question that might have been edited since the original test.
        rows = db.scalars(select(UserInteraction).where(
            UserInteraction.student_id == student, UserInteraction.id > after,
            UserInteraction.id <= watermark, UserInteraction.concept_id.is_not(None)
        ).order_by(UserInteraction.created_at.desc(), UserInteraction.id.desc()).limit(length)).all()
        events = previous + [{'id': row.id, 'concept_id': str(row.concept_id),
                              'response': int(row.is_correct), 'created_at': row.created_at.isoformat()}
                             for row in reversed(rows)]
        events = sorted(events, key=lambda event: (event['created_at'], event['id']))[-length:]
        concepts = sorted({event['concept_id'] for event in events})
        concept_uuids = [UUID(concept) for concept in concepts]
        existing = set(db.scalars(select(ConceptIndex.concept_id).where(ConceptIndex.concept_id.in_(concept_uuids))))
        for concept in concept_uuids:
            # Persistent append-only integer vocabulary, shared by all students.
            # Avoid consuming SERIAL values for concepts already in the map.
            if concept not in existing:
                db.execute(insert(ConceptIndex).values(concept_id=concept).on_conflict_do_nothing(
                    index_elements=['concept_id']))
        mapping = {str(row.concept_id): row.index for row in db.scalars(select(ConceptIndex).where(
            ConceptIndex.concept_id.in_(concept_uuids)))}
        batch = encode_batch([[(event['concept_id'], event['response']) for event in events]], mapping, length)
        batch.update(encoding_version=ENCODING_VERSION, mapping_version=MAPPING_VERSION,
                     mapping_revision=max(mapping.values(), default=0), concept_mapping=mapping,
                     padding_index=0, student_ids=[str(student)], encoded_through=watermark,
                     sequence_length=length, events=events)
        relative = Path(str(student)) / f'v{ENCODING_VERSION}-l{length}-{watermark}.pt'
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        temporary = destination.with_suffix(f'.{uuid4().hex}.tmp')
        try:
            with temporary.open('wb') as handle:
                torch.save(batch, handle)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(temporary, destination)
        finally:
            temporary.unlink(missing_ok=True)
        # Update only encoder-owned fields. A newer API watermark is preserved.
        db.execute(update(InteractionEncodingState).where(InteractionEncodingState.student_id == student).values(
            encoded_through=watermark, encoding_version=ENCODING_VERSION, sequence_length=length,
            status='READY', artifact_path=relative.as_posix(), last_task_id=task_id,
            failures=0, last_error=None, next_attempt_at=None, updated_at=datetime.now(timezone.utc)))
        logger.info('Encoded student=%s through=%s steps=%s', student, watermark, len(events))
        return {'status': 'READY', 'encoded_through': watermark, 'sequence_length': len(events)}


@celery_app.task(bind=True, name='tasks.encode_interactions', autoretry_for=(Exception,),
                 retry_backoff=True, retry_backoff_max=60, retry_jitter=True, max_retries=5,
                 acks_late=True, reject_on_worker_lost=True)
def encode_interactions(self, student_id):
    checkpoint = None
    try:
        with session_factory()() as db:
            checkpoint = db.execute(select(InteractionEncodingState.encoded_through,
                                           InteractionEncodingState.last_task_id).where(
                InteractionEncodingState.student_id == UUID(student_id))).one_or_none()
        from src.services.interaction_batches import build_student_batches
        # Export first: any failure leaves the durable watermark dirty for Beat.
        build_student_batches(student_id, settings.SYNC_DATABASE_URL)
        return encode_student(student_id, self.request.id)
    except Exception as exc:
        logger.exception('Interaction encoding failed for student=%s', student_id)
        try:
            with session_factory().begin() as db:
                condition = [InteractionEncodingState.student_id == UUID(student_id)]
                if checkpoint is not None:
                    # An older failed delivery must not overwrite a newer success.
                    condition.extend([
                        InteractionEncodingState.encoded_through == checkpoint.encoded_through,
                        InteractionEncodingState.last_task_id.is_not_distinct_from(checkpoint.last_task_id),
                    ])
                else:
                    condition.append(dirty_condition())
                db.execute(update(InteractionEncodingState).where(*condition).values(
                    status='RETRY' if self.request.retries < self.max_retries else 'FAILED',
                    failures=InteractionEncodingState.failures + 1, last_error=type(exc).__name__,
                    last_task_id=self.request.id,
                    next_attempt_at=datetime.now(timezone.utc) + timedelta(minutes=5)))
        except Exception:
            logger.exception('Could not record task failure; outbox remains pending')
        raise


@celery_app.task(bind=True, name='tasks.recalculate_student_mastery', autoretry_for=(Exception,),
                 retry_backoff=True, max_retries=3, acks_late=True)
def recalculate_student_mastery(self, student_id: str):
    """
    Task chạy ngầm: Gom toàn bộ log tương tác của học sinh để cập nhật
    điểm số thành thạo 16 chuyên đề Sử bằng mô hình Deep Knowledge Tracing (PyTorch SAKT+GKT).
    """
    import httpx
    from src.models.assessment import UserInteraction, StudentTopicMastery
    from sqlalchemy.dialects.postgresql import insert

    student_uuid = UUID(str(student_id))
    factory = session_factory()

    with factory.begin() as db:
        interactions = db.scalars(
            select(UserInteraction)
            .where(UserInteraction.student_id == student_uuid, UserInteraction.concept_id.is_not(None))
            .order_by(UserInteraction.created_at.asc(), UserInteraction.id.asc())
        ).all()

        if not interactions:
            logger.info("Student %s chưa có tương tác; giữ nguyên trạng thái mastery.", student_id)
            return {"status": "EMPTY", "updated_topics": 0}

        payload = {
            "interactions": [
                {"topic_id": str(row.concept_id), "is_correct": int(row.is_correct)}
                for row in interactions
            ]
        }

    ai_url = f"{settings.AI_ENGINE_URL.rstrip('/')}/kt/predict-mastery"
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(ai_url, json=payload, headers={'X-Studio-Token': settings.STUDIO_INTERNAL_TOKEN})
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.error("Không kết nối được AI Engine tại %s: %s", ai_url, exc)
        raise

    mastery_by_id = data.get("mastery_by_id", {})
    if not mastery_by_id:
        raise ValueError('AI Engine did not return a mastery vector')

    now = datetime.now(timezone.utc)
    updated_count = 0

    with factory.begin() as db:
        from src.models.knowledge import HistoricalTopic
        expected_ids = {str(value) for value in db.scalars(select(HistoricalTopic.id)).all()}
        if any(
                not isinstance(score, (int, float)) or not math.isfinite(score) or not 0 <= score <= 1
                for score in mastery_by_id.values()):
            raise ValueError('AI mastery vector must contain finite scores in [0, 1]')
        matched_mastery = {tid: score for tid, score in mastery_by_id.items() if tid in expected_ids}
        if not matched_mastery:
            raise ValueError('AI mastery vector did not match any topic in database')
        db.execute(text('SELECT pg_advisory_xact_lock(:key)'),
                   {'key': int.from_bytes(student_uuid.bytes[:8], 'big', signed=True)})
        current_ids = db.scalars(select(UserInteraction.id).where(
            UserInteraction.student_id == student_uuid, UserInteraction.concept_id.is_not(None))).all()
        if set(current_ids) != {row.id for row in interactions}:
            raise RuntimeError('Interactions changed during inference; retry with the latest sequence')
        now = datetime.now(timezone.utc)
        # Tính streak đúng liên tiếp cho từng topic
        topic_streaks = {}
        for row in interactions:
            tid = str(row.concept_id)
            if row.is_correct:
                topic_streaks[tid] = topic_streaks.get(tid, 0) + 1
            else:
                topic_streaks[tid] = 0

        for topic_id_str, score in matched_mastery.items():
            try:
                topic_uuid = UUID(topic_id_str)
            except ValueError:
                continue

            score = float(score)
            if score >= 0.80:
                color = "GREEN"
            elif score >= 0.60:
                color = "YELLOW"
            else:
                color = "RED"

            streak = topic_streaks.get(topic_id_str, 0)

            stmt = insert(StudentTopicMastery).values(
                id=uuid4(),
                student_id=student_uuid,
                topic_id=topic_uuid,
                mastery_score=score,
                color_status=color,
                consecutive_correct_streak=streak,
                last_assessment_at=now
            )
            stmt = stmt.on_conflict_do_update(
                constraint='uq_student_topic_mastery',
                set_={
                    'mastery_score': stmt.excluded.mastery_score,
                    'color_status': stmt.excluded.color_status,
                    'consecutive_correct_streak': stmt.excluded.consecutive_correct_streak,
                    'last_assessment_at': stmt.excluded.last_assessment_at,
                }
            )
            db.execute(stmt)
            updated_count += 1

    logger.info("Deep Knowledge Tracing: Đã cập nhật %d chuyên đề cho học sinh %s (AI latency: %s ms)",
                updated_count, student_id, data.get("inference_time_ms"))
    return {
        "status": "SUCCESS",
        "student_id": str(student_id),
        "updated_topics": updated_count,
        "summary": data.get("summary")
    }

