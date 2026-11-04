import os
import unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from src.internal_access import configure_internal_access


class InternalAccessTests(unittest.TestCase):
    def test_tunnel_protects_inference_and_preserves_probes(self):
        token = 'test-only-' + 'x' * 32
        app = FastAPI()
        with patch.dict(os.environ, {'AI_REQUIRE_INTERNAL_TOKEN': 'true', 'STUDIO_INTERNAL_TOKEN': token}):
            configure_internal_access(app)
        app.get('/health')(lambda: {'status': 'OK'})
        app.post('/predict-mastery')(lambda: {'status': 'OK'})
        with TestClient(app) as client:
            self.assertEqual(client.get('/health').status_code, 200)
            self.assertEqual(client.post('/predict-mastery').status_code, 401)
            self.assertEqual(client.post('/predict-mastery', headers={'X-Studio-Token': 'wrong'}).status_code, 401)
            self.assertEqual(client.get('/docs').status_code, 401)
            self.assertEqual(client.post('/predict-mastery', headers={'X-Studio-Token': token}).status_code, 200)

    def test_tunnel_rejects_missing_secret(self):
        with patch.dict(os.environ, {'AI_REQUIRE_INTERNAL_TOKEN': 'true', 'STUDIO_INTERNAL_TOKEN': ''}):
            with self.assertRaises(RuntimeError):
                configure_internal_access(FastAPI())

    def test_local_mode_preserves_existing_behavior(self):
        app = FastAPI()
        with patch.dict(os.environ, {'AI_REQUIRE_INTERNAL_TOKEN': 'false'}):
            configure_internal_access(app)
        app.get('/local')(lambda: {'status': 'OK'})
        with TestClient(app) as client:
            self.assertEqual(client.get('/local').status_code, 200)


if __name__ == '__main__':
    unittest.main()
