"""Fast checks for student-level split and the training loss contract."""
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np
import torch
from torch.utils.data import DataLoader


SCRIPT = Path(__file__).resolve().parents[1] / "training" / "train_kaggle.py"
spec = importlib.util.spec_from_file_location("train_kaggle", SCRIPT)
trainer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trainer)
PREPARE = SCRIPT.with_name('prepare_history_csv.py')
prepare_spec = importlib.util.spec_from_file_location('prepare_history_csv', PREPARE)
preparer = importlib.util.module_from_spec(prepare_spec)
prepare_spec.loader.exec_module(preparer)


class KagglePipelineTests(unittest.TestCase):
    def test_csv_reconstruction_and_legacy_encoding(self):
        with TemporaryDirectory() as directory:
            source = Path(directory) / 'responses.csv'
            source.write_text('student_id,order_id,topic_code,topic_idx,is_correct\n'
                              's2,2,B,15,0\n'
                              's1,2,B,15,1\n'
                              's1,1,A,0,0\n'
                              's2,1,A,0,1\n'
                              's3,1,A,0,0\n'
                              's3,2,B,15,1\n', encoding='utf-8')
            concepts, responses, masks, students, summary = preparer.build_sequences(
                source, {'A': 0, 'B': 15})
            self.assertEqual(students.tolist(), ['s1', 's2', 's3'])
            self.assertEqual(concepts[0, :2].tolist(), [1, 16])
            self.assertEqual(summary['interactions'], 6)
            self.assertEqual(trainer.encode_for_baseline(concepts, masks)[0, :2].tolist(), [0, 15])
            self.assertEqual(concepts[0, 2], 0)
            self.assertEqual(trainer.encode_for_baseline(concepts, masks)[0, 2], 0)

    def test_student_groups_do_not_overlap(self):
        students = np.repeat(np.arange(40), 2)
        train, validation, test = trainer.grouped_split(students, 2026)
        groups = [set(students[rows]) for rows in (train, validation, test)]
        self.assertFalse(groups[0] & groups[1])
        self.assertFalse(groups[0] & groups[2])
        self.assertFalse(groups[1] & groups[2])

    def test_one_epoch_uses_logits_and_valid_targets(self):
        concepts = np.tile(np.array([1, 2, 3, 4, 0, 0]), (8, 1))
        responses = np.array([[0, i % 2, (i + 1) % 2, i % 2, 0, 0] for i in range(8)])
        masks = np.tile(np.array([1, 1, 1, 1, 0, 0]), (8, 1))
        loader = DataLoader(trainer.KTSequences(concepts, responses, masks, np.arange(8)), batch_size=4)
        model = trainer.HistoryKTModel(16, 128, max_len=50, architecture_version=2)
        metrics = trainer.run_epoch(model, loader, torch.device("cpu"))
        self.assertEqual(metrics["n"], 24)
        self.assertTrue(0 <= metrics["auc"] <= 1)
        self.assertTrue(np.isfinite(metrics["loss"]))


if __name__ == "__main__":
    unittest.main()
