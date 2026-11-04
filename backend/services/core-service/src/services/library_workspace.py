import asyncio,json,re
from io import BytesIO
from sqlalchemy import text
from fastapi import HTTPException

async def rows(db,query,**params):
    return (await db.execute(text(query),params)).mappings().all()

async def configuration(db,doc):
    found=await rows(db,'SELECT * FROM library_metadata WHERE document_id=:id',id=doc.id)
    return dict(found[0]) if found else {'version':1,'metadata':{},'activities':[]}

def extract_pages(doc):
    if doc.filename.lower().endswith('.pdf'):
        from pypdf import PdfReader
        reader=PdfReader(BytesIO(doc.file_bytes))
        if reader.is_encrypted or len(reader.pages)>300:raise ValueError('PDF không hỗ trợ')
        return [{'number':i+1,'text':p.extract_text() or '', 'width':float(p.mediabox.width),'height':float(p.mediabox.height)} for i,p in enumerate(reader.pages)]
    # Reader pages are explicitly distinct from physical DOCX source pages.
    content=doc.text or ''
    result=[]
    while content:
        end=min(2400,len(content))
        boundary=content.rfind('\n',1200,end)
        if boundary>0:end=boundary+1
        result.append({'number':len(result)+1,'text':content[:end],'width':794,'height':1123})
        content=content[end:]
    return result or [{'number':1,'text':'','width':794,'height':1123}]

async def manifest(db,doc):
    saved=await rows(db,'SELECT pages FROM library_manifests WHERE document_id=:id AND source_sha=:sha',id=doc.id,sha=doc.sha256)
    if saved:return saved[0]['pages']
    try:pages=await asyncio.to_thread(extract_pages,doc)
    except Exception as exc:raise HTTPException(422,'Không đọc được cấu trúc trang của tài liệu.') from exc
    await db.execute(text('INSERT INTO library_manifests VALUES(:id,:sha,CAST(:pages AS jsonb)) ON CONFLICT DO NOTHING'),{'id':doc.id,'sha':doc.sha256,'pages':json.dumps(pages)})
    await db.commit()
    return pages

def version(doc,config):return doc.sha256+':'+str(config['version'])

async def progress(db,user,doc,config,pages):
    v=version(doc,config)
    saved=await rows(db,'SELECT * FROM library_progress WHERE student_id=:student AND document_id=:doc AND version=:v',student=user.id,doc=doc.id,v=v)
    reads=saved[0]['read_pages'] if saved else []
    attempts=await rows(db,"SELECT activity_id FROM library_attempts WHERE student_id=:student AND document_id=:doc AND version=:v AND status IN ('SUBMITTED','GRADED')",student=user.id,doc=doc.id,v=v)
    done={a['activity_id'] for a in attempts}
    cat=await rows(db,"SELECT id FROM cat_sessions WHERE student_id=:s AND document_id=:d AND library_version=:v AND status='COMPLETED' AND total_questions_answered>0 LIMIT 1",s=user.id,d=doc.id,v=v)
    if cat:done.update(a['id'] for a in config['activities'] if a['kind']=='cat')
    required=[a['id'] for a in config['activities'] if a.get('required')]
    total=len(pages)+len(required)
    finished=len(set(reads))+sum(a in done for a in required)
    percent=round(100*finished/total) if total else 0
    return {'percent':percent,'state':'COMPLETED' if finished==total and total else 'IN_PROGRESS' if finished or saved else 'NOT_STARTED','read_pages':reads,'last_page':saved[0]['last_page'] if saved else 1,'required_completed':sum(a in done for a in required),'required_total':len(required),'version':v}

def learner_activities(items):
    result=[]
    for a in items:
        clean={k:v for k,v in a.items() if k not in ('correct_order',)}
        if a['kind']=='timeline':clean['events']=sorted(a['events'],key=lambda e:e['id'])
        result.append(clean)
    return result
