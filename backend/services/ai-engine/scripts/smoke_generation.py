"""Explicit one-request provider smoke test. Does not store educational content."""
import asyncio
import json
import os
import sys
import httpx
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from src.question_generator import generate,GenerationInput
from fastapi import HTTPException

async def main():
    if '--list-models' in sys.argv:
        async with httpx.AsyncClient(timeout=30) as client:
            response=await client.get('https://generativelanguage.googleapis.com/v1beta/models',headers={'x-goog-api-key':os.environ['GEMINI_API_KEY']})
        response.raise_for_status()
        print(json.dumps({'generate_content_models':[m['name'] for m in response.json().get('models',[])
            if 'generateContent' in m.get('supportedGenerationMethods',[])]}))
        return
    if '--model' in sys.argv:os.environ['GEMINI_MODEL']=sys.argv[sys.argv.index('--model')+1]
    text='Chiến dịch Điện Biên Phủ diễn ra từ ngày 13 tháng 3 đến ngày 7 tháng 5 năm 1954. Chiến dịch kéo dài 56 ngày.'
    payload=GenerationInput(sources=[{'document_id':'00000000-0000-4000-8000-000000000001','chunk_id':'0','text':text}],
        matrix={'RECALL':1},guidance='Chỉ tạo một câu nhận biết dựa trên đoạn trích này. Đây là kiểm thử kết nối, không xuất bản học liệu.')
    try:
        result=await generate(payload,x_studio_token=os.environ.get('STUDIO_INTERNAL_TOKEN',''))
        questions=result.get('questions',[])
        if len(questions)!=1 or any(q.get('source_quote','') not in text or not q.get('source_quote') for q in questions):
            raise ValueError('Provider response failed source/quantity validation')
        print(json.dumps({'status':'PASS','provider':'GEMINI','model_version':result['model_version'],
            'questions_count':len(questions),'source_quote_matches':True,'persisted':False},ensure_ascii=False))
    except HTTPException as exc:
        print(json.dumps({'status':'BLOCKED','http_status':exc.status_code,'detail':exc.detail},ensure_ascii=False))
        raise SystemExit(1)

asyncio.run(main())
