"""Document regressions. Optional local PostgreSQL integration is fully rolled back."""
import os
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
                    data={'title':'Tài liệu TEST phân loại','grade':'12','textbook':book,'topic_id':str(topic),'source_url':'https://example.org/test'}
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
            try:await api.upload(title='TEST',grade=12,textbook='TEST',topic_id=uuid4(),source_url=None,stage='',kind='',file=file,user=SimpleNamespace(id=uuid4()),db=db)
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
    async def test_published_document_without_rights_is_readable(self):
        from src.api.v1.learning_library import published
        from types import SimpleNamespace
        document=SimpleNamespace(status='PUBLISHED',source_url='https://example.com')
        db=MagicMock(scalar=AsyncMock(return_value=document))
        self.assertIs(await published(db,uuid4()),document)

    async def test_request_publication_without_rights(self):
        from src.api.v1 import document_studio as api
        from types import SimpleNamespace
        document=SimpleNamespace(id=uuid4(),status='PRIVATE',title='Tài liệu',source_url='https://example.com')
        db=MagicMock(commit=AsyncMock())
        with patch.object(api,'owned_documents',AsyncMock(return_value=[document])),patch('src.services.notifications.notify_admins',AsyncMock()):
            result=await api.request_publication(document.id,SimpleNamespace(id=uuid4()),db)
        self.assertEqual(result['status'],'PENDING')
        db.commit.assert_awaited_once()

    async def test_class_publication_without_rights(self):
        from src.api.v1 import document_studio as api
        from types import SimpleNamespace
        document=SimpleNamespace(id=uuid4(),status='PRIVATE',title='Tài liệu',source_url='https://example.com',text='Nội dung',chunks=[{'text':'Nội dung'}])
        db=MagicMock(commit=AsyncMock(),execute=AsyncMock(return_value=MagicMock(scalars=lambda:MagicMock(all=lambda:[]))))
        with patch.object(api,'owned_documents',AsyncMock(return_value=[document])),patch('src.services.notifications.notify_admins',AsyncMock()),patch('src.services.school.audit'):
            result=await api.fast_track_publish(document.id,SimpleNamespace(id=uuid4()),db)
        self.assertEqual(result['status'],'CLASS_PUBLISHED')
        db.commit.assert_awaited_once()

    async def test_review_eligibility_only_requires_source(self):
        from src.services.content_review import document_reason,question_reason
        from src.api.v1.document_studio import SourceInput
        from types import SimpleNamespace
        document=SimpleNamespace(status='PENDING',source_url='https://example.com')
        self.assertIsNone(document_reason(document))
        document.status='PUBLISHED'
        question=SimpleNamespace(review_status='TEACHER_APPROVED',explanation='Lời giải đủ chi tiết',source_reference='document:test',options=[SimpleNamespace(content=str(i),is_correct=i==0) for i in range(4)])
        self.assertIsNone(question_reason(question,document,True))
        self.assertEqual(set(SourceInput(source_url='https://example.com').model_dump()),{'source_url'})
        document.source_url=None
        self.assertIsNotNone(question_reason(question,document,True))

    async def test_question_selector_keeps_approval_without_rights_filter(self):
        from src.services.publication import available_question
        from sqlalchemy.dialects import postgresql
        sql=str(available_question().compile(dialect=postgresql.dialect()))
        self.assertNotIn('usage_rights',sql)
        self.assertIn('review_status',sql)
        self.assertIn('source_url',sql)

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




# Bugs.md regression coverage: shared auth, editor inputs and assignment transactions.
import unittest
from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4, uuid5, NAMESPACE_URL

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from src.api.v1.account_onboarding import Profile, Reset
from src.api.v1.auth import PasswordInput
from src.api.v1.questions import QuestionInput, assert_question_unused
from src.api.v1.quiz_assignments import QuizAssignmentInput, MatrixInput
from src.api.v1.topics import router as topics_router
from src.api.v1.teacher import AssignmentInput
from src.core.security import validate_new_password
from src.schemas.content_graph import TopicCreate, TopicPositionPatch, PeriodCreate
from src.services.crud import literal_search
from src.services.feature_access import feature_for
from src.services.workspace_grants import FeatureActor
from src.services import assistant, quiz_assignments, visual_assets


class InputTests(unittest.TestCase):
    def test_recovery_requires_matching_passwords(self):
        with self.assertRaises(ValidationError):
            Reset(identifier='demo',otp_code='123456',new_password='History!2026',confirm_password='History!2027')

    def test_weak_passwords_rejected_in_both_flows(self):
        for password in ['aaaaaaaa','12345678','password','qwerty123','abcdefg']:
            with self.subTest(password=password):
                with self.assertRaises(ValidationError):PasswordInput(current_password='old',new_password=password)
                with self.assertRaises(ValidationError):Reset(identifier='demo',otp_code='123456',new_password=password,confirm_password=password)

    def test_valid_password_is_not_trimmed(self):
        self.assertEqual(validate_new_password(' History!2026 '),' History!2026 ')

    def test_password_byte_limit(self):
        with self.assertRaises(ValueError):validate_new_password('Lịch sử'*15)

    def test_unsafe_social_urls_rejected(self):
        for value in ['javascript:alert(1)','data:text/html,test','https://','https://user:pass@example.com']:
            with self.subTest(value=value):
                with self.assertRaises(ValidationError):Profile(province_city='Hà Nội',social_links={'web':value})

    def test_safe_social_url_normalized(self):
        self.assertEqual(Profile(province_city='Hà Nội',social_links={'web':' https://example.com/info '}).social_links,{'web':'https://example.com/info'})

    def test_topic_blank_text_rejected(self):
        for field in ['code','title','summary']:
            values=dict(period_id=uuid4(),code='TEST',title='Chủ đề',summary='Mô tả')
            values[field]='   '
            with self.subTest(field=field):
                with self.assertRaises(ValidationError):TopicCreate(**values)

    def test_nonfinite_positions_rejected(self):
        for value in [float('nan'),float('inf'),-float('inf')]:
            with self.subTest(value=value):
                with self.assertRaises(ValidationError):TopicPositionPatch(coordinate_x=value,coordinate_y=0)

    def test_reversed_period_rejected(self):
        with self.assertRaises(ValidationError):PeriodCreate(name='Kiểm thử',slug='test',start_year=2000,end_year=1900)

    def test_assignment_blank_title_rejected(self):
        for schema in [QuizAssignmentInput,AssignmentInput]:
            with self.subTest(schema=schema.__name__):
                with self.assertRaises(ValidationError):schema(classroom_id=uuid4(),title='  ',question_ids=[uuid4()])

    def test_question_contract_matches_online_quiz(self):
        values=dict(topic_id=uuid4(),content='Nội dung câu hỏi',options=[dict(option_key=k,content=k,is_correct=k=='A') for k in 'ABCD'])
        QuestionInput(**values)
        for patch_value in [dict(difficulty_level='BAD'),dict(source_reference='x'*256),dict(options=values['options'][:2]),dict(options=[{**x,'option_key':'TOO_LONG'} for x in values['options']])]:
            with self.subTest(patch=patch_value):
                with self.assertRaises(ValidationError):QuestionInput(**{**values,**patch_value})

    def test_literal_search_escapes_wildcards(self):
        self.assertEqual(literal_search(' %_ '),r'%\%\_%')
        self.assertEqual(literal_search('Điện Biên'),'%Điện Biên%')

    def test_curriculum_and_join_features_mapped(self):
        self.assertEqual(feature_for('/api/v1/chapters','POST'),'curriculum')
        self.assertEqual(feature_for('/api/v1/lessons/1','DELETE'),'curriculum')
        self.assertEqual(feature_for('/api/v1/school/class-join-requests','GET'),'homeroom')

    def test_visual_source_and_rights_required(self):
        row=dict(title='Ảnh',description='Mô tả',source_url='',usage_rights='',metadata_verified=True)
        self.assertIsNotNone(visual_assets.review_reason(row))
        row['source_url']='https://example.com/photo'
        self.assertIsNotNone(visual_assets.review_reason(row))
        row['usage_rights']='Được chủ sở hữu cho phép'
        self.assertIsNone(visual_assets.review_reason(row))

    def test_topics_require_login(self):
        app=FastAPI();app.include_router(topics_router,prefix='/api/v1')
        with TestClient(app) as client:
            for path in ['/topics','/topics/graph','/topics/periods','/topics/relations','/topics/'+str(uuid4())]:
                with self.subTest(path=path):self.assertEqual(client.get('/api/v1'+path).status_code,401)

    def test_matrix_and_markdown_bounds(self):
        with self.assertRaises(ValidationError):MatrixInput(grade=12,textbook='KNTT',title='   ',matrix={'RECALL':1})
        with self.assertRaises(ValidationError):TopicCreate(period_id=uuid4(),code='TEST',title='Chủ đề',summary='Mô tả',content_markdown='x'*100001)

    def test_birth_date_bounds(self):
        for value in [date(1800,1,1),date(2100,1,1)]:
            with self.subTest(value=value):
                with self.assertRaises(ValidationError):Profile(province_city='Hà Nội',date_of_birth=value)

    def test_merged_teacher_class_scope(self):
        from src.services.workspace_grants import feature_class_query
        actor=FeatureActor(SimpleNamespace(id=uuid4()),'SUBJECT_TEACHER','homeroom',(),True)
        from sqlalchemy.dialects import postgresql
        query=feature_class_query(actor).compile(dialect=postgresql.dialect())
        self.assertIn(('SUBJECT_TEACHER','HOMEROOM_TEACHER'),[tuple(v) for v in query.params.values() if isinstance(v,(list,tuple))])


class WorkflowTests(unittest.IsolatedAsyncioTestCase):
    async def test_assistant_uses_assignment_actor_only_after_confirmation(self):
        user=SimpleNamespace(id=uuid4(),role='TEACHER')
        actor=FeatureActor(user,'SUBJECT_TEACHER','assistant',(),True)
        room=SimpleNamespace(id=uuid4(),school_year='2026-2027')
        payload=dict(classroom_id=str(room.id),title='Bài kiểm tra',question_ids=[str(uuid4())])
        questions=[dict(id=payload['question_ids'][0])]
        fingerprint=assistant.digest(dict(questions=questions,members=[],**{'class':str(room.id)},school_year=room.school_year))
        task=SimpleNamespace(id=uuid4(),status='AWAITING_CONFIRMATION',kind='ASSIGN',created_at=assistant.now(),payload=payload,result={'fingerprint':fingerprint})
        session=SimpleNamespace(workspace='SUBJECT_TEACHER',pending_id=task.id,confirmation={'task_id':str(task.id)})
        db=MagicMock(scalar=AsyncMock(return_value=task),scalars=AsyncMock(return_value=MagicMock(all=lambda:[])))
        assignment_actor=FeatureActor(user,'SUBJECT_TEACHER','assignments',(),True)
        with patch.object(assistant,'policy',AsyncMock()),patch.object(assistant,'owned_class',AsyncMock(return_value=room)),patch.object(assistant,'authorize_feature',AsyncMock(return_value=assignment_actor)) as authorize,patch.object(assistant,'audit'),patch.object(quiz_assignments,'snapshot_questions',AsyncMock(return_value=questions)),patch.object(quiz_assignments,'create_assignment',AsyncMock(return_value={'assignment_id':str(uuid4())})) as create:
            self.assertIsNone(await assistant.confirm(db,actor,session,'Tôi muốn giao bài'))
            create.assert_not_awaited()
            result=await assistant.confirm(db,actor,session,'Đồng ý giao')
            self.assertEqual(result['status'],'COMPLETED')
            self.assertIs(create.await_args.args[1],assignment_actor)
            self.assertEqual(create.await_args.args[2].request_id,task.id)
            self.assertIs(authorize.await_args.args[1],user)

    async def test_retried_assignment_reuses_persisted_result(self):
        user=SimpleNamespace(id=uuid4());student=uuid4();request_id=uuid4()
        p=QuizAssignmentInput(classroom_id=uuid4(),title='Bài kiểm tra',question_ids=[uuid4()],student_ids=[student],request_id=request_id)
        assignment_id=uuid5(NAMESPACE_URL,f'quiz-assignment:{user.id}:{request_id}')
        existing=SimpleNamespace(id=assignment_id,teacher_id=user.id,classroom_id=p.classroom_id,title=p.title,due_date=None,target_type='SELECTED')
        quiz=SimpleNamespace(questions=[{'id':str(p.question_ids[0])}],duration_minutes=None)
        db=MagicMock(get=AsyncMock(side_effect=[existing,quiz]),execute=AsyncMock(),scalars=AsyncMock(return_value=MagicMock(all=lambda:[student])))
        with patch.object(quiz_assignments,'feature_room',AsyncMock()):result=await quiz_assignments.create_assignment(db,user,p)
        self.assertTrue(result['reused']);self.assertEqual(result['assignment_id'],str(assignment_id));db.add.assert_not_called()

    async def test_revoked_and_locked_sessions_rejected(self):
        from src.core.security import get_current_user
        user=SimpleNamespace(id=uuid4(),token_version=2,is_active=True,status='ACTIVE')
        db=MagicMock(execute=AsyncMock(return_value=MagicMock(scalars=lambda:MagicMock(first=lambda:user))))
        request=SimpleNamespace(url=SimpleNamespace(path='/api/v1/topics'),headers={},method='GET')
        for version,status,expected in [(1,'ACTIVE',401),(2,'LOCKED',403)]:
            user.status=status
            with self.subTest(version=version,status=status),patch('src.core.security.decode_token',return_value={'sub':str(user.id),'type':'access','ver':version}):
                with self.assertRaises(HTTPException) as error:await get_current_user(request,SimpleNamespace(credentials='unit-test'),db)
                self.assertEqual(error.exception.status_code,expected)

    async def test_used_question_cannot_be_deleted(self):
        db=MagicMock(scalar=AsyncMock(side_effect=[None,None,uuid4(),None,None]))
        with self.assertRaises(HTTPException) as error:await assert_question_unused(db,uuid4())
        self.assertEqual(error.exception.status_code,409)

    async def test_remedial_reference_prevents_question_deletion(self):
        db=MagicMock(scalar=AsyncMock(side_effect=[None,None,None,None,uuid4()]))
        with self.assertRaises(HTTPException) as error:await assert_question_unused(db,uuid4())
        self.assertEqual(error.exception.status_code,409)

    async def test_assignment_snapshot_holds_shared_question_lock(self):
        question_id=uuid4()
        question=SimpleNamespace(id=question_id,topic_id=uuid4(),content='Câu hỏi',difficulty_level='EASY',explanation='Giải thích',source_reference='',options=[SimpleNamespace(order_index=i,content=str(i),is_correct=i==0) for i in range(4)])
        db=MagicMock(execute=AsyncMock(return_value=MagicMock(scalars=lambda:MagicMock(all=lambda:[question]))),get=AsyncMock(return_value=None))
        await quiz_assignments.snapshot_questions(db,[question_id])
        from sqlalchemy.dialects import postgresql
        sql=str(db.execute.await_args.args[0].compile(dialect=postgresql.dialect()))
        self.assertIn('FOR SHARE OF questions',sql)

    async def test_invalid_visual_embedding_never_written(self):
        from src.core.config import settings
        response=MagicMock(json=lambda:{'embedding':[0]*768,'model_version':'test','index_version':'test'})
        client=MagicMock(post=AsyncMock(return_value=response))
        context=MagicMock(__aenter__=AsyncMock(return_value=client),__aexit__=AsyncMock(return_value=None))
        db=MagicMock(execute=AsyncMock())
        with patch.object(settings,'STUDIO_INTERNAL_TOKEN','unit-test'),patch.object(visual_assets,'image_bytes',AsyncMock(return_value=b'unit-test')),patch('httpx.AsyncClient',return_value=context):
            with self.assertRaises(HTTPException) as error:await visual_assets.index_asset(db,{'id':uuid4()})
        self.assertEqual(error.exception.status_code,503);db.execute.assert_not_awaited()

    async def test_valid_visual_embedding_upserted(self):
        from src.core.config import settings
        response=MagicMock(json=lambda:{'embedding':[1]+[0]*767,'model_version':'test','index_version':'test'})
        client=MagicMock(post=AsyncMock(return_value=response))
        context=MagicMock(__aenter__=AsyncMock(return_value=client),__aexit__=AsyncMock(return_value=None))
        db=MagicMock(execute=AsyncMock())
        with patch.object(settings,'STUDIO_INTERNAL_TOKEN','unit-test'),patch.object(visual_assets,'image_bytes',AsyncMock(return_value=b'unit-test')),patch('httpx.AsyncClient',return_value=context):await visual_assets.index_asset(db,{'id':uuid4()})
        self.assertIn('ON CONFLICT',str(db.execute.await_args.args[0]))


class DocumentComposerRegressionTests(unittest.IsolatedAsyncioTestCase):
    def source(self,text):
        return SimpleNamespace(id=uuid4(),text=text,chunks=[{'id':str(i),'start':i,'end':min(i+1800,len(text)),'text':text[i:i+1800]} for i in range(0,len(text),1800)])

    async def test_unstructured_book_has_contiguous_bounded_source_choices(self):
        from src.services.document_studio import source_sections,GenerateRequest,generation_documents
        text=('Nội dung lịch sử để kiểm thử. '*10000)
        doc=self.source(text);outline=source_sections(doc)
        self.assertGreater(len(outline['sections']),1)
        offset=0
        for part in outline['sections']:
            self.assertEqual(part['start'],offset)
            self.assertLessEqual(part['characters'],16000)
            self.assertEqual(part['kind'],'segment')
            offset=part['end']
        self.assertEqual(offset,len(text))
        picked=outline['sections'][1]
        request=GenerateRequest(document_ids=[doc.id],matrix={'RECALL':1},source_ranges=[dict(document_id=doc.id,start=picked['start'],end=picked['end'],text_sha=outline['text_sha'])])
        scoped=generation_documents(request,[doc])
        self.assertEqual(''.join(c['text'] for c in scoped[0].chunks),text[picked['start']:picked['end']])

    async def test_whole_long_book_still_requires_explicit_selection(self):
        from src.services.document_studio import GenerateRequest,generation_documents
        doc=self.source('Văn bản không có tiêu đề. '*6000)
        with self.assertRaises(HTTPException) as error:generation_documents(GenerateRequest(document_ids=[doc.id],matrix={'RECALL':1}),[doc])
        self.assertEqual(error.exception.status_code,413)

    async def test_document_filter_accepts_ocr_states(self):
        from src.api.v1 import document_studio as api
        for status in ('OCR_PENDING','OCR_FAILED'):
            db=MagicMock(scalar=AsyncMock(return_value=0),execute=AsyncMock(return_value=MagicMock(mappings=lambda:[])))
            result=await api.documents(user=SimpleNamespace(id=uuid4()),db=db,page=1,status=status)
            self.assertEqual(result['items'],[])

    async def test_document_search_normalizes_filename_separators(self):
        from src.api.v1 import document_studio as api
        db=MagicMock(scalar=AsyncMock(return_value=0),execute=AsyncMock(return_value=MagicMock(mappings=lambda:[])))
        await api.documents(user=SimpleNamespace(id=uuid4()),db=db,page=1,q=' Chuyên-đề_lịch-sử Âu Lạc ')
        from sqlalchemy.dialects import postgresql
        compiled=db.execute.await_args.args[0].compile(dialect=postgresql.dialect())
        self.assertIn('chuyên đề lịch sử âu lạc',compiled.params.values())
        self.assertIn('regexp_replace',str(compiled))

    async def test_generation_keeps_the_document_chosen_in_design(self):
        from src.api.v1 import document_studio as api
        from src.services.document_studio import GenerateRequest,DraftQuestion
        doc=self.source('Nội dung nguồn lịch sử đủ để tạo câu hỏi. '*12)
        item=DraftQuestion(document_id=doc.id,chunk_id='0',content='Câu hỏi kiểm thử từ đúng tài liệu?',options=['Phương án A','Phương án B','Phương án C','Phương án D'],correct_index=0,explanation='Giải thích đáp án trong dữ liệu kiểm thử.',cognitive_level='RECALL',source_quote=doc.text[:60])
        request=GenerateRequest(document_ids=[doc.id],matrix={'RECALL':1})
        db=MagicMock(commit=AsyncMock(),refresh=AsyncMock())
        with patch.object(api,'owned_documents',AsyncMock(return_value=[doc])) as owned,patch.object(api,'reserve_generation',AsyncMock()),patch.object(api,'generated_questions',AsyncMock(return_value=([item],'unit-test-model'))) as generated:
            draft=await api.generate(request,SimpleNamespace(id=uuid4()),db)
        self.assertEqual(owned.await_args.args[2],[doc.id])
        self.assertIs(generated.await_args.args[1][0],doc)
        self.assertEqual(draft.document_ids,[str(doc.id)])
        self.assertEqual(draft.questions[0]['document_id'],str(doc.id))


class UnifiedTeacherAssignmentTests(unittest.IsolatedAsyncioTestCase):
    async def test_feature_visibility_follows_checkbox_without_homeroom_duty(self):
        from src.api.v1 import workspaces as api
        roles=[{'code':'SUBJECT_TEACHER','label':'Giáo viên','classrooms':[{'id':str(uuid4()),'duties':['SUBJECT_TEACHER']}]}]
        for enabled in (True,False):
            policy={'version':1,'rules':{'SUBJECT_TEACHER':{'homeroom':enabled}}}
            with patch.object(api,'roles_for',AsyncMock(return_value=roles)),patch('src.services.feature_access.config',AsyncMock(return_value=policy)),patch('src.services.workspace_grants.grants_for',AsyncMock(return_value=[])):
                result=await api.my_roles(SimpleNamespace(id=uuid4()),MagicMock())
            self.assertEqual(result['available_roles'][0]['features']['homeroom'],enabled)

    async def test_legacy_and_current_duties_return_one_teacher_role(self):
        from src.services.workspaces import roles_for
        room=SimpleNamespace(id=uuid4(),name='12A1')
        rows=[('HOMEROOM_TEACHER',room),('SUBJECT_TEACHER',room)]
        db=MagicMock(execute=AsyncMock(return_value=MagicMock(all=lambda:rows)))
        result=await roles_for(db,SimpleNamespace(id=uuid4(),role='TEACHER'))
        self.assertEqual([r['code'] for r in result],['SUBJECT_TEACHER','PARENT'])
        self.assertEqual(result[0]['classrooms'],[{'id':str(room.id),'name':'12A1','duties':['SUBJECT_TEACHER']}])

    async def test_new_duties_only_accept_unified_teacher(self):
        from src.api.v1.workspaces import Duty
        from pydantic import ValidationError
        fields={'user_id':uuid4(),'classroom_id':uuid4(),'academic_year':'2026-2027'}
        self.assertEqual(Duty(**fields).role_scope,'SUBJECT_TEACHER')
        with self.assertRaises(ValidationError):Duty(**fields,role_scope='HOMEROOM_TEACHER')

    async def test_admin_list_merges_duplicate_legacy_duty(self):
        from src.api.v1 import workspaces as api
        owner,room=uuid4(),uuid4()
        legacy=SimpleNamespace(id=uuid4(),user_id=owner,classroom_id=room,academic_year='2026-2027',role_scope='HOMEROOM_TEACHER',is_active=True)
        current=SimpleNamespace(**{**vars(legacy),'id':uuid4(),'role_scope':'SUBJECT_TEACHER'})
        db=MagicMock(execute=AsyncMock(return_value=MagicMock(all=lambda:[(legacy,'Giáo viên','12A1'),(current,'Giáo viên','12A1')])))
        result=await api.duties(SimpleNamespace(id=uuid4()),db)
        self.assertEqual(len(result),1)
        self.assertEqual(result[0]['id'],current.id)
        self.assertEqual(result[0]['role_scope'],'SUBJECT_TEACHER')

    async def test_parent_directory_has_no_duplicate_teacher_cards(self):
        from src.api.v1 import workspaces as api
        room=SimpleNamespace(id=uuid4(),name='12A1',school_year='2026-2027')
        teacher=SimpleNamespace(id=uuid4(),full_name='Giáo viên kiểm thử')
        rows=[(SimpleNamespace(role_scope='HOMEROOM_TEACHER'),teacher),(SimpleNamespace(role_scope='SUBJECT_TEACHER'),teacher)]
        db=MagicMock(get=AsyncMock(return_value=room),scalar=AsyncMock(return_value='0900000000'),execute=AsyncMock(return_value=MagicMock(all=lambda:rows)))
        with patch.object(api,'child_link',AsyncMock(return_value=SimpleNamespace(classroom_id=room.id))):
            result=await api.child_teachers(uuid4(),SimpleNamespace(id=uuid4()),db)
        self.assertEqual(result['teachers'],[{'id':teacher.id,'full_name':teacher.full_name,'contact_phone':'0900000000'}])
        self.assertNotIn('homeroom_teacher',result)
        db.scalar.assert_awaited_once()

    async def test_class_picker_includes_legacy_teacher_classes(self):
        from src.services import workspace_grants as grants
        from sqlalchemy.dialects import postgresql
        user=SimpleNamespace(id=uuid4(),role='TEACHER')
        with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{}})),patch.object(grants,'grants_for',AsyncMock(return_value=[])):
            native,viewable=await grants.picker_class_queries(MagicMock(),user,'SUBJECT_TEACHER')
        sql=str(native.compile(dialect=postgresql.dialect(),compile_kwargs={'literal_binds':True}))
        self.assertIn('HOMEROOM_TEACHER',sql)
        self.assertIn('academic_year',sql)
        self.assertIn('is_active',sql)


class MergedTeacherNoticeTests(unittest.IsolatedAsyncioTestCase):
    async def classes(self,role='TEACHER',workspace='SUBJECT_TEACHER',enabled=True):
        from src.services.workspace_grants import notice_classes
        self.user=SimpleNamespace(id=uuid4(),role=role)
        with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{workspace:{'notices':enabled}}})),patch('src.services.workspace_grants.delegated_scopes',AsyncMock(side_effect=AssertionError('Per-account grants must not be required'))):
            return await notice_classes(MagicMock(),self.user,workspace)

    async def test_enabled_teacher_checkbox_uses_current_staff_classes(self):
        query=await self.classes()
        from sqlalchemy.dialects import postgresql
        sql=str(query.compile(dialect=postgresql.dialect(),compile_kwargs={'literal_binds':True}))
        self.assertIn('staff_assignments',sql)
        self.assertIn('SUBJECT_TEACHER',sql);self.assertIn('HOMEROOM_TEACHER',sql)
        self.assertIn('is_active IS true',sql)
        self.assertIn('academic_year = classrooms.school_year',sql)
        self.assertIn(self.user.id.hex,sql.replace('-',''))

    async def test_disabling_teacher_checkbox_revokes_notice_access(self):
        with self.assertRaises(HTTPException) as error:await self.classes(enabled=False)
        self.assertEqual(error.exception.status_code,403)

    async def test_retired_or_learner_workspaces_cannot_send_notices(self):
        for role in ('STUDENT','PARENT','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT'):
            with self.subTest(workspace=role):
                with self.assertRaises(HTTPException) as error:await self.classes(workspace=role)
                self.assertEqual(error.exception.status_code,403)

    async def test_admin_requires_enabled_notice_checkbox(self):
        with self.assertRaises(HTTPException) as error:await self.classes(role='ADMIN',workspace='ADMIN',enabled=False)
        self.assertEqual(error.exception.status_code,403)
        query=await self.classes(role='ADMIN',workspace='ADMIN')
        self.assertNotIn('WHERE',str(query))

    async def test_outside_assigned_class_remains_not_found(self):
        from src.services import workspace_grants
        db=MagicMock(scalar=AsyncMock(return_value=None))
        with patch.object(workspace_grants,'notice_classes',AsyncMock(return_value=__import__('sqlalchemy').select(__import__('src.models.user',fromlist=['Classroom']).Classroom.id).where(False))):
            with self.assertRaises(HTTPException) as error:await workspace_grants.notice_room(db,SimpleNamespace(id=uuid4()),'SUBJECT_TEACHER',uuid4())
        self.assertEqual(error.exception.status_code,404)


@unittest.skipUnless(__import__('os').getenv('RUN_LOCAL_BUG_DB_TESTS')=='1','Opt-in, rolled-back local PostgreSQL test')
class LocalDatabaseBugTests(unittest.IsolatedAsyncioTestCase):
    async def test_unified_assignment_preserves_legacy_access_until_replacement(self):
        from src.core.database import engine
        from sqlalchemy.ext.asyncio import AsyncSession
        from sqlalchemy import select,func
        from src.models.user import User,Classroom
        from src.models.school import StaffAssignment
        from src.services.school import assign_teacher,teaching_class_ids
        from src.services.workspaces import roles_for
        self.assertEqual(engine.url.host,'postgres')
        room_id=uuid4()
        async with engine.connect() as connection:
            outer=await connection.begin()
            try:
                async with AsyncSession(bind=connection,join_transaction_mode='create_savepoint',expire_on_commit=False) as db:
                    marker=uuid4().hex[:12]
                    old=User(id=uuid4(),username='old_'+marker,password_hash='test',full_name='Giáo viên cũ',role='TEACHER',is_verified=True)
                    new=User(id=uuid4(),username='new_'+marker,password_hash='test',full_name='Giáo viên mới',role='TEACHER',is_verified=True)
                    db.add_all([old,new]);await db.flush()
                    room=Classroom(id=room_id,code='MERGE'+marker,class_code='MERGE'+marker,name='Lớp tạm',grade=12,school_year='2026-2027',teacher_id=old.id)
                    db.add(room);await db.flush()
                    legacy=StaffAssignment(user_id=old.id,classroom_id=room.id,academic_year=room.school_year,role_scope='HOMEROOM_TEACHER')
                    current=StaffAssignment(user_id=old.id,classroom_id=room.id,academic_year=room.school_year,role_scope='SUBJECT_TEACHER')
                    db.add_all([legacy,current]);await db.flush()
                    self.assertEqual((await roles_for(db,old))[0]['classrooms'][0]['duties'],['SUBJECT_TEACHER'])
                    self.assertIn(room.id,(await db.scalars(teaching_class_ids(old.id))).all())
                    with patch('src.services.notifications.staff_assigned',AsyncMock()):
                        await assign_teacher(db,room,new.id,new)
                    await db.flush()
                    self.assertFalse(legacy.is_active)
                    self.assertFalse(current.is_active)
                    self.assertNotIn(room.id,(await db.scalars(teaching_class_ids(old.id))).all())
                    self.assertIn(room.id,(await db.scalars(teaching_class_ids(new.id))).all())
                    self.assertEqual(await db.scalar(select(func.count()).select_from(StaffAssignment).where(StaffAssignment.classroom_id==room.id,StaffAssignment.is_active.is_(True))),1)
                    self.assertEqual(room.teacher_id,new.id)
            finally:
                await outer.rollback()
            self.assertEqual(await connection.scalar(select(func.count()).select_from(Classroom).where(Classroom.id==room_id)),0)
        await engine.dispose()

    async def test_document_picker_and_generation_use_selected_source(self):
        import httpx,hashlib
        from src.core.database import engine,get_db
        from sqlalchemy.ext.asyncio import AsyncSession
        from sqlalchemy import select,func
        from src.models.entities import HistoricalPeriod,HistoricalTopic,User
        from src.models.workflows import TeachingDocument,QuizDraft
        from src.api.v1 import document_studio as api
        from src.services.document_studio import DraftQuestion
        self.assertEqual(engine.url.host,'postgres')
        created_draft=None
        async with engine.connect() as connection:
            outer=await connection.begin()
            try:
                async with AsyncSession(bind=connection,join_transaction_mode='create_savepoint',expire_on_commit=False) as db:
                    marker=uuid4().hex[:12]
                    teacher=User(id=uuid4(),username='picker_'+marker,password_hash='not-a-login',full_name='Giáo viên kiểm thử nguồn',role='TEACHER',is_verified=True)
                    period=HistoricalPeriod(id=uuid4(),name='Thời kỳ kiểm thử nguồn',slug='picker-'+marker,start_year=1945,end_year=1954)
                    db.add_all([teacher,period]);await db.flush()
                    topic=HistoricalTopic(id=uuid4(),period_id=period.id,code='PICK_'+marker,title='Chủ đề kiểm thử nguồn',summary='Dữ liệu tạm')
                    db.add(topic);await db.flush()
                    text='Nội dung lịch sử của tài liệu được giáo viên chọn để soạn câu hỏi. '*20
                    chosen=TeachingDocument(id=uuid4(),owner_id=teacher.id,topic_id=topic.id,title='Chuyên-đề-lịch-sử-Âu-Lạc',grade=12,textbook='KNTT',filename='test.txt',sha256=hashlib.sha256(text.encode()).hexdigest(),file_bytes=b'',text=text,chunks=[dict(id='0',start=0,end=len(text),text=text)],status='PRIVATE')
                    other=TeachingDocument(id=uuid4(),owner_id=teacher.id,topic_id=topic.id,title='Tài liệu khác',grade=12,textbook='KNTT',filename='other.txt',sha256='0'*64,file_bytes=b'',text='Nguồn khác.',chunks=[dict(id='0',start=0,end=11,text='Nguồn khác.')],status='PRIVATE')
                    db.add_all([chosen,other]);await db.flush()
                    app=FastAPI();app.include_router(api.router,prefix='/api/v1')
                    app.dependency_overrides[api.teacher]=lambda:teacher
                    async def local_db():yield db
                    app.dependency_overrides[get_db]=local_db
                    item=DraftQuestion(document_id=chosen.id,chunk_id='0',content='Câu hỏi kiểm thử đúng tài liệu nào?',options=['Phương án A','Phương án B','Phương án C','Phương án D'],correct_index=0,explanation='Lời giải kiểm thử được đối chiếu nguồn.',cognitive_level='RECALL',source_quote=text[:70])
                    with patch.object(api,'reserve_generation',AsyncMock()),patch.object(api,'generated_questions',AsyncMock(return_value=([item],'unit-test-model'))) as generate:
                        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://unit-test') as client:
                            listing=await client.get('/api/v1/teacher/documents',params=dict(page=1,q='chuyên đề lịch sử Âu Lạc'))
                            self.assertEqual(listing.status_code,200)
                            self.assertEqual([d['id'] for d in listing.json()['items']],[str(chosen.id)])
                            picked=await client.get('/api/v1/teacher/documents',params=dict(ids=str(chosen.id)))
                            self.assertEqual([d['id'] for d in picked.json()],[str(chosen.id)])
                            response=await client.post('/api/v1/teacher/documents/generate-questions',json=dict(document_ids=[str(chosen.id)],matrix={'RECALL':1},guidance=''))
                            self.assertEqual(response.status_code,200,response.text)
                            self.assertEqual(response.json()['document_ids'],[str(chosen.id)])
                            self.assertEqual(generate.await_args.args[1][0].id,chosen.id)
                            created_draft=response.json()['id']
                    self.assertEqual(await db.scalar(select(func.count()).select_from(QuizDraft).where(QuizDraft.id==created_draft)),1)
            finally:
                await outer.rollback()
            if created_draft:self.assertEqual(await connection.scalar(select(func.count()).select_from(QuizDraft).where(QuizDraft.id==created_draft)),0)
        await engine.dispose()

    async def test_topic_source_and_assignment_idempotency_roundtrip(self):
        from src.core.database import engine
        from sqlalchemy.ext.asyncio import AsyncSession
        from sqlalchemy import select,func
        from src.models.entities import HistoricalPeriod,HistoricalTopic,User,Classroom,ClassroomStudent,LearningAssignment
        self.assertEqual(engine.url.host,'postgres','This test must never target a remote database')
        topic_id=uuid4();assignment_id=None
        async with engine.connect() as connection:
            outer=await connection.begin()
            try:
                async with AsyncSession(bind=connection,join_transaction_mode='create_savepoint',expire_on_commit=False) as db:
                    marker=uuid4().hex[:12]
                    teacher=User(id=uuid4(),username='bug_t_'+marker,password_hash='not-a-login',full_name='Giáo viên kiểm thử',role='TEACHER',is_verified=True)
                    student=User(id=uuid4(),username='bug_s_'+marker,password_hash='not-a-login',full_name='Học sinh kiểm thử',role='STUDENT',is_verified=True)
                    db.add_all([teacher,student]);await db.flush()
                    period=HistoricalPeriod(id=uuid4(),name='Thời kỳ kiểm thử',slug='bug-'+marker,start_year=1945,end_year=1954)
                    db.add(period);await db.flush()
                    topic=HistoricalTopic(id=topic_id,period_id=period.id,code='BUG_'+marker,title='Chủ đề kiểm thử',summary='Dữ liệu tạm',source_reference='Nguồn kiểm thử https://example.com/source')
                    room=Classroom(id=uuid4(),code='BUG'+marker,class_code='BUG'+marker,name='Lớp kiểm thử',grade=12,school_year='2026-2027',teacher_id=teacher.id)
                    db.add_all([topic,room]);await db.flush()
                    db.add(ClassroomStudent(classroom_id=room.id,student_id=student.id));await db.flush()
                    await db.commit()
                    db.expire(topic)
                    saved=await db.get(HistoricalTopic,topic_id)
                    self.assertEqual(saved.source_reference,'Nguồn kiểm thử https://example.com/source')
                    payload=QuizAssignmentInput(classroom_id=room.id,title='Bài tạm',question_ids=[uuid4()],request_id=uuid4())
                    with patch.object(quiz_assignments,'feature_room',AsyncMock()),patch.object(quiz_assignments,'snapshot_questions',AsyncMock(return_value=[{'id':str(payload.question_ids[0])}])),patch('src.services.notifications.assignment_created',AsyncMock()):
                        first=await quiz_assignments.create_assignment(db,teacher,payload)
                        assignment_id=first['assignment_id']
                        second=await quiz_assignments.create_assignment(db,teacher,payload)
                        self.assertTrue(second['reused']);self.assertEqual(first['assignment_id'],second['assignment_id'])
                        with self.assertRaises(HTTPException):await quiz_assignments.create_assignment(db,teacher,payload.model_copy(update={'title':'Nội dung khác'}))
                    self.assertEqual(await db.scalar(select(func.count()).select_from(LearningAssignment).where(LearningAssignment.id==assignment_id)),1)
            finally:
                await outer.rollback()
            self.assertEqual(await connection.scalar(select(func.count()).select_from(HistoricalTopic).where(HistoricalTopic.id==topic_id)),0)
        await engine.dispose()


if __name__=='__main__':unittest.main(verbosity=2)
