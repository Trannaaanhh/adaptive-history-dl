"""Offline contract/transaction regression tests. No production database or AI calls."""
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'backend/services/core-service'))
os.environ['DATABASE_URL'] = 'postgresql+asyncpg://test:test@127.0.0.1:5432/test'
os.environ['SYNC_DATABASE_URL'] = 'postgresql+psycopg2://test:test@127.0.0.1:5432/test'
from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import HTTPException
from pydantic import TypeAdapter, ValidationError
# Offline unit tests use mocked sessions and never construct a network engine.
with patch('sqlalchemy.ext.asyncio.create_async_engine', return_value=MagicMock()):
    from src.api.v1 import cat, workspaces
from src.schemas.cat import StartCATRequest, SubmitAnswerRequest, StopReason


class ContractTests(unittest.TestCase):
    def test_single_migration_head(self):
        config = Config()
        config.set_main_option('script_location', str(ROOT / 'backend/services/core-service/alembic'))
        script = ScriptDirectory.from_config(config)
        self.assertEqual(script.get_heads(), ['0025_merge_interaction_workflows'])
        history = {r.revision for r in script.walk_revisions()}
        self.assertTrue({'0006_interaction_batches', '0024_class_code_length'} <= history)

    def test_scope_is_preserved_and_partial_scope_rejected(self):
        request = StartCATRequest(grade=12, textbook='KNTT', document_id=uuid4(), library_version='v1')
        self.assertEqual(request.model_dump()['textbook'], 'KNTT')
        self.assertIsNotNone(request.document_id)
        with self.assertRaises(ValidationError):
            StartCATRequest(grade=12)

    def test_historical_manual_finish_reasons_remain_readable(self):
        for reason in ('USER_FINISHED', 'MANUAL_FINISH'):
            self.assertEqual(TypeAdapter(StopReason).validate_python(reason), reason)

    def test_submit_aliases_share_one_handler(self):
        paths = {r.path: r.endpoint for r in cat.router.routes}
        self.assertIs(paths['/cat/submit'], paths['/cat/submit-answer'])


class TransactionTests(unittest.IsolatedAsyncioTestCase):
    def fixture(self):
        user = SimpleNamespace(id=uuid4(), role='STUDENT')
        topic, option, question, session_id = [uuid4() for _ in range(4)]
        session = SimpleNamespace(id=session_id, student_id=user.id, status='IN_PROGRESS',
            pending_question_id=question, pending_snapshot={
                'concept_id': str(topic), 'correct_option_id': str(option),
                'question': {'options': [{'id': str(option)}]}, 'irt_parameters': {'a': 1}},
            target_topic_id=topic, irt_model='3PL', grade=12, textbook='KNTT', document_id=None)
        db = MagicMock()
        db.execute = AsyncMock(return_value=MagicMock())
        db.execute.return_value.scalars.return_value.all.return_value = []
        db.scalar = AsyncMock(return_value=question)
        db.commit, db.rollback = AsyncMock(), AsyncMock()
        payload = SubmitAnswerRequest(session_id=session_id, question_id=question,
            selected_option_id=option, response_time_seconds=5, submission_id=uuid4())
        ai = SimpleNamespace(step=AsyncMock(return_value=SimpleNamespace(
            theta_estimate=.2, posterior_sd=.3, stop_reason='MAX_QUESTIONS', selected_question_id=None)))
        return user, session, db, payload, ai

    async def test_withdrawn_question_does_not_write_or_call_ai(self):
        user, session, db, payload, ai = self.fixture()
        db.scalar.return_value = None
        with patch.object(cat, 'owned_session', AsyncMock(return_value=session)):
            with self.assertRaises(HTTPException) as error:
                await cat.submit_cat_answer(payload, user=user, db=db, ai=ai)
        self.assertEqual(error.exception.status_code, 409)
        ai.step.assert_not_awaited()
        db.commit.assert_not_awaited()
        db.rollback.assert_awaited_once()

    async def test_frozen_concept_scope_outbox_then_commit_then_mastery(self):
        user, session, db, payload, ai = self.fixture()
        order = []
        async def encode(database, interaction):
            self.assertEqual(interaction.concept_id, session.target_topic_id)
            order.append('outbox')
        async def commit(): order.append('commit')
        db.commit.side_effect = commit
        response = SimpleNamespace(model_dump=lambda **kwargs: {})
        with patch.object(cat, 'owned_session', AsyncMock(return_value=session)), \
             patch.object(cat, 'candidates', AsyncMock(return_value={})) as candidates, \
             patch.object(cat, 'calculation_payload', return_value={}), \
             patch.object(cat, 'submit_response', return_value=response), \
             patch.object(cat, 'request_encoding', side_effect=encode), \
             patch('src.workers.celery_app.celery_app.send_task', side_effect=lambda *a, **k: order.append('mastery')):
            await cat.submit_cat_answer(payload, user=user, db=db, ai=ai)
        self.assertEqual(order, ['outbox', 'commit', 'mastery'])
        self.assertEqual(candidates.await_args.args[4:], (12, 'KNTT', None))
        db.add.assert_called_once()

    async def test_outbox_failure_rolls_back_answer(self):
        user, session, db, payload, ai = self.fixture()
        with patch.object(cat, 'owned_session', AsyncMock(return_value=session)), \
             patch.object(cat, 'candidates', AsyncMock(return_value={})), \
             patch.object(cat, 'calculation_payload', return_value={}), \
             patch.object(cat, 'submit_response', return_value=SimpleNamespace(model_dump=lambda **kw: {})), \
             patch.object(cat, 'request_encoding', AsyncMock(side_effect=RuntimeError('outbox unavailable'))):
            with self.assertRaises(RuntimeError):
                await cat.submit_cat_answer(payload, user=user, db=db, ai=ai)
        db.commit.assert_not_awaited()
        db.rollback.assert_awaited_once()

    async def test_contact_is_teacher_only_even_in_staff_workspace(self):
        teacher = SimpleNamespace(role='TEACHER')
        self.assertIs(await workspaces.contact_teacher(teacher), teacher)
        with self.assertRaises(HTTPException) as error:
            await workspaces.contact_teacher(SimpleNamespace(role='PARENT'))
        self.assertEqual(error.exception.status_code, 403)

    async def test_invalid_contact_rejected_before_database_write(self):
        db = MagicMock(execute=AsyncMock(), commit=AsyncMock())
        with self.assertRaises(HTTPException):
            await workspaces.update_teacher_contact(workspaces.TeacherContactInput(contact_phone='invalid'),
                user=SimpleNamespace(id=uuid4()), db=db)
        db.execute.assert_not_awaited()


if __name__ == '__main__':
    unittest.main()
