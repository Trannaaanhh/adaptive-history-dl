"""Prepare only the isolated CAT test database with repository history questions.

Does not run the application's seed/bootstrap or touch the normal database.
"""
import json
import os
from pathlib import Path

from sqlalchemy import create_engine, text

from src.core.config import settings
from src.core.security import get_password_hash


def main():
    if os.getenv('CAT_TEST_DATABASE') != '1' or '/cat_test' not in settings.SYNC_DATABASE_URL:
        raise RuntimeError('This script is allowed only in the isolated CAT test database')
    password = os.environ.get('CAT_BROWSER_PASSWORD', '')
    if len(password) < 12:
        raise RuntimeError('Set CAT_BROWSER_PASSWORD to an ephemeral test password of at least 12 characters')
    root = Path(__file__).resolve().parents[3] / 'data/seed'
    load = lambda name: json.loads((root / name).read_text(encoding='utf-8-sig'))
    engine = create_engine(settings.SYNC_DATABASE_URL)
    with engine.begin() as connection:
        for row in load('02_historical_periods.json'):
            connection.execute(text('''INSERT INTO historical_periods(id,name,start_year,end_year,slug,public_id)
                VALUES (:id,:name,:start_year,:end_year,:slug,:public_id) ON CONFLICT DO NOTHING'''),
                {**row, 'slug': row.get('slug') or row['id'], 'public_id': row.get('public_id') or row['id']})
        for row in load('03_historical_topics.json'):
            connection.execute(text('''INSERT INTO historical_topics(id,period_id,code,title,summary,public_id)
                VALUES (:id,:period_id,:code,:title,:summary,:public_id) ON CONFLICT DO NOTHING'''),
                {**row, 'public_id': row.get('public_id') or 'topic-'+row['code'].removeprefix('TOPIC_').lower().replace('_','-')})
        for row in load('05_questions_and_options.json'):
            connection.execute(text('''INSERT INTO questions(id,topic_id,content,difficulty_level,irt_a,irt_b,irt_c,explanation,source_reference)
                VALUES (:id,:topic_id,:content,:difficulty_level,:irt_a,:irt_b,:irt_c,:explanation,:source_reference)
                ON CONFLICT DO NOTHING'''), row)
            for index, option in enumerate(row['options']):
                connection.execute(text('''INSERT INTO question_options(id,question_id,option_key,content,is_correct,order_index)
                    VALUES (:id,:question_id,:option_key,:content,:is_correct,:order_index) ON CONFLICT DO NOTHING'''),
                    {**option, 'question_id': row['id'], 'order_index': index})
        connection.execute(text('''INSERT INTO users(username,email,password_hash,full_name,role,is_active,is_verified)
            VALUES ('cat_browser','cat_browser@example.com',:password,'CAT Browser Test','STUDENT',TRUE,TRUE)
            ON CONFLICT (username) DO UPDATE SET email=EXCLUDED.email, password_hash=EXCLUDED.password_hash'''),
            {'password': get_password_hash(password)})
        print('Isolated CAT browser fixture ready:', connection.scalar(text('SELECT count(*) FROM questions')), 'repository questions')
    engine.dispose()


if __name__ == '__main__':
    main()
