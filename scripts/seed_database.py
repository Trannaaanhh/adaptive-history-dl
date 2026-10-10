import os
import sys
import json
from uuid import UUID

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

SEED_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'seed')

def escape_sql(val):
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, (int, float)):
        return str(val)
    # String
    escaped = str(val).replace("'", "''")
    return f"'{escaped}'"

def generate_sql_file():
    sql_lines = []
    sql_lines.append("-- ====================================================================")
    sql_lines.append("-- ADAPTIVE HISTORY DL - MASTER SEED DATA SQL")
    sql_lines.append("-- Tạo tự động từ dữ liệu chuẩn hóa Tuần 3")
    sql_lines.append("-- ====================================================================\n")

    # 1. Users
    users_path = os.path.join(SEED_DIR, "01_users_and_roles.json")
    if os.path.exists(users_path):
        with open(users_path, "r", encoding="utf-8") as f:
            users = json.load(f)
        sql_lines.append("-- 1. Insert Users")
        for u in users:
            sql_lines.append(
                f"INSERT INTO users (id, username, email, password_hash, full_name, role, avatar_url, is_active) "
                f"VALUES ({escape_sql(u['id'])}, {escape_sql(u['username'])}, {escape_sql(u['email'])}, "
                f"{escape_sql(u['password_hash'])}, {escape_sql(u['full_name'])}, {escape_sql(u['role'])}, "
                f"{escape_sql(u['avatar_url'])}, {escape_sql(u['is_active'])}) "
                f"ON CONFLICT (username) DO NOTHING;"
            )
        sql_lines.append("")

    # 2. Periods
    periods_path = os.path.join(SEED_DIR, "02_historical_periods.json")
    if os.path.exists(periods_path):
        with open(periods_path, "r", encoding="utf-8") as f:
            periods = json.load(f)
        sql_lines.append("-- 2. Insert Historical Periods")
        for p in periods:
            sql_lines.append(
                f"INSERT INTO historical_periods (id, name, start_year, end_year, description, order_index) "
                f"VALUES ({escape_sql(p['id'])}, {escape_sql(p['name'])}, {escape_sql(p['start_year'])}, "
                f"{escape_sql(p['end_year'])}, {escape_sql(p['description'])}, {escape_sql(p['order_index'])}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
        sql_lines.append("")

    # 3. Topics
    topics_path = os.path.join(SEED_DIR, "03_historical_topics.json")
    if os.path.exists(topics_path):
        with open(topics_path, "r", encoding="utf-8") as f:
            topics = json.load(f)
        sql_lines.append("-- 3. Insert Historical Topics")
        for t in topics:
            sql_lines.append(
                f"INSERT INTO historical_topics (id, period_id, code, title, summary, historical_date, importance_weight, pos_x, pos_y) "
                f"VALUES ({escape_sql(t['id'])}, {escape_sql(t['period_id'])}, {escape_sql(t['code'])}, "
                f"{escape_sql(t['title'])}, {escape_sql(t['summary'])}, {escape_sql(t['historical_date'])}, "
                f"{escape_sql(t['importance_weight'])}, {escape_sql(t['pos_x'])}, {escape_sql(t['pos_y'])}) "
                f"ON CONFLICT (code) DO NOTHING;"
            )
        sql_lines.append("")

    # 4. Relations
    rels_path = os.path.join(SEED_DIR, "04_topic_relations.json")
    if os.path.exists(rels_path):
        with open(rels_path, "r", encoding="utf-8") as f:
            rels = json.load(f)
        sql_lines.append("-- 4. Insert Topic Relations (DAG)")
        for r in rels:
            sql_lines.append(
                f"INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, weight) "
                f"VALUES ({escape_sql(r['id'])}, {escape_sql(r['source_topic_id'])}, "
                f"{escape_sql(r['target_topic_id'])}, {escape_sql(r['relation_type'])}, {escape_sql(r['weight'])}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
        sql_lines.append("")

    # 5. Questions & Options
    questions_path = os.path.join(SEED_DIR, "05_questions_and_options.json")
    if os.path.exists(questions_path):
        with open(questions_path, "r", encoding="utf-8") as f:
            questions = json.load(f)
        sql_lines.append("-- 5. Insert Questions & Options")
        for q in questions:
            sql_lines.append(
                f"INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) "
                f"VALUES ({escape_sql(q['id'])}, {escape_sql(q['topic_id'])}, {escape_sql(q['content'])}, "
                f"{escape_sql(q['difficulty_level'])}, {escape_sql(q['irt_b'])}, {escape_sql(q['irt_a'])}, "
                f"{escape_sql(q['irt_c'])}, {escape_sql(q['explanation'])}, {escape_sql(q['source_reference'])}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
            for idx, opt in enumerate(q.get("options", [])):
                sql_lines.append(
                    f"INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) "
                    f"VALUES ({escape_sql(opt['id'])}, {escape_sql(q['id'])}, {escape_sql(opt['option_key'])}, "
                    f"{escape_sql(opt['content'])}, {escape_sql(opt['is_correct'])}, {idx + 1}) "
                    f"ON CONFLICT (id) DO NOTHING;"
                )
        sql_lines.append("")

    # 6. Artifacts
    artifacts_path = os.path.join(SEED_DIR, "06_historical_artifacts.json")
    if os.path.exists(artifacts_path):
        with open(artifacts_path, "r", encoding="utf-8") as f:
            artifacts = json.load(f)
        sql_lines.append("-- 6. Insert Historical Artifacts")
        for a in artifacts:
            sql_lines.append(
                f"INSERT INTO historical_artifacts (id, name, era, location, description, audio_narrative_url, primary_image_url, linked_topic_id) "
                f"VALUES ({escape_sql(a['id'])}, {escape_sql(a['name'])}, {escape_sql(a['era'])}, "
                f"{escape_sql(a['location'])}, {escape_sql(a['description'])}, {escape_sql(a['audio_narrative_url'])}, "
                f"{escape_sql(a['primary_image_url'])}, {escape_sql(a['linked_topic_id'])}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
        sql_lines.append("")

    # 7. Personas
    personas_path = os.path.join(SEED_DIR, "07_historical_personas.json")
    if os.path.exists(personas_path):
        with open(personas_path, "r", encoding="utf-8") as f:
            personas = json.load(f)
        sql_lines.append("-- 7. Insert Historical Personas")
        for p in personas:
            sql_lines.append(
                f"INSERT INTO historical_personas (id, name, title, avatar_url, system_prompt, voice_accent_code, is_active) "
                f"VALUES ({escape_sql(p['id'])}, {escape_sql(p['name'])}, {escape_sql(p['title'])}, "
                f"{escape_sql(p['avatar_url'])}, {escape_sql(p['system_prompt'])}, {escape_sql(p['voice_accent_code'])}, "
                f"{escape_sql(p['is_active'])}) "
                f"ON CONFLICT (id) DO NOTHING;"
            )
        sql_lines.append("")

    out_sql = os.path.join(SEED_DIR, "seed_data.sql")
    with open(out_sql, "w", encoding="utf-8") as f:
        f.write("\n".join(sql_lines))

    print(f"SUCCESS: Đã xuất file SQL Master Seed Data tại:\n  {out_sql}")
    print(f"Tổng số dòng lệnh SQL: {len(sql_lines)}")

if __name__ == "__main__":
    generate_sql_file()
