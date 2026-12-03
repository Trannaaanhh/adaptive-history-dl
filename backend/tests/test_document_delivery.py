"""Document regressions. Optional local PostgreSQL integration is fully rolled back."""
import os
import ssl
from types import SimpleNamespace
from celery import Celery
from celery.backends.redis import RedisBackend
from src.api.v1.document_studio import enqueue_ocr
from src.workers.celery_app import redis_tls_url
import unittest
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4
from fastapi import HTTPException
from src.workers.document_tasks import process

class OCRTransactionTests(unittest.IsolatedAsyncioTestCase):
    def sessions(self, snapshot, rowcount=1):
        active=[]
        first=MagicMock();second=MagicMock()
        first.execute=AsyncMock(return_value=MagicMock(first=lambda:snapshot))
        second.execute=AsyncMock(return_value=MagicMock(rowcount=rowcount))
        second.commit=AsyncMock()
        contexts=[]
        for db in (first,second):
            context=MagicMock()
            async def enter(*args,db=db):active.append(db);return db
            async def leave(*args,db=db):active.remove(db)
            context.__aenter__=enter;context.__aexit__=leave;contexts.append(context)
        return MagicMock(side_effect=contexts),active,second

    async def test_ocr_runs_after_read_session_closed(self):
        factory,active,writer=self.sessions(('a'*64,'scan.pdf',b'pdf',{}))
        def extract(*args,**kwargs):
            self.assertEqual(active,[])
            return 'Lịch sử',[{'text':'Lịch sử'}]
        with patch('src.core.database.AsyncSessionLocal',factory),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_studio.extract_document',side_effect=extract):
            result=await process(str(uuid4()))
        self.assertEqual(result['status'],'PRIVATE');writer.commit.assert_awaited_once()
        sql=str(writer.execute.await_args.args[0])
        self.assertIn('sha256',sql);self.assertIn('status',sql)

    async def test_completed_document_is_not_reprocessed(self):
        factory,active,writer=self.sessions(None)
        with patch('src.core.database.AsyncSessionLocal',factory),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_studio.extract_document') as extract:
            self.assertEqual((await process(str(uuid4())))['status'],'SKIPPED')
        extract.assert_not_called();writer.commit.assert_not_awaited()

    async def test_old_task_cannot_overwrite_new_version(self):
        factory,active,writer=self.sessions(('a'*64,'scan.pdf',b'pdf',{}),rowcount=0)
        with patch('src.core.database.AsyncSessionLocal',factory),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_studio.extract_document',return_value=('text',[])):
            self.assertEqual((await process(str(uuid4())))['status'],'SKIPPED')

    async def test_ocr_failure_is_saved_in_short_transaction(self):
        factory,active,writer=self.sessions(('a'*64,'scan.pdf',b'pdf',{}))
        with patch('src.core.database.AsyncSessionLocal',factory),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_studio.extract_document',side_effect=HTTPException(422,'OCR timeout')):
            self.assertEqual((await process(str(uuid4())))['status'],'OCR_FAILED')
        writer.commit.assert_awaited_once()

class PreviewCacheTests(unittest.TestCase):
    def test_cache_rejects_traversal(self):
        from src.services.document_cover import cached_file
        with self.assertRaises(ValueError):cached_file('../escape','source')
        with self.assertRaises(ValueError):cached_file('a'*64,'../escape')

    def test_disk_cache_round_trip(self):
        import tempfile
        from pathlib import Path
        from src.services import document_cover as cache
        with tempfile.TemporaryDirectory() as directory,patch.object(cache,'ROOT',Path(directory)):
            cache.store('a'*64,'page-1.jpg',b'image')
            self.assertEqual(cache.cached('a'*64,'page-1.jpg'),b'image')
            self.assertIsNone(cache.cached('a'*64,'page-2.jpg'))

class PagePreparationTests(unittest.IsolatedAsyncioTestCase):
    async def test_preparation_yields_after_one_page(self):
        from src.workers.document_tasks import prepare_pages
        db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(first=lambda:('a'*64,'book.pdf',{'original':{},'page_count':2})))
        # A valid reference marker is enough here; the source is already cached.
        db.execute.return_value.first=lambda:('a'*64,'book.pdf',{'original':{'sha256':'a'*64},'page_count':2})
        context=MagicMock();context.__aenter__=AsyncMock(return_value=db);context.__aexit__=AsyncMock()
        with patch('src.core.database.AsyncSessionLocal',return_value=context),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_cover.cached',return_value=b'pdf'),patch('src.services.document_cover.cover',return_value=b'image') as render,patch('src.workers.document_tasks.persist_page',new_callable=AsyncMock,return_value={'status':'STORED'}),patch('src.workers.document_tasks.celery_app.send_task') as enqueue:
            result=await prepare_pages(str(uuid4()))
        self.assertEqual(result['page'],0);render.assert_called_once()
        self.assertEqual(enqueue.call_args.kwargs['args'][1],1)

    async def test_revoked_document_does_not_prepare_pages(self):
        from src.workers.document_tasks import prepare_pages
        db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(first=lambda:None))
        context=MagicMock();context.__aenter__=AsyncMock(return_value=db);context.__aexit__=AsyncMock()
        with patch('src.core.database.AsyncSessionLocal',return_value=context),patch('src.core.database.engine',MagicMock(dispose=AsyncMock())),patch('src.services.document_cover.cover') as render:
            self.assertEqual((await prepare_pages(str(uuid4())))['status'],'SKIPPED')
        render.assert_not_called()


class ClassificationTests(unittest.TestCase):
    def test_catalog_and_unclassified_values(self):
        from src.services.library_workspace import validate_classification,DOCUMENT_STAGES,DOCUMENT_KINDS
        self.assertIn('Nhiều giai đoạn',DOCUMENT_STAGES)
        self.assertIn('Sách giáo khoa',DOCUMENT_KINDS)
        self.assertEqual(validate_classification(' ',' '),{'stage':'','kind':''})
        self.assertEqual(validate_classification(' Nhiều giai đoạn ','Sách giáo khoa')['stage'],'Nhiều giai đoạn')

    def test_legacy_value_is_preserved_only_if_unchanged(self):
        from src.services.library_workspace import validate_classification
        old={'stage':'Giai đoạn cũ','kind':'Loại cũ'}
        self.assertEqual(validate_classification('Giai đoạn cũ','Loại cũ',old),old)
        with self.assertRaises(HTTPException) as caught:validate_classification('Tự nhập mới','Loại cũ',old)
        self.assertEqual(caught.exception.status_code,422)
        with self.assertRaises(HTTPException):validate_classification('__unclassified__','')


@unittest.skipUnless(os.getenv('RUN_LIBRARY_CLASSIFICATION_INTEGRATION')=='1','Opt-in local TEST PostgreSQL integration')
class ClassificationIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_upload_review_filters_and_legacy_edit(self):
        import json
        from types import SimpleNamespace
        from urllib.parse import urlparse
        from sqlalchemy import text
        from sqlalchemy.ext.asyncio import AsyncSession
        from fastapi import FastAPI
        import httpx
        from src.core.config import settings
        from src.core.database import engine,get_db
        from src.api.v1 import document_studio as studio,library_workspace as library,workflow_admin as admin_api,catalog
        from src.services.library_workspace import _LIBRARY_FILTER
        url=urlparse(settings.DATABASE_URL)
        self.assertEqual((url.hostname,url.path,settings.ENVIRONMENT),('postgres','/adaptive_history_db','development'),'TEST local only')
        book='TEST_CLASSIFICATION_'+uuid4().hex
        connection=await engine.connect();transaction=await connection.begin()
        db=AsyncSession(bind=connection,expire_on_commit=False,join_transaction_mode='create_savepoint')
        try:
            accounts=(await db.execute(text("SELECT id,role FROM users WHERE role IN ('TEACHER','STUDENT','ADMIN') ORDER BY id"))).mappings().all()
            roles={role:next((SimpleNamespace(**dict(row)) for row in accounts if row['role']==role),None) for role in ('TEACHER','STUDENT','ADMIN')}
            self.assertTrue(all(roles.values()),'Prepared TEST accounts required')
            topic=await db.scalar(text('SELECT id FROM historical_topics ORDER BY id LIMIT 1'))
            self.assertIsNotNone(topic,'Prepared TEST topic required')
            app=FastAPI()
            for router in (studio.router,library.router,admin_api.router,catalog.router):app.include_router(router,prefix='/api/v1')
            async def database():yield db
            app.dependency_overrides[get_db]=database
            for dep in (studio.teacher,library.teacher):app.dependency_overrides[dep]=lambda:roles['TEACHER']
            app.dependency_overrides[library.student]=lambda:roles['STUDENT']
            app.dependency_overrides[admin_api.admin]=lambda:roles['ADMIN']
            app.dependency_overrides[catalog.get_current_user]=lambda:roles['TEACHER']
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test') as client:
                response=await client.get('/api/v1/catalog');self.assertEqual(response.status_code,200)
                self.assertIn('Nhiều giai đoạn',response.json()['document_classification']['stages'])
                self.assertIn('Sách giáo khoa',response.json()['document_classification']['kinds'])
                async def upload(extra=None):
                    data={'title':'Tài liệu TEST phân loại','grade':'12','textbook':book,'topic_id':str(topic),'source_url':'https://example.org/test','usage_rights':'Tài liệu tổng hợp dùng cho kiểm thử.'}
                    data.update(extra or {})
                    with patch('src.services.document_storage.configured',return_value=False):
                        result=await client.post('/api/v1/teacher/documents/upload',data=data,files={'file':('test.txt',('Nội dung lịch sử tổng hợp dùng cho kiểm thử. '*12).encode(),'text/plain')})
                    self.assertEqual(result.status_code,200,result.text)
                    self.assertEqual(result.json()['status'],'PRIVATE')
                    return result.json()['id']
                first=await upload({'stage':'Nhiều giai đoạn','kind':'Sách giáo khoa'})
                second=await upload()  # Old clients omit the added optional fields.
                third=await upload()
                initial=await client.get('/api/v1/teacher/library/'+first+'/design')
                self.assertEqual(initial.json()['metadata'],{'stage':'Nhiều giai đoạn','kind':'Sách giáo khoa'})
                await db.execute(text("UPDATE library_metadata SET metadata=CAST(:m AS jsonb) WHERE document_id=CAST(:id AS uuid)"),{'id':third,'m':json.dumps({'stage':'Giai đoạn cũ','kind':'Phiếu tự học','levels':['UNDERSTAND']})})
                await db.commit()
                async def listing(**filters):
                    r=await client.get('/api/v1/library/resources',params={'grade':12,'textbook':book,**filters})
                    self.assertEqual(r.status_code,200,r.text);return r.json()
                self.assertEqual((await listing())['total'],0,'Private sources cannot leak through facets')
                for identifier in (first,second,third):
                    r=await client.post('/api/v1/teacher/documents/'+identifier+'/request-publication');self.assertEqual(r.status_code,200,r.text)
                    pending=await client.put('/api/v1/teacher/library/'+identifier+'/design',json={'revision':1,'metadata':{},'activities':[]})
                    self.assertEqual(pending.status_code,409)
                    r=await client.post('/api/v1/admin/documents/'+identifier+'/review',json={'status':'PUBLISHED'});self.assertEqual(r.status_code,200,r.text)
                all_docs=await listing();self.assertEqual(all_docs['total'],3)
                self.assertEqual(all_docs['facets']['unclassified'],{'stages':1,'kinds':1,'levels':2})
                for field,expected in [('stage',{second}),('kind',{second}),('level',{first,second})]:
                    r=await listing(**{field:'__unclassified__'})
                    self.assertEqual({d['id'] for d in r['items']},expected)
                self.assertEqual((await listing(stage='Nhiều giai đoạn',kind='Sách giáo khoa'))['total'],1)
                self.assertEqual((await listing(level='UNDERSTAND'))['total'],1)
                self.assertEqual((await listing(q='không tồn tại'))['facets'],all_docs['facets'],'Facet scope stays grade/book')
                self.assertEqual((await listing(grade=11))['total'],0)
                for metadata in ({},{'stage':'  ','kind':None,'levels':None}):
                    # Missing / blank / JSON null all mean unclassified; SQL only, no stored edits.
                    sql="WITH docs AS (SELECT 1 id,'test' title,CAST(:m AS jsonb) metadata) SELECT id FROM docs "+_LIBRARY_FILTER
                    for field in ('stage','kind','level'):
                        params={'m':json.dumps(metadata),'q':'','stage':'','kind':'','level':'',field:'__unclassified__'}
                        self.assertEqual((await db.execute(text(sql),params)).scalars().all(),[1])
                doc_design=(await client.get('/api/v1/teacher/library/'+third+'/design')).json()
                r=await client.post('/api/v1/admin/documents/'+third+'/review',json={'status':'REJECTED'});self.assertEqual(r.status_code,200,r.text)
                payload={'revision':doc_design['version'],'metadata':{**doc_design['metadata'],'organization':'TEST'},'activities':doc_design['activities']}
                r=await client.put('/api/v1/teacher/library/'+third+'/design',json=payload);self.assertEqual(r.status_code,200,r.text)
                self.assertEqual((await client.get('/api/v1/teacher/library/'+third+'/design')).json()['metadata']['stage'],'Giai đoạn cũ')
                payload['revision']=r.json()['revision'];payload['metadata']['stage']='Tự nhập không trong danh mục'
                r=await client.put('/api/v1/teacher/library/'+third+'/design',json=payload);self.assertEqual(r.status_code,422)
                payload['metadata']['stage']='Kháng chiến chống Pháp'
                r=await client.put('/api/v1/teacher/library/'+third+'/design',json=payload);self.assertEqual(r.status_code,200,r.text)
                for dep in (studio.teacher,library.teacher):app.dependency_overrides[dep]=lambda:SimpleNamespace(id=uuid4(),role='TEACHER')
                r=await client.get('/api/v1/teacher/library/'+third+'/design');self.assertEqual(r.status_code,404)
                for dep in (studio.teacher,library.teacher):app.dependency_overrides[dep]=lambda:roles['TEACHER']
                r=await client.post('/api/v1/teacher/documents/'+third+'/request-publication');self.assertEqual(r.status_code,200,r.text)
                r=await client.post('/api/v1/admin/documents/'+third+'/review',json={'status':'PUBLISHED'});self.assertEqual(r.status_code,200,r.text)
                self.assertEqual((await listing(stage='Kháng chiến chống Pháp'))['total'],1)
                self.assertNotIn('Giai đoạn cũ',(await listing())['facets']['stages'])
                r=await client.post('/api/v1/admin/documents/'+second+'/review',json={'status':'REJECTED'});self.assertEqual(r.status_code,200,r.text)
                self.assertEqual((await listing(stage='__unclassified__'))['total'],0)
                self.assertEqual((await listing())['facets']['unclassified']['stages'],0)
        finally:
            await db.close();await transaction.rollback();await connection.close()
            async with engine.connect() as check:
                self.assertEqual(await check.scalar(text('SELECT count(*) FROM teaching_documents WHERE textbook=:book'),{'book':book}),0,'TEST rows must roll back')
            await engine.dispose()

class UploadLimitTests(unittest.IsolatedAsyncioTestCase):
    async def attempt(self,size,cloud=True,provider_error=False):
        import tempfile
        from contextlib import ExitStack
        from types import SimpleNamespace
        from fastapi import UploadFile
        from src.api.v1 import document_studio as api
        from src.services import document_storage as storage
        raw=tempfile.TemporaryFile();raw.truncate(size);raw.seek(0)
        file=UploadFile(filename='synthetic.pdf',file=raw)
        db=MagicMock();db.get=AsyncMock(return_value=True)
        for name in ('close','flush','execute','commit','refresh'):setattr(db,name,AsyncMock())
        with ExitStack() as stack:
            stack.enter_context(patch.object(storage,'configured',return_value=cloud))
            provider=stack.enter_context(patch.object(storage,'upload_file',side_effect=storage.StorageError('TEST') if provider_error else None,return_value={'sha256':'test'}))
            stack.enter_context(patch.object(api,'extract_document',return_value=('TEST content',[])))
            stack.enter_context(patch.object(api,'document_view',return_value={'status':'PRIVATE'}))
            stack.enter_context(patch('src.workers.celery_app.celery_app.send_task'))
            error=None
            try:await api.upload(title='TEST',grade=12,textbook='TEST',topic_id=uuid4(),source_url=None,usage_rights='TEST',stage='',kind='',file=file,user=SimpleNamespace(id=uuid4()),db=db)
            except HTTPException as exc:error=exc.status_code
        self.assertTrue(raw.closed)
        return db,provider,error

    async def test_exactly_100mb_stores_reference_not_blob(self):
        db,provider,error=await self.attempt(100_000_000)
        self.assertIsNone(error);provider.assert_called_once();db.commit.assert_awaited_once()
        self.assertEqual(db.add.call_args.args[0].file_bytes,b'')

    async def test_100mb_plus_one_rejected_before_provider_or_db_write(self):
        db,provider,error=await self.attempt(100_000_001)
        self.assertEqual(error,413);provider.assert_not_called();db.add.assert_not_called();db.commit.assert_not_awaited()

    async def test_large_file_without_cloud_never_falls_back_to_database(self):
        db,provider,error=await self.attempt(30_000_001,cloud=False)
        self.assertEqual(error,503);provider.assert_not_called();db.add.assert_not_called()

    async def test_provider_failure_leaves_database_unchanged(self):
        db,provider,error=await self.attempt(5_000_001,provider_error=True)
        self.assertEqual(error,503);db.add.assert_not_called();db.commit.assert_not_awaited()

class LearningPathTests(unittest.TestCase):
    def questions(self,n):return [{'id':str(i),'correct_option_id':'yes','options':[{'id':'yes'},{'id':'no'}]} for i in range(n)]
    def test_eighty_percent_exact_without_rounding(self):
        from src.services.library_path import grade
        self.assertTrue(grade(self.questions(5),{str(i):'yes' for i in range(4)})['passed'])
        self.assertFalse(grade(self.questions(5),{str(i):'yes' for i in range(3)})['passed'])
        self.assertFalse(grade(self.questions(39),{str(i):'yes' for i in range(31)})['passed'])
    def test_answers_not_exposed(self):
        from src.services.library_path import public_questions
        self.assertNotIn('correct_option_id',public_questions(self.questions(5))[0])
    def test_future_step_cannot_be_opened(self):
        from src.services.library_path import accessible
        with self.assertRaises(HTTPException):accessible([{'id':'video'},{'id':'quiz'}],{},'quiz')
        self.assertEqual(accessible([{'id':'video'},{'id':'quiz'}],{'completed':['video']},'quiz')['id'],'quiz')
    def test_seek_to_end_does_not_complete(self):
        from src.services.library_path import record_watch
        from types import SimpleNamespace
        state={'session':{'id':'s','sequence':0,'at':0,'position':0,'playing':True,'visible':True,'rate':1}}
        p=SimpleNamespace(session_id='s',sequence=1,position=100,playing=True,visible=True,rate=1,ended=True)
        result=record_watch(state,p,5,100)
        self.assertFalse(result['complete']);self.assertEqual(result['intervals'],[])
    def test_full_playback_and_duplicate_heartbeat(self):
        from src.services.library_path import record_watch
        from types import SimpleNamespace
        state={'session':{'id':'s','sequence':0,'at':0,'position':0,'playing':True,'visible':True,'rate':1}}
        for i in range(1,21):
            p=SimpleNamespace(session_id='s',sequence=i,position=i*5,playing=True,visible=True,rate=1,ended=i==20)
            state=record_watch(state,p,i*5,100)
        self.assertTrue(state['complete']);self.assertEqual(state['intervals'],[[0,100]])
        self.assertEqual(record_watch(state,p,101,100),state)
    def test_hidden_tab_and_other_session_rejected(self):
        from src.services.library_path import record_watch
        from types import SimpleNamespace
        state={'session':{'id':'s','sequence':0,'at':0,'position':0,'playing':True,'visible':True,'rate':1}}
        p=SimpleNamespace(session_id='s',sequence=1,position=5,playing=True,visible=False,rate=1,ended=False)
        self.assertEqual(record_watch(state,p,5,100)['intervals'],[])
        p.session_id='another'
        with self.assertRaises(HTTPException):record_watch(state,p,5,100)

class LearningPathResumeTests(unittest.IsolatedAsyncioTestCase):
    async def test_resume_starts_at_first_unwatched_segment(self):
        from src.api.v1 import library_path as api
        from types import SimpleNamespace
        state={'videos':{'v':{'position':30,'intervals':[[0,10],[20,30]]}}}
        cfg={'metadata':{'learning_path':{'enabled':True,'groups':[{'steps':['v']}]}},'activities':[{'id':'v','kind':'video'}]}
        with patch.object(api,'context',AsyncMock(return_value=(None,cfg,'version',state))),patch.object(api,'save',AsyncMock()):
            result=await api.session(uuid4(),'v',api.Version(version='version'),SimpleNamespace(id=uuid4()),MagicMock())
        self.assertEqual(result['position'],10)

    async def test_completed_video_can_be_rewatched_from_start(self):
        from src.api.v1 import library_path as api
        from types import SimpleNamespace
        state={'completed':['v'],'videos':{'v':{'complete':True,'position':30,'intervals':[[0,30]]}}}
        cfg={'metadata':{'learning_path':{'enabled':True,'groups':[{'steps':['v']}]}},'activities':[{'id':'v','kind':'video'}]}
        with patch.object(api,'context',AsyncMock(return_value=(None,cfg,'version',state))),patch.object(api,'save',AsyncMock()):
            result=await api.session(uuid4(),'v',api.Version(version='version'),SimpleNamespace(id=uuid4()),MagicMock())
        self.assertEqual(result['position'],0)
        self.assertEqual(state['completed'],['v'])

    async def test_pause_records_only_time_that_was_playing(self):
        from src.services.library_path import record_watch
        from types import SimpleNamespace
        state={'session':{'id':'s','sequence':0,'at':0,'position':0,'playing':True,'visible':True,'rate':1}}
        p=SimpleNamespace(session_id='s',sequence=1,position=5,playing=False,visible=True,rate=1,ended=False)
        state=record_watch(state,p,5,100)
        self.assertEqual(state['intervals'],[[0,5]])
        p.sequence=2
        self.assertEqual(record_watch(state,p,10,100)['intervals'],[[0,5]])

class LearningPathPublicationTests(unittest.IsolatedAsyncioTestCase):
    async def test_heartbeat_publication_projection_excludes_full_document(self):
        from src.api.v1.learning_library import published
        from types import SimpleNamespace
        from sqlalchemy.dialects import postgresql
        db=MagicMock();db.scalar=AsyncMock(return_value=SimpleNamespace(status='PUBLISHED',source_url='https://example.com',usage_rights='TEST'))
        await published(db,uuid4(),summary=True,lock=True)
        sql=str(db.scalar.await_args.args[0].compile(dialect=postgresql.dialect()))
        projection=sql.split('FROM')[0]
        for name in ('file_bytes','text,','chunks','storage_metadata'):self.assertNotIn(name,projection)
        self.assertIn('FOR SHARE',sql)

    async def test_summary_does_not_bypass_revocation(self):
        from src.api.v1.learning_library import published
        from types import SimpleNamespace
        db=MagicMock();db.scalar=AsyncMock(return_value=SimpleNamespace(status='REJECTED',source_url='https://example.com',usage_rights='TEST'))
        with self.assertRaises(HTTPException) as caught:await published(db,uuid4(),summary=True,lock=True)
        self.assertEqual(caught.exception.status_code,404)

class DocumentOutlineTests(unittest.TestCase):
    def path(self):return {'enabled':True,'groups':[{'id':'g','title':'Chủ đề SGK','steps':[],'lessons':[{'id':'l','title':'Bài 1','page_from':2,'page_to':5,'steps':[]}]}]}
    def test_outline_without_video_is_valid(self):
        from src.services.library_path import LearningPath,validate_outline,ordered
        path=LearningPath.model_validate(self.path()).model_dump()
        validate_outline(path,10)
        self.assertEqual(ordered({'metadata':{'learning_path':path},'activities':[]}),[])
    def test_invalid_or_out_of_range_pages_rejected(self):
        from src.services.library_path import validate_outline
        for start,end in [(6,5),(2,11)]:
            p=self.path();p['groups'][0]['lessons'][0].update(page_from=start,page_to=end)
            with self.assertRaises(HTTPException):validate_outline(p,10)
    def test_nonpositive_pages_rejected_by_schema(self):
        from src.services.library_path import LearningPath
        from pydantic import ValidationError
        p=self.path();p['groups'][0]['lessons'][0]['page_from']=0
        with self.assertRaises(ValidationError):LearningPath.model_validate(p)
    def test_duplicate_lesson_and_step_ids_rejected(self):
        from src.services.library_path import validate_outline
        p=self.path();lesson=p['groups'][0]['lessons'][0]
        p['groups'][0]['lessons'].append(dict(lesson))
        with self.assertRaises(HTTPException):validate_outline(p,10)
        p['groups'][0]['lessons'][1]['id']='other'
        for l in p['groups'][0]['lessons']:l['steps']=['same-video','same-quiz']
        with self.assertRaises(HTTPException):validate_outline(p,10)
    def test_legacy_steps_and_nested_steps_have_same_order(self):
        from src.services.library_path import ordered,LearningPath
        acts=[{'id':'v','kind':'video'},{'id':'q','kind':'quiz'}]
        old={'enabled':True,'groups':[{'id':'g','title':'Cũ','steps':['v','q']}]}
        nested=self.path();nested['groups'][0]['lessons'][0]['steps']=['v','q']
        for path in (old,nested):
            cfg={'metadata':{'learning_path':LearningPath.model_validate(path).model_dump()},'activities':acts}
            self.assertEqual([a['id'] for a in ordered(cfg)],['v','q'])
    def test_overlapping_page_ranges_allowed(self):
        from src.services.library_path import validate_outline
        p=self.path();p['groups'][0]['lessons'].append({'id':'l2','title':'Bài 2','page_from':5,'page_to':8,'steps':[]})
        validate_outline(p,10)

class PublishedDesignEditingTests(unittest.IsolatedAsyncioTestCase):
    async def attempt(self,status='PUBLISHED',revision=1,owner=True):
        from src.api.v1 import library_workspace as api
        from types import SimpleNamespace
        user=SimpleNamespace(id=uuid4(),role='TEACHER')
        doc=SimpleNamespace(id=uuid4(),owner_id=user.id if owner else uuid4(),status=status)
        db=MagicMock();db.scalar=AsyncMock(return_value=doc);db.refresh=AsyncMock();db.execute=AsyncMock();db.commit=AsyncMock()
        cfg={'version':1,'metadata':{},'activities':[]}
        payload=api.Edit(revision=revision,metadata=api.Metadata(),activities=[])
        error=None;result=None
        with patch.object(api,'configuration',AsyncMock(return_value=cfg)),patch.object(api,'manifest',AsyncMock(return_value=[{'number':1,'text':'TEST'}])),patch.object(api,'validate_path',AsyncMock()):
            try:result=await api.save_design(doc.id,payload,user,db)
            except HTTPException as exc:error=exc.status_code
        return db,doc,result,error
    async def test_published_edit_keeps_publication_and_increments_revision(self):
        db,doc,result,error=await self.attempt()
        self.assertIsNone(error);self.assertEqual(doc.status,'PUBLISHED');self.assertEqual(result['revision'],2);db.commit.assert_awaited_once()
    async def test_other_owner_cannot_edit_published(self):
        db,doc,result,error=await self.attempt(owner=False)
        self.assertEqual(error,404);db.commit.assert_not_awaited()
    async def test_stale_revision_still_rejected(self):
        db,doc,result,error=await self.attempt(revision=2)
        self.assertEqual(error,409);db.commit.assert_not_awaited()
    async def test_pending_review_is_not_silently_modified(self):
        db,doc,result,error=await self.attempt(status='PENDING')
        self.assertEqual(error,409);db.commit.assert_not_awaited()

class CeleryRedisTLSTests(unittest.TestCase):
    def test_plain_redis_url_is_unchanged(self):
        url = 'redis://fixture:secret@localhost:6379/1'
        self.assertEqual(redis_tls_url(url), url)

    def test_tls_adds_required_certificate_validation(self):
        url = 'rediss://fixture:secret@redis.invalid:6380/0'
        self.assertEqual(redis_tls_url(url), url + '?ssl_cert_reqs=required')

    def test_tls_keeps_existing_query_and_encoded_password(self):
        url = 'rediss://fixture:pa%40ss@redis.invalid:6380/0?socket_timeout=4'
        self.assertEqual(redis_tls_url(url), url + '&ssl_cert_reqs=required')

    def test_explicit_certificate_settings_are_preserved(self):
        url = 'rediss://redis.invalid/0?ssl_cert_reqs=required&ssl_ca_certs=%2Fcustom.pem'
        self.assertEqual(redis_tls_url(url), url)
        self.assertEqual(redis_tls_url(redis_tls_url(url)), url)

    def test_celery_backend_accepts_tls_without_network(self):
        url = redis_tls_url('rediss://fixture:secret@redis.invalid:6380/0')
        app = Celery('tls-regression', broker=url, backend=url)
        self.addCleanup(app.close)
        backend = RedisBackend(app=app, url=url)
        self.assertEqual(backend.connparams['ssl_cert_reqs'], ssl.CERT_REQUIRED)


class OCRDispatchTests(unittest.IsolatedAsyncioTestCase):
    async def test_success_closes_database_before_publishing(self):
        db = AsyncMock()
        document = SimpleNamespace(id=uuid4(), sha256='a' * 64)
        def publish(*args, **kwargs):
            db.close.assert_awaited_once()
        with patch('src.workers.celery_app.celery_app.send_task', side_effect=publish) as send:
            await enqueue_ocr(db, document)
        send.assert_called_once_with('tasks.document_ocr', args=[str(document.id)], retry=False)
        db.execute.assert_not_awaited()
        db.commit.assert_not_awaited()

    async def test_publish_failure_marks_only_matching_pending_document(self):
        db = AsyncMock()
        document = SimpleNamespace(id=uuid4(), sha256='a' * 64)
        inner = ValueError('rediss://private-user:private-secret@private-host.invalid/0')
        error = ConnectionError('private-secret')
        error.__cause__ = inner
        with patch('src.workers.celery_app.celery_app.send_task', side_effect=error):
            with self.assertLogs('uvicorn.error', level='ERROR') as logs:
                with self.assertRaises(HTTPException) as caught:
                    await enqueue_ocr(db, document)
        self.assertEqual(caught.exception.status_code, 503)
        self.assertIn('Tài liệu đã lưu', caught.exception.detail)
        statement = db.execute.await_args.args[0]
        values = statement.compile().params
        self.assertEqual(values['status'], 'OCR_FAILED')
        self.assertIn('OCR_PENDING', values.values())
        self.assertIn(document.id, values.values())
        self.assertIn(document.sha256, values.values())
        db.commit.assert_awaited_once()
        output = ' '.join(logs.output)
        self.assertIn('ConnectionError', output)
        self.assertIn('ValueError', output)
        for secret in ['private-user', 'private-secret', 'private-host.invalid']:
            self.assertNotIn(secret, output)

if __name__=='__main__':unittest.main()
