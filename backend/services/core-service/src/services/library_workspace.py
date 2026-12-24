import asyncio,json,re
from io import BytesIO
from sqlalchemy import text
from fastapi import HTTPException

# Shared classification choices for upload and the existing curriculum catalog.
DOCUMENT_STAGES=(
    'Nhiều giai đoạn',
    'Lịch sử thế giới cổ đại','Lịch sử thế giới trung đại',
    'Lịch sử thế giới cận đại','Lịch sử thế giới hiện đại',
    'Việt Nam thời dựng nước và Bắc thuộc','Việt Nam thời phong kiến độc lập',
    'Việt Nam từ năm 1858 đến năm 1945','Kháng chiến chống Pháp',
    'Kháng chiến chống Mỹ','Việt Nam từ năm 1975 đến nay',
)
DOCUMENT_KINDS=('Sách giáo khoa','Sách tham khảo','Phiếu tự học','Bài đọc','Tư liệu lịch sử','Tài liệu ôn tập','Khác')

def validate_classification(stage,kind,previous=None):
    previous=previous or {}
    values={}
    for key,value,choices in (('stage',stage,DOCUMENT_STAGES),('kind',kind,DOCUMENT_KINDS)):
        value=value.strip()
        if value and value not in choices and value!=(previous.get(key) or '').strip():
            raise HTTPException(422,'Chọn giai đoạn lịch sử hoặc loại tài liệu trong danh mục.')
        values[key]=value
    return values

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
    from types import SimpleNamespace
    from src.services.document_storage import source_bytes
    raw=await source_bytes(db,doc) if doc.filename.lower().endswith('.pdf') else b''
    source=SimpleNamespace(filename=doc.filename,file_bytes=raw,text=doc.text)
    try:pages=await asyncio.to_thread(extract_pages,source)
    except Exception as exc:raise HTTPException(422,'Không đọc được cấu trúc trang của tài liệu.') from exc
    await db.execute(text('INSERT INTO library_manifests VALUES(:id,:sha,CAST(:pages AS jsonb)) ON CONFLICT DO NOTHING'),{'id':doc.id,'sha':doc.sha256,'pages':json.dumps(pages)})
    await db.commit()
    return pages

def version(doc,config):return doc.sha256+':'+str(config['version'])

async def progress(db,user,doc,config,pages):
    v=version(doc,config)
    saved=await rows(db,'SELECT * FROM library_progress WHERE student_id=:student AND document_id=:doc AND version=:v',student=user.id,doc=doc.id,v=v)
    reads=saved[0]['read_pages'] if saved else []
    attempts=await rows(db,"SELECT activity_id FROM library_activity_entries WHERE student_id=:student AND document_id=:doc AND version=:v AND status IN ('SUBMITTED','GRADED')",student=user.id,doc=doc.id,v=v)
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
        clean={k:v for k,v in a.items() if k not in ('correct_order','questions','custom_questions')}
        if a['kind']=='timeline':clean['events']=sorted(a['events'],key=lambda e:e['id'])
        result.append(clean)
    return result


# List views use counts, never source bytes or page text. The reader remains the
# source of truth for uncached manifests and individual activity transitions.
_LIBRARY_BASE = """
SELECT d.id,d.title,d.filename,d.grade,d.textbook,d.created_at,d.sha256,
       COALESCE(m.metadata,'{}'::jsonb) AS metadata,
       COALESCE(m.activities,'[]'::jsonb) AS activities,
       d.sha256 || ':' || COALESCE(m.version,1)::text AS version,
       jsonb_array_length(f.pages) AS page_count
FROM teaching_documents d
LEFT JOIN library_metadata m ON m.document_id=d.id
LEFT JOIN library_manifests f ON f.document_id=d.id AND f.source_sha=d.sha256
WHERE d.status='PUBLISHED' AND d.source_url IS NOT NULL
  AND d.grade=:grade
  AND (:book='' OR d.textbook=:book)
"""
_LEVEL_VALUES="CASE WHEN jsonb_typeof(metadata->'levels')='array' THEN metadata->'levels' ELSE '[]'::jsonb END"
_UNCLASSIFIED_LEVELS="NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text("+_LEVEL_VALUES+") e(value) WHERE btrim(e.value)<>'')"
_LIBRARY_FILTER = """
WHERE position(lower(:q) in lower(title))>0
AND (:stage='' OR (:stage='__unclassified__' AND NULLIF(btrim(metadata->>'stage'),'') IS NULL)
     OR (:stage<>'__unclassified__' AND btrim(metadata->>'stage')=:stage))
AND (:kind='' OR (:kind='__unclassified__' AND NULLIF(btrim(metadata->>'kind'),'') IS NULL)
     OR (:kind<>'__unclassified__' AND btrim(metadata->>'kind')=:kind))
AND (:level='' OR (:level='__unclassified__' AND """+_UNCLASSIFIED_LEVELS+""")
     OR (:level<>'__unclassified__' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text("""+_LEVEL_VALUES+""") e(value) WHERE btrim(e.value)=:level)))
"""
_LIBRARY_PROGRESS = """
WITH base AS (""" + _LIBRARY_BASE + """), filtered AS (
 SELECT * FROM base """ + _LIBRARY_FILTER + """
), attempts AS (
 SELECT a.document_id,a.version,array_agg(DISTINCT a.activity_id) AS done
 FROM library_activity_entries a JOIN filtered b ON b.id=a.document_id AND b.version=a.version
 WHERE a.student_id=:student AND a.status IN ('SUBMITTED','GRADED')
 GROUP BY a.document_id,a.version
), cats AS (
 SELECT DISTINCT c.document_id,c.library_version
 FROM cat_sessions c JOIN filtered b ON b.id=c.document_id AND b.version=c.library_version
 WHERE c.student_id=:student AND c.status='COMPLETED' AND c.total_questions_answered>0
), counts AS (
 SELECT b.*,p.document_id IS NOT NULL AS started,
        COALESCE(p.read_pages,'[]'::jsonb) AS read_pages,
        COALESCE(p.last_page,1) AS last_page,
        COALESCE(p.learning_state,'{}'::jsonb) AS learning_state,
        (SELECT count(DISTINCT value) FROM jsonb_array_elements(COALESCE(p.read_pages,'[]'::jsonb))) AS read_count,
        required.total AS required_total,required.completed AS required_completed
 FROM filtered b
 LEFT JOIN library_progress p ON p.document_id=b.id AND p.student_id=:student AND p.version=b.version
 LEFT JOIN attempts a ON a.document_id=b.id AND a.version=b.version
 LEFT JOIN cats c ON c.document_id=b.id AND c.library_version=b.version
 CROSS JOIN LATERAL (
  SELECT count(*) AS total,count(*) FILTER (
   WHERE activity->>'id'=ANY(COALESCE(a.done,ARRAY[]::varchar[]))
    OR (activity->>'kind'='cat' AND c.document_id IS NOT NULL)
  ) AS completed
  FROM jsonb_array_elements(b.activities) activity WHERE COALESCE((activity->>'required')::boolean,false)
 ) required
), totals AS (
 SELECT *,CASE WHEN COALESCE((metadata->'learning_path'->>'enabled')::boolean,false)
 THEN (SELECT count(*) FROM jsonb_array_elements(metadata->'learning_path'->'groups') g CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_array_length(COALESCE(g->'lessons','[]'::jsonb))>0 THEN COALESCE((SELECT jsonb_agg(part.value) FROM jsonb_array_elements(g->'lessons') lesson(entry) CROSS JOIN LATERAL jsonb_array_elements(lesson.entry->'steps') part(value)),'[]'::jsonb) ELSE COALESCE(g->'steps','[]'::jsonb) END) step)
 ELSE page_count+required_total END AS total,
 CASE WHEN COALESCE((metadata->'learning_path'->>'enabled')::boolean,false)
 THEN (SELECT count(*) FROM jsonb_array_elements(metadata->'learning_path'->'groups') g CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_array_length(COALESCE(g->'lessons','[]'::jsonb))>0 THEN COALESCE((SELECT jsonb_agg(part.value) FROM jsonb_array_elements(g->'lessons') lesson(entry) CROSS JOIN LATERAL jsonb_array_elements(lesson.entry->'steps') part(value)),'[]'::jsonb) ELSE COALESCE(g->'steps','[]'::jsonb) END) step WHERE COALESCE(learning_state->'completed','[]'::jsonb) ? step.value)
 ELSE read_count+required_completed END AS finished FROM counts
), calculated AS (
 SELECT *,CASE WHEN finished=total AND total>0 THEN 'COMPLETED'
               WHEN finished<>0 OR started THEN 'IN_PROGRESS' ELSE 'NOT_STARTED' END AS state,
  CASE WHEN total=0 THEN 0
       WHEN mod(finished*100,total)*2=total AND mod(floor(finished*100.0/total),2)=0
       THEN floor(finished*100.0/total) ELSE round(finished*100.0/total) END AS percent
 FROM totals
), matching AS (SELECT * FROM calculated WHERE (:state='' OR state=:state))
"""

async def resource_page(db,user,*,grade,textbook,q,stage,kind,level,state,sort,page):
    from src.models.workflows import TeachingDocument
    params=dict(grade=grade,book=textbook,q=q,stage=stage,kind=kind,level=level,state=state,student=user.id)
    missing=await rows(db,'WITH base AS ('+_LIBRARY_BASE+') SELECT id FROM base '+_LIBRARY_FILTER+' AND page_count IS NULL',**params)
    for item in missing:
        doc=await db.get(TeachingDocument,item['id'])
        await manifest(db,doc)
    # Facets intentionally cover the grade/book scope before search/state filters.
    facet=(await rows(db,"""WITH base AS ("""+_LIBRARY_BASE+""")
     SELECT COALESCE(jsonb_agg(DISTINCT btrim(metadata->>'stage')) FILTER (WHERE NULLIF(btrim(metadata->>'stage'),'') IS NOT NULL),'[]') AS stages,
            COALESCE(jsonb_agg(DISTINCT btrim(metadata->>'kind')) FILTER (WHERE NULLIF(btrim(metadata->>'kind'),'') IS NOT NULL),'[]') AS kinds,
            COALESCE(jsonb_agg(DISTINCT btrim(l.value)) FILTER (WHERE NULLIF(btrim(l.value),'') IS NOT NULL),'[]') AS levels,
            count(DISTINCT id) FILTER (WHERE NULLIF(btrim(metadata->>'stage'),'') IS NULL) AS unclassified_stages,
            count(DISTINCT id) FILTER (WHERE NULLIF(btrim(metadata->>'kind'),'') IS NULL) AS unclassified_kinds,
            count(DISTINCT id) FILTER (WHERE """+_UNCLASSIFIED_LEVELS+""") AS unclassified_levels
     FROM base LEFT JOIN LATERAL jsonb_array_elements_text("""+_LEVEL_VALUES+""") l(value) ON true
    """,**params))[0]
    # Preserve the historical ordering of the first four featured matches.
    order={'title':'lower(title) COLLATE "C",id','continue':"(state<>'IN_PROGRESS'),title COLLATE \"C\",created_at DESC,id",'newest':'created_at DESC,id'}[sort]
    columns='id,title,filename,grade,textbook,metadata,created_at,state,read_pages,last_page,version,percent,required_completed,required_total'
    selected=await rows(db,_LIBRARY_PROGRESS+' SELECT '+columns+' FROM matching ORDER BY '+order+' LIMIT :page_size OFFSET :offset',**params,page_size=6,offset=(page-1)*6)
    counts=(await rows(db,_LIBRARY_PROGRESS+' SELECT count(*) AS total FROM matching',**params))[0]
    featured=await rows(db,_LIBRARY_PROGRESS+" SELECT "+columns+" FROM matching WHERE COALESCE((metadata->>'featured')::boolean,false) ORDER BY "+order+' LIMIT 4',**params)
    def view(row):
        return {**{k:row[k] for k in ('title','filename','grade','textbook','metadata','created_at')},'id':str(row['id']),
                'progress':{**{k:row[k] for k in ('state','read_pages','last_page','version')},
                            **{k:int(row[k]) for k in ('percent','required_completed','required_total')}}}
    return {'items':[view(r) for r in selected],'total':counts['total'],'page':page,'page_size':6,
            'facets':{**{k:sorted(facet[k]) for k in ('stages','kinds','levels')},'unclassified':{k:facet['unclassified_'+k] for k in ('stages','kinds','levels')}},'featured':[view(r) for r in featured]}
