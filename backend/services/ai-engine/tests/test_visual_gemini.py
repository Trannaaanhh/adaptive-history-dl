"""Gemini boundary tests use synthetic images and never call Google."""
import asyncio,base64,io,json,os
from unittest.mock import patch
import httpx,pytest
from PIL import Image
from fastapi import HTTPException
from src.visual.gemini import Compare,compare,_CACHE,provider_status

def payload():
    b=io.BytesIO();Image.new('RGB',(128,128),'red').save(b,'JPEG');image=base64.b64encode(b.getvalue()).decode()
    return Compare(image_b64=image,candidates=[{'asset_id':'asset-a','title':'Verified technical fixture','description':'This is a verified technical source for unit testing.','source_url':'https://example.org/test','reference_image_b64':image}])
class Client:
    calls=0;status=200;result={}
    def __init__(self,*a,**k):pass
    async def __aenter__(self):return self
    async def __aexit__(self,*a):pass
    async def post(self,url,**kwargs):
        Client.calls+=1
        assert kwargs['headers']['x-goog-api-key']=='UNIT_TEST_KEY'
        assert len(kwargs['json']['contents'][0]['parts'])==4
        data={'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':json.dumps(Client.result)}]}}],'modelVersion':'UNIT_TEST_MODEL'}
        return httpx.Response(Client.status,json=data,request=httpx.Request('POST',url))
def run(result,status=200):
    _CACHE.clear();Client.result=result;Client.status=status;Client.calls=0
    with patch.dict(os.environ,{'VISUAL_GEMINI_ENABLED':'true','GEMINI_API_KEY':'UNIT_TEST_KEY','GEMINI_MODEL':'unit-test-model'}),patch('src.visual.gemini.httpx.AsyncClient',Client):return asyncio.run(compare(payload()))
def test_exact_source_explanation_only():
    r=run({'selected_asset_id':'asset-a','source_quotes':['verified technical source']})
    assert r['explanation']=='verified technical source' and r['output_kind']=='EXTRACTIVE_APPROVED_SOURCE'
def test_invented_identity_rejected():
    with pytest.raises(HTTPException) as e:run({'selected_asset_id':'invented','source_quotes':['verified technical source']})
    assert e.value.status_code==502
def test_invented_historical_quote_rejected():
    with pytest.raises(HTTPException) as e:run({'selected_asset_id':'asset-a','source_quotes':['An invented historical date']})
    assert e.value.status_code==502
def test_decline_does_not_invent_identity():
    r=run({'selected_asset_id':'','source_quotes':[]});assert r['status']=='DECLINED' and r['explanation']==''
def test_quota_does_not_retry():
    with pytest.raises(HTTPException) as e:run({},429)
    assert e.value.status_code==429 and Client.calls==1
def test_cache_reuses_only_identical_image_and_candidate_metadata():
    _CACHE.clear();Client.result={'selected_asset_id':'asset-a','source_quotes':['verified technical source']};Client.status=200;Client.calls=0
    with patch.dict(os.environ,{'VISUAL_GEMINI_ENABLED':'true','GEMINI_API_KEY':'UNIT_TEST_KEY','GEMINI_MODEL':'unit-test-model'}),patch('src.visual.gemini.httpx.AsyncClient',Client):
        asyncio.run(compare(payload()));r=asyncio.run(compare(payload()));assert r['cached'] and Client.calls==1
        changed=payload();changed.candidates[0].description='Changed metadata without old quote'
        with pytest.raises(HTTPException):asyncio.run(compare(changed))
        assert Client.calls==2
def test_disabled_provider_does_not_call_google():
    with patch.dict(os.environ,{'VISUAL_GEMINI_ENABLED':'false'}):
        assert not provider_status()['ready']
        with pytest.raises(HTTPException) as e:asyncio.run(compare(payload()))
        assert e.value.status_code==503
def test_invalid_image_rejected_before_network():
    _CACHE.clear();p=payload();p.image_b64='invalid'
    with patch.dict(os.environ,{'VISUAL_GEMINI_ENABLED':'true','GEMINI_API_KEY':'UNIT_TEST_KEY','GEMINI_MODEL':'unit-test-model'}):
        with pytest.raises(HTTPException) as e:asyncio.run(compare(p))
        assert e.value.status_code==422
