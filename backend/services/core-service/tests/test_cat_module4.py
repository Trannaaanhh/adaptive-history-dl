"""Real PostgreSQL + real HTTP AI integration, confined to a dedicated test DB.

Fault injection is used only for timeout/retry tests; no fake scoring engine.
Run with docker-compose.cat-test.yml (CAT_TEST_DATABASE=1).
"""
import asyncio
import importlib.util
import math
import os
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from src.core.config import settings
from src.core.database import Base, get_db
from src.core.security import create_access_token
from src.main import app
from src.models.entities import User, HistoricalPeriod, HistoricalTopic, Question, QuestionOption, CATSession, UserInteraction
from src.services.cat_ai import CATAIClient, get_cat_ai

pytestmark = pytest.mark.asyncio
ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('cat_math_reference', ROOT / 'ai-engine/src/irt/cat_engine.py')
math_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(math_module)
IRT = math_module.IRTEngine3PL


@pytest_asyncio.fixture
async def cat_api():
    if os.getenv('CAT_TEST_DATABASE') != '1' or '/cat_test' not in settings.DATABASE_URL:
        pytest.skip('Requires explicitly isolated CAT test database')
    schema = 'cat_test_' + uuid4().hex
    admin_engine = create_async_engine(settings.DATABASE_URL)
    async with admin_engine.begin() as connection:
        await connection.execute(text(f'CREATE SCHEMA {schema}'))
    engine = create_async_engine(settings.DATABASE_URL, execution_options={'schema_translate_map': {None: schema}})
    tables = [User.__table__, HistoricalPeriod.__table__, HistoricalTopic.__table__, Question.__table__, QuestionOption.__table__, CATSession.__table__, UserInteraction.__table__]
    async with engine.begin() as connection:
        await connection.run_sync(lambda conn: Base.metadata.create_all(conn, tables=tables))
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    users, topics, bank = {}, [], {}
    async with sessions() as db:
        for name, role in [('student', 'STUDENT'), ('other', 'STUDENT'), ('teacher', 'TEACHER'), ('admin', 'ADMIN')]:
            user = User(username=name, email=f'{name}@cat.test', full_name=name, password_hash='unused', role=role, is_active=True)
            db.add(user)
            await db.flush()
            users[name] = user.id
        period = HistoricalPeriod(name='CAT test period', start_year=1945, end_year=1954)
        db.add(period)
        await db.flush()
        for topic_index in range(2):
            topic = HistoricalTopic(period_id=period.id, code=f'TOPIC_CAT_TEST_{topic_index}', title=f'CAT test {topic_index}', summary='Test-only item bank')
            db.add(topic)
            await db.flush()
            topics.append(topic.id)
            for index in range(25 if topic_index == 0 else 2):
                question = Question(topic_id=topic.id, content=f'Test item {topic_index}-{index}',
                    difficulty_level='MEDIUM', irt_a=.8 + index % 4 * .3, irt_b=-2.4+index*.2, irt_c=.25,
                    explanation=f'Explanation {index}')
                db.add(question)
                await db.flush()
                options = []
                for option_index in range(4):
                    option = QuestionOption(question_id=question.id, option_key='ABCD'[option_index],
                        content=f'Option {option_index}', is_correct=option_index == 0, order_index=option_index)
                    db.add(option)
                    await db.flush()
                    options.append(option.id)
                bank[str(question.id)] = {'a': question.irt_a, 'b': question.irt_b, 'c': question.irt_c,
                    'topic': topic.id, 'options': options}
        await db.commit()

    async def override_db():
        async with sessions() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    headers = {name: {'Authorization': f'Bearer {create_access_token(user_id)}'} for name, user_id in users.items()}
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://core.test') as client:
            yield client, headers, sessions, users, topics, bank
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()
        # Only this fixture's schema in an explicitly dedicated test database.
        async with admin_engine.begin() as connection:
            await connection.execute(text(f'DROP SCHEMA {schema} CASCADE'))
        await admin_engine.dispose()


async def start(fixture, **config):
    client, headers, _, _, topics, _ = fixture
    response = await client.post('/api/v1/cat/start', headers=headers['student'], json={'topic_id': str(topics[0]), **config})
    assert response.status_code == 200, response.text
    return response.json()


def answer(state, correct=True, submission_id=None):
    question = state['question']
    return {'session_id': state['session_id'], 'question_id': question['id'],
        'selected_option_id': question['options'][0 if correct else 1]['id'],
        'response_time_seconds': 12, 'submission_id': submission_id or str(uuid4())}


async def submit(fixture, payload):
    client, headers, *_ = fixture
    return await client.post('/api/v1/cat/submit', headers=headers['student'], json=payload)


async def test_real_flow_fisher_eap_resume_and_completed_result(cat_api):
    client, headers, sessions, _, topics, bank = cat_api
    current = await start(cat_api, max_questions=7, precision_threshold=.01)
    history, seen = [], set()
    previous_theta = 0.0
    for index in range(7):
        question_id = current['question']['id']
        assert question_id not in seen
        available = {key: params for key, params in bank.items() if params['topic'] == topics[0] and key not in seen}
        assert current['current_theta'] is None and current['posterior_sd'] is None
        actual_info = IRT.fisher_information(previous_theta, **{key: available[question_id][key] for key in ('a','b','c')})
        assert actual_info == pytest.approx(max(IRT.fisher_information(previous_theta, p['a'], p['b'], p['c']) for p in available.values()))
        assert all('is_correct' not in option for option in current['question']['options'])
        if index == 0:
            premature = await client.get(f"/api/v1/cat/sessions/{current['session_id']}/result", headers=headers['student'])
            assert premature.status_code == 409
        correct = index % 3 != 1
        params = {key: bank[question_id][key] for key in ('a','b','c')}
        history.append((params, correct))
        response = await submit(cat_api, answer(current, correct))
        assert response.status_code == 200, response.text
        body = response.json()
        assert body['is_correct'] is None and body['explanation'] is None
        expected_theta, expected_sd = IRT.update_ability_eap(history)
        if body['is_finished']:
            assert body['new_theta_estimate'] == pytest.approx(expected_theta)
            assert body['posterior_sd'] == pytest.approx(expected_sd)
        else:
            assert body['new_theta_estimate'] is None and body['posterior_sd'] is None
            assert body['session']['standard_error'] is None
        async with sessions() as db:
            recorded = (await db.execute(select(UserInteraction).where(UserInteraction.question_id == question_id))).scalar_one()
            assert recorded.current_theta_estimate == pytest.approx(expected_theta)
            assert recorded.posterior_sd == pytest.approx(expected_sd)
        previous_theta = expected_theta
        seen.add(question_id)
        current = body['session']
        restored = await client.get(f"/api/v1/cat/sessions/{current['session_id']}", headers=headers['student'])
        assert restored.json() == current
    assert current['is_completed'] and current['stop_reason'] == 'MAX_QUESTIONS'
    assert not current['precision_reached']
    result = await client.get(f"/api/v1/cat/sessions/{current['session_id']}/result", headers=headers['student'])
    assert result.status_code == 200
    data = result.json()
    assert len(data['items']) == 7 and data['correct_count'] == 5 and data['total_response_time_seconds'] == 84
    assert all(item['irt_parameters']['status'] == 'ASSUMED' for item in data['items'])
    async with sessions() as db:
        rows = (await db.execute(select(UserInteraction))).scalars().all()
        assert len(rows) == 7 and all(row.posterior_sd > 0 for row in rows)
        assert all(row.question_snapshot and row.response_snapshot for row in rows)
    latest = await client.get('/api/v1/cat/sessions/latest', headers=headers['student'])
    assert latest.json()['session_id'] == current['session_id']


async def test_start_idempotency_and_configuration(cat_api):
    request_id = str(uuid4())
    first, second = await asyncio.gather(start(cat_api, request_id=request_id), start(cat_api, request_id=request_id))
    assert first == second
    client, headers, sessions, _, topics, _ = cat_api
    conflict = await client.post('/api/v1/cat/start', headers=headers['student'], json={'topic_id': str(topics[0]), 'request_id': request_id, 'max_questions': 8})
    assert conflict.status_code == 409
    async with sessions() as db:
        assert (await db.scalar(select(func.count()).select_from(CATSession))) == 1
    active = await client.get('/api/v1/cat/sessions/active', params={'topic_id': str(topics[0])}, headers=headers['student'])
    assert active.json() == first


async def test_duplicate_concurrent_submissions_and_final_retry(cat_api):
    current = await start(cat_api, min_questions=1, max_questions=1, precision_threshold=.01)
    payload = answer(current)
    replies = await asyncio.gather(*[submit(cat_api, payload) for _ in range(6)])
    assert all(reply.status_code == 200 for reply in replies)
    assert all(reply.json() == replies[0].json() for reply in replies)
    _, _, sessions, *_ = cat_api
    async with sessions() as db:
        assert await db.scalar(select(func.count()).select_from(UserInteraction)) == 1
    conflict = await submit(cat_api, {**payload, 'selected_option_id': current['question']['options'][1]['id']})
    assert conflict.status_code == 409


async def test_legacy_response_replay_redacts_interim_scores(cat_api):
    import copy
    current = await start(cat_api)
    payload = answer(current)
    assert (await submit(cat_api, payload)).status_code == 200
    _, _, sessions, *_ = cat_api
    async with sessions() as db:
        row = (await db.execute(select(UserInteraction))).scalar_one()
        old = copy.deepcopy(row.response_snapshot)
        old['new_theta_estimate'] = old['session']['current_theta'] = row.current_theta_estimate
        old['posterior_sd'] = old['session']['posterior_sd'] = row.posterior_sd
        old['session']['standard_error'] = row.posterior_sd
        row.response_snapshot = old
        await db.commit()
    replay = await submit(cat_api, payload)
    assert replay.status_code == 200
    assert replay.json()['new_theta_estimate'] is None
    assert replay.json()['session']['current_theta'] is None
    assert replay.json()['session']['posterior_sd'] is None


async def test_wrong_question_option_and_idempotency_key(cat_api):
    current = await start(cat_api)
    payload = answer(current)
    assert (await submit(cat_api, {**payload, 'question_id': str(uuid4())})).status_code == 409
    assert (await submit(cat_api, {**payload, 'selected_option_id': str(uuid4())})).status_code == 422
    response = await submit(cat_api, payload)
    next_payload = answer(response.json()['session'])
    next_payload['submission_id'] = payload['submission_id']
    assert (await submit(cat_api, next_payload)).status_code == 409


async def test_auth_ownership_and_answer_bank_protection(cat_api):
    current = await start(cat_api)
    client, headers, _, users, topics, _ = cat_api
    session_path = f"/api/v1/cat/sessions/{current['session_id']}"
    assert (await client.get(session_path)).status_code == 401
    for role in ['other', 'teacher', 'admin']:
        assert (await client.get(session_path, headers=headers[role])).status_code == 403
        assert (await client.post('/api/v1/cat/submit', headers=headers[role], json=answer(current))).status_code == 403
    assert (await client.get('/api/v1/questions')).status_code == 401
    assert (await client.get('/api/v1/questions', headers=headers['student'])).status_code == 403
    assert (await client.get('/api/v1/questions', headers=headers['teacher'])).status_code == 200
    assert (await client.post(f"/api/v1/cat/start?student_id={users['other']}", headers=headers['student'], json={})).status_code == 403
    assert (await client.post('/api/v1/cat/start', headers=headers['teacher'], json={})).status_code == 403
    assert (await client.delete(f"/api/v1/questions/{current['question']['id']}", headers=headers['teacher'])).status_code == 409


async def test_precision_minimum_and_2pl(cat_api):
    current = await start(cat_api, irt_model='2PL', precision_threshold=1.0)
    for index in range(5):
        reply = await submit(cat_api, answer(current, index % 2 == 0))
        assert reply.status_code == 200
        current = reply.json()['session']
        assert current['is_completed'] == (index == 4)
    assert current['stop_reason'] == 'PRECISION_REACHED' and current['precision_reached']
    client, headers, *_ = cat_api
    result = (await client.get(f"/api/v1/cat/sessions/{current['session_id']}/result", headers=headers['student'])).json()
    assert all(item['irt_parameters']['c'] == 0 for item in result['items'])


async def test_small_bank_invalid_items_and_bank_exhaustion(cat_api):
    client, headers, sessions, _, topics, bank = cat_api
    response = await client.post('/api/v1/cat/start', headers=headers['student'], json={'topic_id': str(topics[1])})
    assert response.status_code == 422
    current = await start(cat_api, max_questions=30, precision_threshold=.01)
    async with sessions() as db:
        # Simulate teachers withdrawing all unserved items during an assessment.
        questions = (await db.execute(select(Question).where(Question.id != current['question']['id']))).scalars().all()
        for question in questions:
            question.is_active = False
        await db.commit()
    response = await submit(cat_api, answer(current))
    assert response.status_code == 200, response.text
    assert response.json()['stop_reason'] == 'BANK_EXHAUSTED'
    assert not response.json()['precision_reached']
    assert response.json()['session']['status'] == 'COMPLETED'


async def test_frozen_parameters_and_grading(cat_api):
    current = await start(cat_api, max_questions=5, precision_threshold=.01)
    _, _, sessions, _, _, bank = cat_api
    question_id = current['question']['id']
    params = bank[question_id]
    async with sessions() as db:
        question = await db.get(Question, current['question']['id'])
        question.irt_b = 5
        options = (await db.execute(select(QuestionOption).where(QuestionOption.question_id == question.id))).scalars().all()
        for option in options:
            option.is_correct = str(option.id) == current['question']['options'][1]['id']
        await db.commit()
    response = await submit(cat_api, answer(current, True))
    expected = IRT.update_ability_eap([({k: params[k] for k in ('a','b','c')}, True)])
    assert response.status_code == 200, response.text
    assert response.json()['new_theta_estimate'] is None
    async with sessions() as db:
        recorded = (await db.execute(select(UserInteraction))).scalar_one()
        assert recorded.current_theta_estimate == pytest.approx(expected[0])


async def test_timeout_rolls_back_and_real_retry_succeeds(cat_api):
    current = await start(cat_api)
    calls = []
    def timeout(request):
        calls.append(request)
        raise httpx.ReadTimeout('injected timeout', request=request)
    app.dependency_overrides[get_cat_ai] = lambda: CATAIClient(transport=httpx.MockTransport(timeout))
    payload = answer(current)
    response = await submit(cat_api, payload)
    assert response.status_code == 503
    assert len(calls) == settings.CAT_AI_RETRIES + 1
    client, headers, sessions, *_ = cat_api
    restored = await client.get(f"/api/v1/cat/sessions/{current['session_id']}", headers=headers['student'])
    assert restored.json() == current
    async with sessions() as db:
        assert await db.scalar(select(func.count()).select_from(UserInteraction)) == 0
    app.dependency_overrides.pop(get_cat_ai)
    assert (await submit(cat_api, payload)).status_code == 200


async def test_start_timeout_does_not_create_orphan_session(cat_api):
    def timeout(request):
        raise httpx.ConnectTimeout('injected startup timeout', request=request)
    app.dependency_overrides[get_cat_ai] = lambda: CATAIClient(transport=httpx.MockTransport(timeout))
    client, headers, sessions, *_ = cat_api
    response = await client.post('/api/v1/cat/start', headers=headers['student'], json={})
    assert response.status_code == 503
    async with sessions() as db:
        assert await db.scalar(select(func.count()).select_from(CATSession)) == 0
    app.dependency_overrides.pop(get_cat_ai)
    assert (await client.post('/api/v1/cat/start', headers=headers['student'], json={})).status_code == 200


async def test_transient_http_failure_retries_real_engine(cat_api):
    current = await start(cat_api)
    count = 0
    async def transient(request):
        nonlocal count
        count += 1
        if count == 1:
            return httpx.Response(503, request=request)
        async with httpx.AsyncClient() as client:
            return await client.send(request)
    app.dependency_overrides[get_cat_ai] = lambda: CATAIClient(transport=httpx.MockTransport(transient))
    response = await submit(cat_api, answer(current))
    assert response.status_code == 200, response.text
    assert count == 2


async def test_invalid_ai_response_does_not_mutate_session(cat_api):
    current = await start(cat_api)
    app.dependency_overrides[get_cat_ai] = lambda: CATAIClient(transport=httpx.MockTransport(
        lambda request: httpx.Response(200, json={'theta_estimate': 0, 'posterior_sd': -1}, request=request)))
    assert (await submit(cat_api, answer(current))).status_code == 502
    client, headers, *_ = cat_api
    restored = await client.get(f"/api/v1/cat/sessions/{current['session_id']}", headers=headers['student'])
    assert restored.json() == current


async def test_validation_and_legacy_session(cat_api):
    client, headers, sessions, users, *_ = cat_api
    for config in [{'min_questions': 21}, {'precision_threshold': 0}, {'irt_model': '1PL'}, {'max_questions': 2.5}]:
        assert (await client.post('/api/v1/cat/start', headers=headers['student'], json=config)).status_code == 422
    async with sessions() as db:
        session = CATSession(student_id=users['student'], status='IN_PROGRESS')
        db.add(session)
        await db.flush()
        session.engine_version = None
        await db.commit()
        legacy_id = session.id
    assert (await client.get(f'/api/v1/cat/sessions/{legacy_id}', headers=headers['student'])).status_code == 409


@pytest.mark.parametrize('correct', [True, False])
async def test_all_correct_or_wrong_full_session(cat_api, correct):
    current = await start(cat_api, precision_threshold=.01)
    for _ in range(20):
        reply = await submit(cat_api, answer(current, correct))
        assert reply.status_code == 200, reply.text
        current = reply.json()['session']
        if current['is_completed']:
            assert math.isfinite(current['current_theta']) and current['posterior_sd'] > 0
        else:
            assert current['current_theta'] is None and current['posterior_sd'] is None
    assert current['stop_reason'] == 'MAX_QUESTIONS'
    assert current['current_theta'] > 0 if correct else current['current_theta'] < 0


async def test_concurrent_different_answers_only_one_commits(cat_api):
    current = await start(cat_api)
    replies = await asyncio.gather(submit(cat_api, answer(current, True)), submit(cat_api, answer(current, False)))
    assert sorted(response.status_code for response in replies) == [200, 409]
    _, _, sessions, *_ = cat_api
    async with sessions() as db:
        assert await db.scalar(select(func.count()).select_from(UserInteraction)) == 1


async def test_invalid_bank_items_excluded_and_calibration_validation(cat_api):
    client, headers, sessions, _, topics, _ = cat_api
    async with sessions() as db:
        questions = (await db.execute(select(Question).where(Question.topic_id == topics[0]))).scalars().all()
        invalid = set()
        for index, question in enumerate(questions[:3]):
            invalid.add(str(question.id))
            if index == 0:
                question.irt_a = -1
            elif index == 1:
                question.is_active = False
            else:
                options = (await db.execute(select(QuestionOption).where(QuestionOption.question_id == question.id))).scalars().all()
                for option in options:
                    option.is_correct = False
        await db.commit()
    current = await start(cat_api)
    assert current['question']['id'] not in invalid
    bad = {'topic_id': str(topics[0]), 'content': 'Invalid parameters', 'irt_a': -1,
           'options': [{'option_key': 'A','content': 'A','is_correct': True}, {'option_key': 'B','content': 'B'}]}
    assert (await client.post('/api/v1/questions', headers=headers['teacher'], json=bad)).status_code == 422
    bad['irt_a'] = 1
    bad['irt_parameter_status'] = 'CALIBRATED'
    assert (await client.post('/api/v1/questions', headers=headers['teacher'], json=bad)).status_code == 422


async def test_locked_user_and_not_found(cat_api):
    client, headers, sessions, users, *_ = cat_api
    assert (await client.get(f'/api/v1/cat/sessions/{uuid4()}', headers=headers['student'])).status_code == 404
    assert (await client.post('/api/v1/cat/start', headers=headers['student'], json={'topic_id': str(uuid4())})).status_code == 404
    async with sessions() as db:
        user = await db.get(User, users['student'])
        user.status = 'LOCKED'
        await db.commit()
    assert (await client.post('/api/v1/cat/start', headers=headers['student'], json={})).status_code == 403
