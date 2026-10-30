"""Regression checks for public topic IDs and autoregressive masking."""
import sys
import unittest
from pathlib import Path

import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.kt.model import HistoryKTModel


class KnowledgeTracingModelTests(unittest.TestCase):
    def test_corrected_gkt_topic_mapping_covers_endpoints(self):
        model = HistoryKTModel(architecture_version=2)
        ids = torch.arange(1, 17).unsqueeze(0)
        self.assertEqual(model._gkt_indices(ids).tolist(), [list(range(16))])

    def test_legacy_mapping_is_preserved_for_baseline(self):
        model = HistoryKTModel(architecture_version=1)
        self.assertEqual(model._gkt_indices(torch.tensor([[1, 16]])).tolist(), [[1, 15]])

    def test_causal_mask_blocks_future_positions(self):
        mask = HistoryKTModel()._create_causal_mask(3, torch.device('cpu'))
        self.assertTrue(bool(mask[0, 1]))
        self.assertFalse(bool(mask[2, 0]))


if __name__ == '__main__':
    unittest.main()
