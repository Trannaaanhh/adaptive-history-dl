import os
import unittest
from unittest.mock import patch
import httpx
from fastapi import HTTPException
from src.question_generator import generate,gemini_generate,GenerationInput

class GeneratorSecurityTests(unittest.IsolatedAsyncioTestCase):
    def payload(self):
        return GenerationInput(sources=[{'text':'technical fixture'}],matrix={'RECALL':1})

    async def test_default_internal_secret_is_rejected(self):
        with patch.dict(os.environ,{},clear=True):
            with self.assertRaises(HTTPException) as error:
                await generate(self.payload(),x_studio_token='ptit_studio_internal_secret_token_2026')
        self.assertEqual(error.exception.status_code,403)

    async def test_missing_provider_is_not_simulated(self):
        with patch.dict(os.environ,{'STUDIO_INTERNAL_TOKEN':'fixture-token'},clear=True):
            with self.assertRaises(HTTPException) as error:
                await generate(self.payload(),x_studio_token='fixture-token')
        self.assertEqual(error.exception.status_code,503)

    async def test_rate_limit_does_not_switch_provider(self):
        await self.provider_failure(429,429)

    async def test_missing_model_does_not_guess_another_model(self):
        await self.provider_failure(404,502)

    async def provider_failure(self,code,expected):
        requests=[]
        class Client:
            async def __aenter__(self):return self
            async def __aexit__(self,*args):pass
            async def post(self,url,**kwargs):
                requests.append(url)
                return httpx.Response(code,request=httpx.Request('POST',url))
        with patch.dict(os.environ,{'GEMINI_MODEL':'configured-model','GEMINI_API_KEY':'test-only'},clear=True),patch('src.question_generator.httpx.AsyncClient',return_value=Client()):
            with self.assertRaises(HTTPException) as error:await gemini_generate(self.payload())
        self.assertEqual(error.exception.status_code,expected)
        self.assertEqual(len(requests),1)
        self.assertIn('/configured-model:generateContent',requests[0])
