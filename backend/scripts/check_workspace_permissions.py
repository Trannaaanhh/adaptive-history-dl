"""Opt-in feature guard tests; no role mutation, provider or production changes."""
import unittest
from types import SimpleNamespace
from uuid import uuid4
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi import HTTPException
from src.services import workspace_grants as g
from src.services.feature_access import FEATURES, ROLES

class FeatureAuthorizationTests(unittest.IsolatedAsyncioTestCase):
    async def access(self,feature,workspace,enabled=True,scopes=(),user=None,native=None):
        user=user or SimpleNamespace(id=uuid4(),role='TEACHER',is_verified=True)
        active=set(FEATURES)-{'lesson_plans','slides','timetable'}
        with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{workspace:{feature:enabled}}})),patch.object(g,'delegated_scopes',AsyncMock(return_value=list(scopes))):
            return await g.authorize_feature(MagicMock(),user,workspace,feature,native)
    async def test_disabled_feature_never_passes_even_with_system_grant(self):
        for feature in set(FEATURES)-{'lesson_plans','slides','timetable'}:
            for workspace in ROLES:
                with self.subTest(feature=feature,workspace=workspace),self.assertRaises(HTTPException) as error:
                    await self.access(feature,workspace,False,[{'kind':'SYSTEM'}])
                self.assertEqual(error.exception.status_code,403)
    async def test_non_native_feature_requires_explicit_scope(self):
        for feature,(_,native) in FEATURES.items():
            if feature in {'lesson_plans','slides','timetable'}:continue
            for workspace in ROLES:
                if workspace in native:continue
                with self.subTest(feature=feature,workspace=workspace),self.assertRaises(HTTPException):
                    await self.access(feature,workspace)
    async def test_native_self_features_preserve_actual_identity_and_role(self):
        for feature in ['student','cat','family','assistant','scanner']:
            for workspace in FEATURES[feature][1]:
                user=SimpleNamespace(id=uuid4(),role='ADMIN',is_verified=True)
                actor=await self.access(feature,workspace,scopes=[{'kind':'SYSTEM'}],user=user)
                self.assertEqual(actor.id,user.id);self.assertEqual(actor.role,'ADMIN');self.assertIs(actor.user,user)
                self.assertEqual(actor.workspace,workspace)
                if workspace!='ADMIN':self.assertFalse(g.native_admin(actor))
    async def test_native_student_assignments_do_not_authorize_teacher_management(self):
        with self.assertRaises(HTTPException):await self.access('assignments','STUDENT',native=('SUBJECT_TEACHER','ADMIN'))
    async def test_explicit_class_grant_has_no_native_teaching_query(self):
        room=uuid4();user=SimpleNamespace(id=uuid4(),role='TEACHER')
        actor=await self.access('reports','HOMEROOM_TEACHER',scopes=[{'kind':'CLASS','classroom_id':str(room),'academic_year':'2026-2027'}],user=user)
        query=str(g.feature_class_query(actor).compile(compile_kwargs={'literal_binds':True}))
        self.assertNotIn('staff_assignments',query);self.assertIn(room.hex,query.replace('-',''))
        self.assertEqual(actor.role,'TEACHER')
    async def test_grant_to_different_account_is_not_reused(self):
        a=SimpleNamespace(id=uuid4(),role='TEACHER');b=SimpleNamespace(id=uuid4(),role='TEACHER')
        actor=await self.access('documents','HOMEROOM_TEACHER',scopes=[{'kind':'SYSTEM'}],user=a)
        with self.assertRaises(HTTPException):await self.access('documents','HOMEROOM_TEACHER',user=b)
        self.assertEqual(actor.id,a.id)
    async def test_nonexistent_workspace_fails_before_grants_are_read(self):
        with patch('src.services.workspaces.validate_workspace',AsyncMock(side_effect=HTTPException(403,'not assigned'))),patch.object(g,'delegated_scopes',AsyncMock()) as read:
            with self.assertRaises(HTTPException):await g.authorize_feature(MagicMock(),SimpleNamespace(id=uuid4(),role='STUDENT'),'ADMIN','student')
            read.assert_not_awaited()
    async def test_no_stale_permission_cache_after_revocation(self):
        user=SimpleNamespace(id=uuid4(),role='TEACHER')
        await self.access('documents','HOMEROOM_TEACHER',scopes=[{'kind':'SYSTEM'}],user=user)
        with self.assertRaises(HTTPException):await self.access('documents','HOMEROOM_TEACHER',user=user)
    async def test_class_bound_lookup_filters_before_returning_data(self):
        from sqlalchemy import select
        from src.models.user import Classroom
        actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='STUDENT'),'STUDENT','assignments',({'kind':'CLASS','classroom_id':str(uuid4()),'academic_year':'2026-2027'},),False)
        db=MagicMock();db.scalar=AsyncMock(return_value=None)
        with self.assertRaises(HTTPException) as error:await g.feature_room(db,actor,uuid4())
        self.assertEqual(error.exception.status_code,404)
        self.assertIn(' IN ',str(db.scalar.call_args.args[0]))


class StudentNoteOwnershipTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.api.v1 import student
        self.api=student
        self.user=SimpleNamespace(id=uuid4(),role='TEACHER')
        self.actor=g.FeatureActor(self.user,'SUBJECT_TEACHER','student',({'kind':'SELF'},),False)
        self.db=MagicMock();self.db.execute=AsyncMock();self.db.get=AsyncMock();self.db.commit=AsyncMock();self.db.refresh=AsyncMock();self.db.delete=AsyncMock()
    async def test_other_student_id_cannot_be_read_or_written(self):
        for action in ('list','create'):
            with self.subTest(action=action),self.assertRaises(HTTPException) as error:
                if action=='list':await self.api.list_notes(uuid4(),self.actor,self.db)
                else:await self.api.add_note(self.api.NoteInput(title='TEST',content='TEST'),uuid4(),self.actor,self.db)
            self.assertEqual(error.exception.status_code,403)
        self.db.execute.assert_not_awaited();self.db.commit.assert_not_awaited()
    async def test_list_query_keeps_authenticated_owner_predicate(self):
        self.db.execute.return_value=MagicMock(scalars=lambda:MagicMock(all=lambda:[]))
        self.assertEqual(await self.api.list_notes(None,self.actor,self.db),[])
        sql=str(self.db.execute.call_args.args[0].compile(compile_kwargs={'literal_binds':True}))
        self.assertIn(self.actor.id.hex,sql.replace('-',''));self.assertIn('student_id',sql)
    async def test_create_uses_real_account_id_without_changing_role(self):
        await self.api.add_note(self.api.NoteInput(title='TEST',content='TEST'),None,self.actor,self.db)
        row=self.db.add.call_args.args[0]
        self.assertEqual(row.student_id,self.user.id);self.assertEqual(self.user.role,'TEACHER')
        self.db.commit.assert_awaited_once()
    async def test_cannot_update_someone_elses_note(self):
        row=SimpleNamespace(student_id=uuid4(),title='KEEP',note_content='KEEP')
        self.db.get.return_value=row
        with self.assertRaises(HTTPException) as error:await self.api.update_note(uuid4(),self.api.NoteInput(title='CHANGE',content='CHANGE'),self.actor,self.db)
        self.assertEqual(error.exception.status_code,404);self.assertEqual(row.title,'KEEP');self.db.commit.assert_not_awaited()
    async def test_delete_keeps_owner_filter_and_rejects_missing_owned_row(self):
        self.db.execute.return_value=MagicMock(scalars=lambda:MagicMock(first=lambda:None))
        with self.assertRaises(HTTPException):await self.api.delete_note(uuid4(),self.actor,self.db)
        sql=str(self.db.execute.call_args.args[0].compile(compile_kwargs={'literal_binds':True}))
        self.assertIn(self.actor.id.hex,sql.replace('-',''));self.db.delete.assert_not_awaited();self.db.commit.assert_not_awaited()


class ClassFeatureBoundaryTests(unittest.IsolatedAsyncioTestCase):
    def actor(self,feature,kind='CLASS'):
        room=uuid4()
        scope={'kind':kind,'classroom_id':str(room),'academic_year':'2026-2027'} if kind=='CLASS' else {'kind':kind}
        return g.FeatureActor(SimpleNamespace(id=uuid4(),role='STUDENT'),'STUDENT',feature,(scope,),False),room
    async def test_homeroom_class_grant_is_exact_and_keeps_real_role(self):
        actor,room=self.actor('homeroom')
        sql=str(g.feature_class_query(actor).compile(compile_kwargs={'literal_binds':True}))
        self.assertIn(room.hex,sql.replace('-',''));self.assertNotIn('staff_assignments',sql)
        self.assertEqual(actor.role,'STUDENT');self.assertFalse(g.native_admin(actor))
    async def test_homeroom_outside_class_rejected_before_membership_or_write(self):
        actor,_=self.actor('homeroom');db=MagicMock();db.scalar=AsyncMock(return_value=None);db.commit=AsyncMock()
        with self.assertRaises(HTTPException) as error:await g.feature_room(db,actor,uuid4(),lock=True)
        self.assertEqual(error.exception.status_code,404);db.commit.assert_not_awaited()
        sql=str(db.scalar.call_args.args[0]);self.assertIn('FOR UPDATE',sql);self.assertIn(' IN ',sql)
    async def test_homeroom_room_returns_only_query_result(self):
        actor,room=self.actor('homeroom');record=SimpleNamespace(id=room);db=MagicMock();db.scalar=AsyncMock(return_value=record)
        self.assertIs(await g.feature_room(db,actor,room),record)
        sql=str(db.scalar.call_args.args[0].compile(compile_kwargs={'literal_binds':True}));self.assertIn(room.hex,sql.replace('-',''))
    def test_expired_scope_does_not_apply(self):
        self.assertEqual(g.valid_scopes([{'kind':'CLASS','classroom_id':str(uuid4()),'academic_year':'2026-2027','expires_at':'2020-01-01T00:00:00Z'}],'homeroom'),[])
    async def test_old_academic_year_does_not_apply(self):
        actor,room=self.actor('homeroom');db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(all=lambda:[(room,'2027-2028')]))
        with patch.object(g,'grants_for',AsyncMock(return_value=[{'feature':'reports','scopes':list(actor.scopes)}])):
            self.assertEqual(await g.delegated_scopes(db,actor.user,'HOMEROOM_TEACHER','reports'),[])
    async def test_valid_current_year_scope_applies(self):
        actor,room=self.actor('homeroom');db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(all=lambda:[(room,'2026-2027')]))
        with patch.object(g,'grants_for',AsyncMock(return_value=[{'feature':'reports','scopes':list(actor.scopes)}])):
            self.assertEqual(await g.delegated_scopes(db,actor.user,'HOMEROOM_TEACHER','reports'),list(actor.scopes))
    def test_system_scope_does_not_change_admin_identity(self):
        actor,_=self.actor('homeroom','SYSTEM');self.assertNotIn('WHERE',str(g.feature_class_query(actor)));self.assertFalse(g.native_admin(actor))


class HomeroomEndpointTests(unittest.IsolatedAsyncioTestCase):
    async def call(self,path,method='GET',enabled=True,scopes=(),workspace='HOMEROOM_TEACHER',payload=None):
        from contextlib import ExitStack
        from fastapi import FastAPI
        from httpx import ASGITransport,AsyncClient
        from src.api.v1 import workspaces as api
        from src.core.security import get_current_user
        from src.core.database import get_db
        user=SimpleNamespace(id=uuid4(),role='TEACHER',is_verified=True)
        db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(scalars=lambda:MagicMock(all=lambda:[])))
        db.scalar=AsyncMock(return_value=None);db.commit=AsyncMock()
        app=FastAPI();app.include_router(api.router,prefix='/api/v1')
        async def current():return user
        async def database():yield db
        app.dependency_overrides[get_current_user]=current;app.dependency_overrides[get_db]=database
        with ExitStack() as stack:
            stack.enter_context(patch('src.services.workspaces.roles_for',AsyncMock(return_value=[{'code':'SUBJECT_TEACHER'},{'code':'HOMEROOM_TEACHER'}])))
            stack.enter_context(patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{'HOMEROOM_TEACHER':{'homeroom':enabled},'SUBJECT_TEACHER':{'homeroom':enabled}}})))
            stack.enter_context(patch.object(g,'delegated_scopes',AsyncMock(return_value=list(scopes))))
            async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as client:
                response=await client.request(method,'/api/v1'+path,headers={'X-Active-Role':workspace},json=payload)
        return response,db
    async def test_native_class_list_keeps_staff_assignment_filter(self):
        room=uuid4();response,db=await self.call('/homeroom/classes',scopes=[{'kind':'CLASS','classroom_id':str(room),'academic_year':'2026-2027'}])
        self.assertEqual(response.status_code,200);sql=str(db.execute.call_args.args[0].compile(compile_kwargs={'literal_binds':True}));self.assertIn('staff_assignments',sql);self.assertIn('HOMEROOM_TEACHER',sql)
    async def test_disabled_or_ungranted_does_not_query_roster(self):
        for enabled,scopes in [(False,[{'kind':'SYSTEM'}]),(True,[])]:
            response,db=await self.call('/homeroom/classes',enabled=enabled,scopes=scopes,workspace='SUBJECT_TEACHER')
            self.assertEqual(response.status_code,403);db.execute.assert_not_awaited();db.commit.assert_not_awaited()
    async def test_forged_admin_workspace_is_rejected(self):
        response,db=await self.call('/homeroom/classes',workspace='ADMIN',scopes=[{'kind':'SYSTEM'}]);self.assertEqual(response.status_code,403);db.execute.assert_not_awaited()
    async def test_outside_class_roster_is_not_read(self):
        response,db=await self.call('/homeroom/class-roster?classroom_id='+str(uuid4()),scopes=[{'kind':'CLASS','classroom_id':str(uuid4()),'academic_year':'2026-2027'}])
        self.assertEqual(response.status_code,404);db.execute.assert_not_awaited();db.commit.assert_not_awaited()
    async def test_pin_outside_scope_does_not_write(self):
        response,db=await self.call('/homeroom/generate-student-pin','POST',scopes=[{'kind':'CLASS','classroom_id':str(uuid4()),'academic_year':'2026-2027'}],payload={'classroom_id':str(uuid4()),'student_id':str(uuid4())})
        self.assertEqual(response.status_code,404);db.commit.assert_not_awaited();db.add.assert_not_called()


class DocumentDesignOwnershipTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.api.v1 import library_workspace as api
        self.api=api;self.doc_id=uuid4();self.user=SimpleNamespace(id=uuid4(),role='TEACHER')
        self.actor=g.FeatureActor(self.user,'SUBJECT_TEACHER','documents',({'kind':'SYSTEM'},),True)
        self.db=MagicMock();self.db.get=AsyncMock();self.db.execute=AsyncMock();self.db.commit=AsyncMock()
    async def test_owned_document_is_accessible(self):
        doc=SimpleNamespace(id=self.doc_id,owner_id=self.user.id);self.db.get.return_value=doc
        self.assertIs(await self.api.owned_doc(self.db,self.actor,self.doc_id),doc)
    async def test_someone_elses_document_is_rejected(self):
        self.db.get.return_value=SimpleNamespace(id=self.doc_id,owner_id=uuid4())
        with self.assertRaises(HTTPException) as error:await self.api.owned_doc(self.db,self.actor,self.doc_id)
        self.assertEqual(error.exception.status_code,404);self.db.execute.assert_not_awaited();self.db.commit.assert_not_awaited()
    async def test_actual_admin_in_delegated_workspace_does_not_bypass_owner(self):
        actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='ADMIN'),'PARENT','documents',({'kind':'SYSTEM'},),False)
        self.db.get.return_value=SimpleNamespace(id=self.doc_id,owner_id=uuid4())
        with self.assertRaises(HTTPException):await self.api.owned_doc(self.db,actor,self.doc_id)
    async def test_native_admin_keeps_existing_review_access(self):
        actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='ADMIN'),'ADMIN','documents',(),True)
        doc=SimpleNamespace(id=self.doc_id,owner_id=uuid4());self.db.get.return_value=doc
        self.assertIs(await self.api.owned_doc(self.db,actor,self.doc_id),doc)


class CurriculumMutationSafetyTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.api.v1 import topics
        self.api=topics;self.db=MagicMock();self.db.get=AsyncMock();self.db.scalar=AsyncMock();self.db.delete=AsyncMock();self.db.execute=AsyncMock();self.db.commit=AsyncMock();self.db.refresh=AsyncMock()
        self.actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='STUDENT'),'STUDENT','curriculum',({'kind':'SYSTEM'},),False)
    async def test_topic_with_references_is_not_deleted(self):
        with patch.object(self.api,'_topic_or_404',AsyncMock()),patch.object(self.api,'_topic_references',AsyncMock(return_value=['questions'])):
            with self.assertRaises(HTTPException) as error:await self.api.delete_topic(uuid4(),self.db,self.actor,None)
        self.assertEqual(error.exception.status_code,409);self.db.delete.assert_not_awaited();self.db.execute.assert_not_awaited();self.db.commit.assert_not_awaited()
    async def test_period_with_topics_is_not_deleted(self):
        self.db.scalar.return_value=True
        with patch.object(self.api,'_period_or_404',AsyncMock()):
            with self.assertRaises(HTTPException) as error:await self.api.delete_period(uuid4(),self.db,self.actor,None)
        self.assertEqual(error.exception.status_code,409);self.db.delete.assert_not_awaited();self.db.commit.assert_not_awaited()
    async def test_relation_cycle_is_rejected_without_mutation(self):
        from src.schemas.content_graph import RelationCreate
        source,target=uuid4(),uuid4();payload=RelationCreate(source_topic_id=source,target_topic_id=target)
        with patch.object(self.api,'_check_topic_exists',AsyncMock()),patch.object(self.api,'_ensure_acyclic',AsyncMock(side_effect=HTTPException(422,'cycle'))):
            with self.assertRaises(HTTPException):await self.api.create_relation(payload,self.db,self.actor,None)
        self.db.add.assert_not_called();self.db.commit.assert_not_awaited()
    async def test_create_topic_records_real_account_as_author(self):
        from src.schemas.content_graph import TopicCreate
        payload=TopicCreate(code='TEST-ONLY',title='TEST ONLY',summary='TEST ONLY SUMMARY',period_id=uuid4())
        with patch.object(self.api,'_period_or_404',AsyncMock()),patch.object(self.api,'invalidate_graph_cache',AsyncMock()):
            await self.api.create_topic(payload,self.db,self.actor,None)
        self.assertEqual(self.db.add.call_args.args[0].created_by,self.actor.id);self.assertEqual(self.actor.role,'STUDENT')


class PeerReviewOwnershipTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.api.v1 import workspaces as api
        self.api=api
        self.user=SimpleNamespace(id=uuid4(),role='ADMIN')
        self.row=SimpleNamespace(id=uuid4(),draft_id=uuid4(),owner_id=self.user.id,status='PENDING')
        self.db=MagicMock()
        self.db.get=AsyncMock(return_value=self.row)
        self.db.scalar=AsyncMock(side_effect=[SimpleNamespace(id=self.row.draft_id),self.row])
        self.db.commit=AsyncMock()

    async def test_author_cannot_approve_own_draft(self):
        with self.assertRaises(HTTPException) as error:
            await self.api.peer_decision(self.row.id,self.api.PeerDecision(decision='APPROVED',note='TEST ONLY',historical_fact_verified=True),self.user,self.db)
        self.assertEqual(error.exception.status_code,403)
        self.assertEqual(self.row.status,'PENDING')
        self.db.commit.assert_not_awaited()

    async def test_admin_cannot_approve_old_version(self):
        self.row.owner_id=uuid4()
        self.row.fingerprint='old'
        with patch.object(self.api,'fingerprint',return_value='new'),self.assertRaises(HTTPException) as error:
            await self.api.peer_decision(self.row.id,self.api.PeerDecision(decision='APPROVED',note='TEST ONLY',historical_fact_verified=True),self.user,self.db)
        self.assertEqual(error.exception.status_code,409)
        self.db.commit.assert_not_awaited()

    async def test_admin_can_approve_matching_version(self):
        self.row.owner_id=uuid4()
        self.row.fingerprint='same'
        with patch.object(self.api,'fingerprint',return_value='same'),patch.object(self.api,'audit'),patch('src.services.notification_events.peer_decided',AsyncMock()):
            result=await self.api.peer_decision(self.row.id,self.api.PeerDecision(decision='APPROVED',note='TEST ONLY',historical_fact_verified=True),self.user,self.db)
        self.assertEqual(result['status'],'APPROVED')
        self.assertEqual(self.row.reviewer_id,self.user.id)
        self.db.commit.assert_awaited_once()

    def test_review_endpoints_share_admin_publication_guard(self):
        from src.services.feature_access import feature_for,eligible_roles
        for path,method in [('/api/v1/admin/shared-reviews','GET'),('/api/v1/admin/shared-reviews/example','POST')]:
            self.assertEqual(feature_for(path,method),'publication')
        self.assertEqual(eligible_roles('publication'),['ADMIN'])
        self.assertNotIn('HEAD_OF_DEPARTMENT',ROLES)


class ClassPickerScopeTests(unittest.IsolatedAsyncioTestCase):
    async def query(self,enabled=True,feature='reports',expiry=None,kind='CLASS'):
        room=uuid4();user=SimpleNamespace(id=uuid4(),role='TEACHER');scope={'kind':kind}
        if kind=='CLASS':scope.update(classroom_id=str(room),academic_year='2026-2027')
        if expiry:scope['expires_at']=expiry
        with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{'HOMEROOM_TEACHER':{feature:enabled}}})),patch.object(g,'grants_for',AsyncMock(return_value=[{'feature':feature,'scopes':[scope]}])) as read:
            native,query=await g.picker_class_queries(MagicMock(),user,'HOMEROOM_TEACHER')
        self.assertEqual(read.call_args.args[1],user.id);self.assertEqual(read.call_args.args[2],'HOMEROOM_TEACHER')
        return room,str(query.compile(compile_kwargs={'literal_binds':True})),str(native.compile(compile_kwargs={'literal_binds':True}))
    async def test_picker_only_adds_current_year_class_from_enabled_feature(self):
        room,sql,native=await self.query();self.assertIn(room.hex,sql.replace('-',''));self.assertIn('2026-2027',sql);self.assertIn('HOMEROOM_TEACHER',native)
    async def test_disabled_expired_and_unintegrated_feature_do_not_add_class(self):
        for options in ({'enabled':False},{'expiry':'2020-01-01T00:00:00Z'},{'feature':'lesson_plans'}):
            room,sql,_=await self.query(**options);self.assertNotIn(room.hex,sql.replace('-',''))
    async def test_system_grant_adds_picker_metadata_without_admin_identity(self):
        _,sql,_=await self.query(kind='SYSTEM');self.assertNotIn('WHERE',sql)


class AssignmentBoundaryTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.services import quiz_assignments,assignment_results
        self.quiz=quiz_assignments;self.results=assignment_results
        self.actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='STUDENT'),'STUDENT','assignments',({'kind':'CLASS','classroom_id':str(uuid4()),'academic_year':'2026-2027'},),False)
        self.db=MagicMock();self.db.execute=AsyncMock();self.db.get=AsyncMock();self.db.commit=AsyncMock();self.db.flush=AsyncMock()
    async def test_cannot_create_assignment_outside_class(self):
        payload=SimpleNamespace(classroom_id=uuid4())
        with patch.object(self.quiz,'feature_room',AsyncMock(side_effect=HTTPException(404,'outside'))):
            with self.assertRaises(HTTPException):await self.quiz.create_assignment(self.db,self.actor,payload)
        self.db.execute.assert_not_awaited();self.db.add.assert_not_called();self.db.commit.assert_not_awaited()
    async def test_assignment_recipient_must_be_member(self):
        payload=SimpleNamespace(classroom_id=uuid4(),student_ids=[uuid4()])
        self.db.execute.return_value=MagicMock(scalars=lambda:iter([]))
        with patch.object(self.quiz,'feature_room',AsyncMock()):
            with self.assertRaises(HTTPException) as error:await self.quiz.create_assignment(self.db,self.actor,payload)
        self.assertEqual(error.exception.status_code,422);self.db.add.assert_not_called()
    async def test_results_do_not_read_students_before_class_scope_check(self):
        self.db.get.return_value=SimpleNamespace(classroom_id=uuid4())
        with patch.object(self.results,'feature_room',AsyncMock(side_effect=HTTPException(404,'outside'))):
            with self.assertRaises(HTTPException):await self.results.assignment_results(self.db,self.actor,uuid4())
        self.db.execute.assert_not_awaited();self.db.commit.assert_not_awaited()


class ScannerPublicationBoundaryTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from src.api.v1 import visual_rag
        self.api=visual_rag;self.db=MagicMock();self.db.execute=AsyncMock()
        self.actor=g.FeatureActor(SimpleNamespace(id=uuid4(),role='ADMIN'),'PARENT','scanner',({'kind':'SELF'},),False)
    async def row(self,status='PRIVATE',reason=None):
        item={'id':uuid4(),'owner_id':self.actor.id,'status':status}
        self.db.execute.return_value=MagicMock(mappings=lambda:MagicMock(first=lambda:item))
        with patch.object(self.api,'review_reason',return_value=reason):return await self.api.accessible(self.db,item['id'],self.actor)
    async def test_scanner_grant_cannot_read_private_asset_even_if_real_admin_or_owner(self):
        for state in ['PRIVATE','PENDING','REVOKED']:
            with self.subTest(state=state),self.assertRaises(HTTPException):await self.row(state)
    async def test_approved_asset_still_requires_valid_review_metadata(self):
        with self.assertRaises(HTTPException):await self.row('APPROVED','missing source')
    async def test_scanner_can_read_approved_asset_only(self):
        self.assertEqual((await self.row('APPROVED'))['status'],'APPROVED');self.assertFalse(g.native_admin(self.actor))


class ProtectedAdminBoundaryTests(unittest.IsolatedAsyncioTestCase):
    async def test_root_admin_role_guard_rejects_granted_student_and_other_workspace(self):
        from src.core.security import require_role
        guard=require_role('ADMIN')
        for actual,workspace in [('STUDENT','STUDENT'),('ADMIN','PARENT')]:
            user=SimpleNamespace(id=uuid4(),role=actual,is_verified=True)
            with patch('src.services.workspaces.roles_for',AsyncMock(return_value=[{'code':workspace}])),self.assertRaises(HTTPException) as error:
                await guard(user,MagicMock(),workspace)
            self.assertEqual(error.exception.status_code,403)
    async def test_feature_actor_does_not_authorize_policy_admin(self):
        from src.api.v1.role_permissions import policy_admin
        user=SimpleNamespace(id=uuid4(),role='STUDENT',is_verified=True)
        actor=g.FeatureActor(user,'STUDENT','users',({'kind':'SYSTEM'},),False)
        with self.assertRaises(HTTPException):await policy_admin(actor,'STUDENT')
    async def test_delegated_user_manager_cannot_lock_admin(self):
        from src.api.v1.admin import toggle_user_status
        user=SimpleNamespace(id=uuid4(),role='STUDENT');actor=g.FeatureActor(user,'STUDENT','users',({'kind':'SYSTEM'},),False)
        target=SimpleNamespace(id=uuid4(),role='ADMIN',status='ACTIVE',is_active=True)
        db=MagicMock();db.execute=AsyncMock(return_value=MagicMock(scalars=lambda:MagicMock(first=lambda:target)));db.commit=AsyncMock();db.refresh=AsyncMock()
        with patch('src.services.notification_events.account_changed',AsyncMock()):
            with self.assertRaises(HTTPException) as error:await toggle_user_status(target.id,actor,db)
        self.assertEqual(error.exception.status_code,403);self.assertEqual(target.status,'ACTIVE');db.commit.assert_not_awaited()


class BusinessMatrixTests(unittest.IsolatedAsyncioTestCase):
    cross={
        'documents':{'HOMEROOM_TEACHER'},
        'questions':{'HOMEROOM_TEACHER'},
        'reports':{'HOMEROOM_TEACHER'},
        'notices':{'SUBJECT_TEACHER','ADMIN'},
    }
    def test_all_active_matrix_cells_follow_business_allowlist(self):
        from src.services.feature_access import feature_allowed,feature_enabled,eligible_roles
        active=set(FEATURES)-{'lesson_plans','slides','timetable'};self.assertEqual(len(active),19)
        legacy={r:{f:True for f in FEATURES} for r in ROLES}
        for f in active:
            expected=set(FEATURES[f][1])|self.cross.get(f,set())
            self.assertEqual(set(eligible_roles(f)),expected)
            for role in ROLES:
                with self.subTest(role=role,feature=f):
                    self.assertEqual(feature_allowed(role,f),role in expected)
                    self.assertEqual(feature_enabled(legacy,role,f),role in expected)
                    self.assertFalse(feature_enabled({role:{f:False}},role,f))
        self.assertEqual(set(g.DELEGATED_FEATURES),set(self.cross)|{'parent_link_review'})
    async def test_policy_metadata_and_checked_values_ignore_unsupported_legacy_flags(self):
        from src.api.v1 import role_permissions as api
        legacy={r:{f:True for f in FEATURES} for r in ROLES}
        with patch.object(api,'config',AsyncMock(return_value={'version':1,'rules':legacy})):
            policy=await api.get_policy(SimpleNamespace(id=uuid4(),role='ADMIN'),MagicMock())
        for f in policy['features']:
            expected=set(FEATURES[f['key']][1])|self.cross.get(f['key'],set())
            self.assertEqual(set(f['eligible_roles']),expected);self.assertTrue(f['restriction_reason'])
            for role in ROLES:self.assertEqual(policy['rules'][role][f['key']],role in expected)
    async def test_direct_policy_save_cannot_enable_any_unsupported_cell(self):
        from src.api.v1 import role_permissions as api
        db=MagicMock();db.execute=AsyncMock();db.commit=AsyncMock()
        for feature in set(FEATURES)-{'lesson_plans','slides','timetable'}:
            for role in ROLES:
                if role in set(FEATURES[feature][1])|self.cross.get(feature,set()):continue
                rules={r:{} for r in ROLES};rules[role]={feature:True}
                with self.subTest(role=role,feature=feature),patch.object(api,'config',AsyncMock(return_value={'version':1,'rules':{}})),self.assertRaises(HTTPException) as error:
                    await api.update_policy(api.PolicyInput(version=1,rules=rules),SimpleNamespace(id=uuid4()),db)
                self.assertEqual(error.exception.status_code,422)
        db.execute.assert_not_awaited();db.commit.assert_not_awaited()
    async def test_direct_scope_save_cannot_bypass_disabled_matrix_cells(self):
        from src.api.v1 import role_permissions as api
        db=MagicMock();db.execute=AsyncMock();db.commit=AsyncMock();db.scalar=AsyncMock()
        for role,feature,kind in [('STUDENT','documents','SYSTEM'),('PARENT','notices','CLASS'),('SUBJECT_TEACHER','users','SYSTEM'),('HOMEROOM_TEACHER','assignments','CLASS'),('HEAD_OF_DEPARTMENT','curriculum','SYSTEM')]:
            with self.subTest(role=role,feature=feature),self.assertRaises(HTTPException) as error:
                await api.save_scopes(uuid4(),role,feature,api.GrantInput(revision=0,scopes=[{'kind':kind}]),SimpleNamespace(id=uuid4()),db)
            self.assertEqual(error.exception.status_code,422)
        db.execute.assert_not_awaited();db.scalar.assert_not_awaited();db.commit.assert_not_awaited()
    async def test_unsupported_legacy_scopes_are_ignored_before_database_read(self):
        with patch.object(g,'grants_for',AsyncMock()) as read:
            for role,feature in [('STUDENT','documents'),('PARENT','notices'),('SUBJECT_TEACHER','users'),('STUDENT','assignments')]:
                self.assertEqual(await g.delegated_scopes(MagicMock(),SimpleNamespace(id=uuid4()),role,feature),[])
            read.assert_not_awaited()
    async def test_supported_document_grant_preserves_actual_teacher_identity(self):
        user=SimpleNamespace(id=uuid4(),role='TEACHER',is_verified=True)
        with patch('src.services.workspaces.roles_for',AsyncMock(return_value=[{'code':'SUBJECT_TEACHER'},{'code':'HOMEROOM_TEACHER'}])),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{'HOMEROOM_TEACHER':{'documents':True}}})),patch.object(g,'grants_for',AsyncMock(return_value=[{'feature':'documents','scopes':[{'kind':'SYSTEM'}]}])):
            actor=await g.authorize_feature(MagicMock(),user,'HOMEROOM_TEACHER','documents')
        self.assertEqual(actor.role,'TEACHER');self.assertEqual(actor.id,user.id);self.assertFalse(actor.native)
    async def test_unsupported_flag_and_system_scope_do_not_authorize_runtime(self):
        for role,feature in [('STUDENT','users'),('PARENT','scanner'),('HOMEROOM_TEACHER','assignments')]:
            user=SimpleNamespace(id=uuid4(),role='TEACHER',is_verified=True)
            with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{role:{feature:True}}})),patch.object(g,'delegated_scopes',AsyncMock(return_value=[{'kind':'SYSTEM'}])) as read,self.assertRaises(HTTPException) as error:
                await g.authorize_feature(MagicMock(),user,role,feature)
            self.assertEqual(error.exception.status_code,403);read.assert_not_awaited()




# Existing notice regressions, including an explicitly opt-in local DB check.
"""Notice-specific delegation regressions. No provider calls or real delivery."""
import unittest
from datetime import datetime, timezone, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4
from fastapi import HTTPException
from src.services import workspace_grants as grants
from src.api.v1 import workspaces as api

class NoticeDelegationTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.user=SimpleNamespace(id=uuid4(),role='TEACHER')
        self.room=uuid4();self.student=uuid4();self.db=MagicMock()
        self.db.scalar=AsyncMock();self.db.scalars=AsyncMock();self.db.execute=AsyncMock();self.db.commit=AsyncMock()
    async def classes(self,workspace,scopes=(),enabled=True):
        with patch('src.services.workspaces.validate_workspace',AsyncMock()),patch('src.services.feature_access.config',AsyncMock(return_value={'rules':{workspace:{'notices':enabled}}})),patch.object(grants,'delegated_scopes',AsyncMock(return_value=list(scopes))):
            return await grants.notice_classes(self.db,self.user,workspace)
    async def test_checkbox_without_scope_denied_in_every_non_native_workspace(self):
        for role in ['STUDENT','SUBJECT_TEACHER','HEAD_OF_DEPARTMENT','PARENT','ADMIN']:
            with self.subTest(role=role),self.assertRaises(HTTPException) as error:
                await self.classes(role)
            self.assertEqual(error.exception.status_code,403)
    async def test_all_workspaces_with_class_scope_are_restricted_to_that_class(self):
        for role in ['STUDENT','SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT','PARENT','ADMIN']:
            if role in ('STUDENT','PARENT','HEAD_OF_DEPARTMENT'):
                with self.subTest(role=role),self.assertRaises(HTTPException) as error:
                    await self.classes(role,[{'kind':'CLASS','classroom_id':str(self.room),'academic_year':'2026-2027'}])
                self.assertEqual(error.exception.status_code,403)
                continue
            query=await self.classes(role,[{'kind':'CLASS','classroom_id':str(self.room),'academic_year':'2026-2027'}])
            sql=str(query.compile(compile_kwargs={'literal_binds':True}))
            self.assertIn(self.room.hex,sql.replace('-',''))
            self.assertEqual(self.user.role,'TEACHER')
            if role!='HOMEROOM_TEACHER':self.assertNotIn('staff_assignments',sql)
    async def test_disabled_policy_denies_even_with_system_scope(self):
        for role in ['SUBJECT_TEACHER','HOMEROOM_TEACHER','ADMIN']:
            with self.assertRaises(HTTPException) as error:await self.classes(role,[{'kind':'SYSTEM'}],False)
            self.assertEqual(error.exception.status_code,403)
    async def test_native_homeroom_keeps_current_duty_filter(self):
        query=await self.classes('HOMEROOM_TEACHER')
        sql=str(query.compile(compile_kwargs={'literal_binds':True}))
        self.assertIn('staff_assignments',sql);self.assertIn('HOMEROOM_TEACHER',sql)
    async def test_explicit_system_scope_is_broad_only_after_grant(self):
        query=await self.classes('SUBJECT_TEACHER',[{'kind':'SYSTEM'}])
        self.assertNotIn('UNION',str(query));self.assertNotIn('WHERE',str(query))
    async def test_forged_workspace_is_rejected(self):
        with patch('src.services.workspaces.validate_workspace',AsyncMock(side_effect=HTTPException(403,'no workspace'))):
            with self.assertRaises(HTTPException):await grants.notice_classes(self.db,self.user,'ADMIN')
    async def test_outside_class_is_not_found(self):
        self.db.scalar.return_value=None
        with patch.object(grants,'notice_classes',AsyncMock(return_value=__import__('sqlalchemy').select(__import__('src.models.user',fromlist=['Classroom']).Classroom.id).where(False))):
            with self.assertRaises(HTTPException) as error:await grants.notice_room(self.db,self.user,'SUBJECT_TEACHER',uuid4())
        self.assertEqual(error.exception.status_code,404)
    async def test_expired_and_revoked_scopes_are_not_usable(self):
        expired={'kind':'CLASS','classroom_id':str(self.room),'academic_year':'2026-2027','expires_at':(datetime.now(timezone.utc)-timedelta(seconds=1)).isoformat()}
        self.assertEqual(grants.valid_scopes([expired],'notices'),[])
        for scopes in [[],grants.valid_scopes([expired],'notices')]:
            with self.assertRaises(HTTPException):await self.classes('SUBJECT_TEACHER',scopes)
    async def test_wrong_academic_year_invalidates_grant(self):
        result=MagicMock();result.all.return_value=[(self.room,'2027-2028')];self.db.execute.return_value=result
        with patch.object(grants,'grants_for',AsyncMock(return_value=[{'feature':'notices','scopes':[{'kind':'CLASS','classroom_id':str(self.room),'academic_year':'2026-2027'}]}])):
            self.assertEqual(await grants.delegated_scopes(self.db,self.user,'SUBJECT_TEACHER','notices'),[])
    async def test_preview_denied_before_resolving_contacts(self):
        payload=api.NoticeSelection(classroom_id=self.room,student_ids=[self.student])
        with patch.object(grants,'notice_room',AsyncMock(side_effect=HTTPException(404,'outside class'))),patch('src.services.family_mail.recipient_links',AsyncMock()) as contacts:
            with self.assertRaises(HTTPException):await api.preview_notice(payload,self.user,self.db,'SUBJECT_TEACHER')
            contacts.assert_not_awaited();self.db.commit.assert_not_awaited()
    async def test_send_checks_revocation_before_retry_or_delivery(self):
        payload=api.NoticeInput(classroom_id=self.room,student_ids=[self.student],title='TEST notice',body='TEST only',request_id=uuid4())
        with patch.object(grants,'notice_room',AsyncMock(side_effect=HTTPException(403,'revoked'))),patch('src.services.notification_events.classroom_notice',AsyncMock()) as deliver:
            with self.assertRaises(HTTPException):await api.notice(payload,self.user,self.db,'SUBJECT_TEACHER')
            deliver.assert_not_awaited();self.db.add.assert_not_called();self.db.commit.assert_not_awaited()
    async def test_student_from_another_class_cannot_be_selected(self):
        self.db.scalars.return_value=MagicMock(all=lambda:[self.student])
        payload=api.NoticeSelection(classroom_id=self.room,student_ids=[uuid4()])
        with patch.object(grants,'notice_room',AsyncMock(return_value=SimpleNamespace(id=self.room))):
            with self.assertRaises(HTTPException) as error:await api.selected_notice_students(self.db,self.user,payload,'SUBJECT_TEACHER')
        self.assertEqual(error.exception.status_code,422)
    async def test_preview_preserves_actor_and_selected_students(self):
        self.db.scalars.return_value=MagicMock(all=lambda:[self.student]);parent_id=uuid4()
        links=[(SimpleNamespace(id=uuid4(),parent_id=parent_id),SimpleNamespace(id=parent_id,email=None))]
        payload=api.NoticeSelection(classroom_id=self.room,student_ids=[self.student])
        with patch.object(grants,'notice_room',AsyncMock(return_value=SimpleNamespace(id=self.room))) as room,patch('src.services.family_mail.recipient_links',AsyncMock(return_value=links)),patch('src.services.family_mail.email_ready',return_value=False):
            result=await api.preview_notice(payload,self.user,self.db,'SUBJECT_TEACHER')
            room.assert_awaited_once_with(self.db,self.user,'SUBJECT_TEACHER',self.room)
        self.assertEqual(result['students'],1);self.assertEqual(result['parents'],1);self.db.commit.assert_not_awaited()



class NoticePostgresIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_local_scope_reads_preview_and_revocation_with_outer_rollback(self):
        import os
        if os.environ.get('RUN_LOCAL_NOTICE_DB_TESTS') != '1':
            self.skipTest('Explicit local PostgreSQL test opt-in required')
        import copy, json
        from fastapi import FastAPI
        from httpx import ASGITransport, AsyncClient
        from sqlalchemy import text, select
        from sqlalchemy.engine import make_url
        from sqlalchemy.ext.asyncio import AsyncSession
        from src.core.config import settings
        from src.core.database import engine, get_db
        from src.core.security import get_current_user
        from src.models.user import Classroom, User
        from src.models.user import ClassroomStudent
        from src.models.workflows import TeachingDocument
        from uuid import UUID, uuid5, NAMESPACE_URL
        url=make_url(settings.DATABASE_URL)
        self.assertEqual((settings.ENVIRONMENT,url.host,url.database),('development','postgres','adaptive_history_db'))
        cid=uuid5(NAMESPACE_URL,'local-ux-audit-20261116-class')
        async with engine.connect() as conn:
            outer=await conn.begin()
            db=AsyncSession(bind=conn,expire_on_commit=False,join_transaction_mode='create_savepoint')
            policy_before=(await conn.execute(text('SELECT rules FROM role_feature_policy WHERE id=1'))).scalar_one()
            old_grant=None;uid=None
            try:
                room=await db.get(Classroom,cid)
                doc=await db.get(TeachingDocument,UUID('e574d5e0-a586-4bf1-82ba-3c4be413d2ff'))
                if not room or not doc:self.skipTest('Existing isolated UX test fixtures unavailable')
                user=await db.get(User,doc.owner_id);uid=user.id
                member=await db.scalar(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==cid,ClassroomStudent.is_active.is_(True)))
                if not member:self.skipTest('No TEST student in isolated UX class')
                old_grant=(await conn.execute(text("SELECT scopes FROM workspace_feature_grants WHERE user_id=:u AND workspace='SUBJECT_TEACHER' AND feature='notices'"),{'u':uid})).scalar_one_or_none()
                rules=copy.deepcopy(policy_before);rules.setdefault('SUBJECT_TEACHER',{})['notices']=True
                await db.execute(text('UPDATE role_feature_policy SET rules=CAST(:r AS jsonb) WHERE id=1'),{'r':json.dumps(rules)})
                scopes=[{'kind':'CLASS','classroom_id':str(cid),'academic_year':room.school_year}]
                await db.execute(text("INSERT INTO workspace_feature_grants(user_id,workspace,feature,scopes,revision,updated_by) VALUES(:u,'SUBJECT_TEACHER','notices',CAST(:s AS jsonb),1,:u) ON CONFLICT(user_id,workspace,feature) DO UPDATE SET scopes=EXCLUDED.scopes"),{'u':uid,'s':json.dumps(scopes)})
                app=FastAPI();app.include_router(api.router,prefix='/api/v1')
                async def session_override():yield db
                async def actor_override():return user
                app.dependency_overrides[get_db]=session_override;app.dependency_overrides[get_current_user]=actor_override
                async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test.local',headers={'X-Active-Role':'SUBJECT_TEACHER'}) as client:
                    response=await client.get('/api/v1/homeroom/notices/recipients')
                    self.assertEqual(response.status_code,200,response.text)
                    self.assertEqual([r['id'] for r in response.json()],[str(cid)])
                    response=await client.get('/api/v1/homeroom/notices',params={'classroom_id':str(cid)})
                    self.assertEqual(response.status_code,200,response.text)
                    response=await client.post('/api/v1/homeroom/notices/preview',json={'classroom_id':str(cid),'student_ids':[str(member)]})
                    self.assertEqual(response.status_code,200,response.text);self.assertEqual(response.json()['students'],1)
                    other=await db.scalar(select(Classroom.id).where(Classroom.id!=cid))
                    self.assertIsNotNone(other)
                    response=await client.get('/api/v1/homeroom/notices',params={'classroom_id':str(other)})
                    self.assertEqual(response.status_code,404)
                    response=await client.post('/api/v1/homeroom/notices/preview',json={'classroom_id':str(other),'student_ids':[str(member)]})
                    self.assertEqual(response.status_code,404)
                    response=await client.get('/api/v1/homeroom/notices/recipients',headers={'X-Active-Role':'ADMIN'})
                    self.assertEqual(response.status_code,403)
                    await db.execute(text("UPDATE workspace_feature_grants SET scopes='[]'::jsonb WHERE user_id=:u AND workspace='SUBJECT_TEACHER' AND feature='notices'"),{'u':uid})
                    response=await client.get('/api/v1/homeroom/notices/recipients')
                    self.assertEqual(response.status_code,403)
                    response=await client.post('/api/v1/homeroom/notices/preview',json={'classroom_id':str(cid),'student_ids':[str(member)]})
                    self.assertEqual(response.status_code,403)
            finally:
                await db.close();await outer.rollback()
            after=(await conn.execute(text('SELECT rules FROM role_feature_policy WHERE id=1'))).scalar_one()
            self.assertEqual(after,policy_before)
            if uid:
                after_grant=(await conn.execute(text("SELECT scopes FROM workspace_feature_grants WHERE user_id=:u AND workspace='SUBJECT_TEACHER' AND feature='notices'"),{'u':uid})).scalar_one_or_none()
                self.assertEqual(after_grant,old_grant)
        await engine.dispose()




if __name__=='__main__':unittest.main()
