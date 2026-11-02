import unittest
from src.core import readiness_logging as diagnostic


class ReadinessLoggingTests(unittest.TestCase):
    def setUp(self):
        diagnostic._last.clear()

    def test_logs_dependency_without_exception_message(self):
        with self.assertLogs('uvicorn.error', level='WARNING') as logs:
            diagnostic.log_dependency_failure('redis', ConnectionError('rediss://user:private-password@host'))
        output = '\n'.join(logs.output)
        self.assertIn('dependency=redis', output)
        self.assertIn('error_type=ConnectionError', output)
        self.assertNotIn('private-password', output)
        self.assertNotIn('rediss://', output)

    def test_sqlstate_comes_from_original_error(self):
        class DatabaseError(Exception):
            pgcode = '28P01'
        class Wrapper(Exception):
            orig = DatabaseError('secret')
        with self.assertLogs('uvicorn.error', level='WARNING') as logs:
            diagnostic.log_dependency_failure('database', Wrapper())
        self.assertIn('sqlstate=28P01', logs.output[0])
        self.assertNotIn('secret', logs.output[0])

    def test_repeated_identical_failures_are_throttled(self):
        with self.assertLogs('uvicorn.error', level='WARNING') as logs:
            diagnostic.log_dependency_failure('database', TimeoutError())
            diagnostic.log_dependency_failure('database', TimeoutError())
            diagnostic.log_dependency_failure('database', TypeError())
        self.assertEqual(len(logs.output), 2)


if __name__ == '__main__':
    unittest.main()
