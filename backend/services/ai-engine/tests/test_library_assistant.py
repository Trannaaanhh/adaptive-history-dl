"""Provider-boundary tests; never call Gemini."""
import json,os,asyncio
from unittest.mock import patch
import unittest
from fastapi import HTTPException
from question_generator import LearningInput,learning_assistant
class Response:
    status_code=200
    def raise_for_status(self):pass
    def json(self):return {'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':json.dumps(self.result)}]}}],'modelVersion':'test-provider'}
class Client:
    def __init__(self,*a,**kw):pass
    async def __aenter__(self):return self
    async def __aexit__(self,*a):pass
    async def post(self,*a,**kw):return Response()
def call(result,mode='chat'):
    Response.result=result
    with patch.dict(os.environ,{'STUDIO_INTERNAL_TOKEN':'test-secret','GEMINI_API_KEY':'test','GEMINI_MODEL':'test'}),patch('question_generator.httpx.AsyncClient',Client):
        return asyncio.run(learning_assistant(LearningInput(mode=mode,source='Verified source quote.',message='Explain',answer='Student answer',rubric=[{'label':'Evidence','max_score':10}]),'test-secret'))
def test_grounded_response():
    result=call({'answer':'Explanation','quotes':['Verified source quote.']})
    assert result['official'] is False and result['model_version']=='test-provider'
def test_invented_quote_rejected():
    with unittest.TestCase().assertRaises(HTTPException) as exc:call({'answer':'Explanation','quotes':['invented']})
    assert exc.exception.status_code==502
def test_out_of_bounds_score_rejected():
    with unittest.TestCase().assertRaises(HTTPException) as exc:call({'answer':'Explanation','quotes':[],'scores':[11]},'essay')
    assert exc.exception.status_code==502
def test_valid_score_remains_proposal():
    assert call({'answer':'Explanation','quotes':['Verified source quote.'],'scores':[8]},'essay')['official'] is False
def test_authentication_required():
    with patch.dict(os.environ,{'STUDIO_INTERNAL_TOKEN':'valid'}):
        with unittest.TestCase().assertRaises(HTTPException) as exc:asyncio.run(learning_assistant(LearningInput(source='text',mode='chat',message='Explain'),'wrong'))
        assert exc.exception.status_code==403

if __name__ == "__main__":
    tests=[v for k,v in globals().copy().items() if k.startswith("test_") and callable(v)]
    for test in tests:test()
    print("PASS",len(tests),"provider boundary tests")
