import unittest
from src.kt.engine import KTInferenceEngine


class SupportedTopicTests(unittest.TestCase):
    def engine(self):
        engine=object.__new__(KTInferenceEngine)
        engine.is_ready=True;engine.model=object()
        engine.code_to_idx={'known':0};engine.id_to_idx={}
        return engine

    def test_unsupported_topic_is_rejected(self):
        with self.assertRaisesRegex(ValueError,'unsupported'):
            self.engine().predict([{'topic_id':'unknown','is_correct':1}])

    def test_mixed_sequence_is_not_silently_filtered(self):
        with self.assertRaisesRegex(ValueError,'unsupported'):
            self.engine().predict([{'topic_code':'known','is_correct':1},{'topic_id':'unknown','is_correct':0}])
