import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "services" / "core-service"))

from src.services.interaction_batches import encode_interactions


class InteractionBatchTests(unittest.TestCase):
    def test_groups_sessions_and_pads_concept_response_pairs(self):
        rows = [
            ("session-a", "topic-1", True, 1),
            ("session-a", "topic-2", False, 2),
            ("session-b", "topic-2", True, 3),
        ]
        result = encode_interactions(rows, {"topic-1": 7, "topic-2": 9}, batch_size=2)
        batch = result["batches"][0]
        self.assertEqual(batch["shape"], [2, 2])
        self.assertEqual(batch["ct"], [[7, 9], [9, 0]])
        self.assertEqual(batch["rt"], [[1, 0], [1, 0]])
        self.assertEqual(batch["mask"], [[1, 1], [1, 0]])
        self.assertEqual(batch["lengths"], [2, 1])
        self.assertEqual(batch["session_ids"], ["session-a", "session-b"])

    def test_empty_and_invalid_batch_size(self):
        self.assertEqual(encode_interactions([], {})["batches"], [])
        with self.assertRaises(ValueError):
            encode_interactions([], {}, batch_size=0)


if __name__ == "__main__":
    unittest.main()
