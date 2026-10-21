"""Exercise actual Alembic upgrades with historical duplicate interactions intact."""
import os
from pathlib import Path
import subprocess
import sys
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError

from src.core.config import settings


def test_additive_migration_preserves_legacy_rows():
    if os.getenv('CAT_TEST_DATABASE') != '1' or '/cat_test' not in settings.SYNC_DATABASE_URL:
        pytest.skip('Requires explicitly isolated CAT test database')
    name = 'cat_test_migration_' + uuid4().hex
    admin = create_engine(settings.SYNC_DATABASE_URL, isolation_level='AUTOCOMMIT')
    with admin.connect() as connection:
        connection.exec_driver_sql(f'CREATE DATABASE {name}')
    url = make_url(settings.SYNC_DATABASE_URL).set(database=name).render_as_string(hide_password=False)
    env = {**os.environ, 'SYNC_DATABASE_URL': url}
    directory = Path(__file__).resolve().parents[1]

    def upgrade(revision):
        process = subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', revision], cwd=directory,
                                 env=env, capture_output=True, text=True)
        assert process.returncode == 0, process.stdout + process.stderr

    upgrade('0003_topic_media_restrict')
    migrated = create_engine(url)
    user_id, period_id, topic_id, question_id, option_id, session_id = [str(uuid4()) for _ in range(6)]
    with migrated.begin() as connection:
        connection.execute(text("INSERT INTO users(id,username,email,password_hash,full_name,role) VALUES (:id,'legacy','legacy@cat.test','unused','Legacy','STUDENT')"), {'id': user_id})
        connection.execute(text("INSERT INTO historical_periods(id,name,start_year,end_year,slug,public_id) VALUES (:id,'Legacy',1945,1954,'legacy','legacy')"), {'id': period_id})
        connection.execute(text("INSERT INTO historical_topics(id,period_id,code,title,summary,public_id) VALUES (:id,:period,'LEGACY','Legacy','Legacy','legacy')"), {'id': topic_id, 'period': period_id})
        connection.execute(text("INSERT INTO questions(id,topic_id,content,difficulty_level) VALUES (:id,:topic,'Legacy question','MEDIUM')"), {'id': question_id, 'topic': topic_id})
        connection.execute(text("INSERT INTO question_options(id,question_id,option_key,content,is_correct) VALUES (:id,:question,'A','Legacy answer',TRUE)"), {'id': option_id, 'question': question_id})
        connection.execute(text("INSERT INTO cat_sessions(id,student_id,final_theta,total_questions_answered,status) VALUES (:id,:student,.8,2,'COMPLETED')"), {'id': session_id, 'student': user_id})
        # Duplicates are possible under the old API. The migration must not delete/deduplicate them.
        for _ in range(2):
            connection.execute(text("INSERT INTO user_interactions(session_id,student_id,question_id,selected_option_id,is_correct,step_number) VALUES (:session,:student,:question,:option,TRUE,1)"),
                {'session': session_id, 'student': user_id, 'question': question_id, 'option': option_id})
    upgrade('head')
    upgrade('head')
    with migrated.connect() as connection:
        legacy = connection.execute(text('SELECT final_theta,total_questions_answered,status,engine_version FROM cat_sessions WHERE id=:id'), {'id': session_id}).one()
        assert tuple(legacy) == (.8, 2, 'COMPLETED', None)
        assert connection.scalar(text('SELECT count(*) FROM user_interactions WHERE session_id=:id'), {'id': session_id}) == 2
        assert connection.scalar(text('SELECT count(*) FROM user_interactions WHERE engine_version IS NOT NULL')) == 0
        assert connection.scalar(text('SELECT irt_parameter_status FROM questions WHERE id=:id'), {'id': question_id}) == 'ASSUMED'
        indexes = set(connection.scalars(text("SELECT indexname FROM pg_indexes WHERE tablename IN ('cat_sessions','user_interactions')")))
        assert {'uq_cat_start_request','uq_cat_submission','uq_cat_v1_question','uq_cat_v1_step'} <= indexes
        assert connection.scalar(text('SELECT version_num FROM alembic_version')) == '0004_irt_cat'
    with pytest.raises(IntegrityError):
        with migrated.begin() as connection:
            # New algorithm rows must have an actual posterior and unique step/question.
            connection.execute(text("UPDATE user_interactions SET engine_version='IRT_CAT_V1', posterior_sd=.5, current_theta_estimate=.8"))
    with pytest.raises(IntegrityError):
        with migrated.begin() as connection:
            connection.execute(text("UPDATE cat_sessions SET engine_version='IRT_CAT_V1' WHERE id=:id"), {'id': session_id})
    migrated.dispose()
    # Keep this isolated database for inspection; no production connection is used.
    admin.dispose()
