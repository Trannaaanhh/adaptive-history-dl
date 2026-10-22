"""Canonical JSON seed: validate, export or apply atomically without overwriting rows."""
import argparse
from collections import Counter
import json
import math
import os
from pathlib import Path
import sys
from uuid import UUID

ROOT = Path(__file__).resolve().parents[1]
SEED_DIR = ROOT / 'data/seed'
SPECS = [
 ('01_users_and_roles.json','users',['id','username','email','password_hash','full_name','role','avatar_url','is_active','is_verified','permissions']),
 ('02_historical_periods.json','historical_periods',['id','name','start_year','end_year','description','order_index','slug','public_id']),
 ('03_historical_topics.json','historical_topics',['id','period_id','code','title','summary','content_markdown','historical_date','importance_weight','pos_x','pos_y']),
 ('04_topic_relations.json','topic_relations',['id','source_topic_id','target_topic_id','relation_type','weight']),
 ('05_questions_and_options.json','questions',['id','topic_id','content','difficulty_level','irt_b','irt_a','irt_c','explanation','source_reference']),
 ('06_historical_artifacts.json','historical_artifacts',['id','name','era','location','description','audio_narrative_url','primary_image_url','linked_topic_id']),
 ('07_historical_personas.json','historical_personas',['id','name','title','avatar_url','system_prompt','voice_accent_code','is_active']),
]
def require(condition, message):
    if not condition:
        raise ValueError(message)

def load_data(directory=SEED_DIR):
    data={}
    for filename,table,_ in SPECS:
        data[table]=json.loads((directory/filename).read_text(encoding='utf-8-sig'))
    return data

def validate(data, release=False):
    ids={}
    for _,table,columns in SPECS:
        rows=data[table]
        require(isinstance(rows,list),f'{table}: expected array')
        ids[table]=set()
        for row in rows:
            UUID(row['id'])
            require(row['id'] not in ids[table],f'{table}: duplicate id {row["id"]}')
            ids[table].add(row['id'])
            require(all(c in row for c in columns),f'{table}: missing columns')
    for column in ('username','email'):
        values=[u[column] for u in data['users']]
        require(len(values)==len(set(values)),f'duplicate {column}')
    codes=[t['code'] for t in data['historical_topics']]
    require(len(codes)==len(set(codes)),'duplicate topic code')
    for t in data['historical_topics']:
        require(t['period_id'] in ids['historical_periods'],'unknown period')
    graph={t:[] for t in ids['historical_topics']}
    edges=set()
    for r in data['topic_relations']:
        a,b=r['source_topic_id'],r['target_topic_id']
        require(a in graph and b in graph,'unknown edge endpoint')
        require(a!=b and (a,b) not in edges,'duplicate edge or self loop')
        graph[a].append(b);edges.add((a,b))
    visited=set();active=set()
    def visit(node):
        require(node not in active,'DAG contains a cycle')
        if node in visited:return
        active.add(node)
        for nxt in graph[node]:visit(nxt)
        active.remove(node);visited.add(node)
    for node in graph:visit(node)
    option_ids=set();contents=set()
    for q in data['questions']:
        require(q['topic_id'] in graph,'unknown question topic')
        require(q['content'].strip() not in contents,'duplicate question')
        contents.add(q['content'].strip())
        require(q['difficulty_level'] in ('EASY','MEDIUM','HARD'),'invalid difficulty')
        require(all(isinstance(q[k],(int,float)) and not isinstance(q[k],bool) and math.isfinite(q[k]) for k in ('irt_a','irt_b','irt_c')),'non-finite IRT')
        require(0<q['irt_a']<=3 and -3<=q['irt_b']<=3 and 0<=q['irt_c']<1,'invalid IRT parameters')
        opts=q['options']
        require(len(opts)==4 and {o['option_key'] for o in opts}==set('ABCD'),'four distinct A-D options required')
        require(all(type(o['is_correct']) is bool for o in opts),'correctness must be boolean')
        require(sum(o['is_correct'] for o in opts)==1,'exactly one correct option required')
        require(len({o['content'].strip() for o in opts})==4,'duplicate option text')
        for o in opts:
            UUID(o['id'])
            require(o['id'] not in option_ids,'duplicate option UUID')
            option_ids.add(o['id'])
        if release:
            require(q['source_reference'].startswith('https://'),'release question requires source URL')
            require(bool(q['explanation'].strip()),'missing explanation')
            require(len(q['source_reference'])<=255,'source URL exceeds DB column')
    for artifact in data['historical_artifacts']:
        require(artifact['linked_topic_id'] is None or artifact['linked_topic_id'] in graph,'unknown artifact topic')
    for table,fields in [('historical_artifacts',['audio_narrative_url','primary_image_url']),('historical_personas',['avatar_url'])]:
        for row in data[table]:
            for field in fields:
                value=row[field]
                if release and value and value.startswith('/'):
                    shell_public = ROOT.parent/'frontend/apps/shell/public'/value.lstrip('/')
                    shell_assets = ROOT.parent/'frontend/apps/shell/src/assets'/value.lstrip('/')
                    require(shell_public.is_file() or shell_assets.is_file(), f'missing asset: {value}')
    counts={t:len(rows) for t,rows in data.items()}
    counts['question_options']=len(option_ids)
    if release:
        expected={'users':3,'historical_periods':2,'historical_topics':16,'topic_relations':15,'questions':120,'historical_artifacts':6,'historical_personas':5}
        require(all(counts[t]==n for t,n in expected.items()),f'release counts mismatch: {counts}')
        by_topic=Counter(q['topic_id'] for q in data['questions'])
        require(Counter(by_topic.values())==Counter({7:8,8:8}),'expected eight topics with 7 questions and eight with 8')
        for topic in graph:
            require({q['difficulty_level'] for q in data['questions'] if q['topic_id']==topic}=={'EASY','MEDIUM','HARD'},'each topic needs three levels')
    return counts

def rows_for(data):
    for _,table,columns in SPECS:
        for row in data[table]:
            yield table,columns,[row[c] for c in columns]
            if table=='questions':
                for i,o in enumerate(row['options'],1):
                    yield 'question_options',['id','question_id','option_key','content','is_correct','order_index'],[o['id'],row['id'],o['option_key'],o['content'],o['is_correct'],i]

def literal(value):
    if value is None:return 'NULL'
    if isinstance(value,bool):return 'TRUE' if value else 'FALSE'
    if isinstance(value,(int,float)):return str(value)
    if isinstance(value,(dict,list)):return "'" + json.dumps(value).replace("'","''") + "'"
    return "'" + str(value).replace("'","''") + "'"

def export_sql(data):
    statements=['-- Generated from data/seed/*.json. Do not edit.','BEGIN;']
    for table,columns,values in rows_for(data):
        insert=f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(map(literal,values))})"
        if table in ('historical_periods','historical_topics','topic_relations'):
            updates=', '.join(f'{column}=EXCLUDED.{column}' for column in columns if column!='id')
            statements.append(f"{insert} ON CONFLICT (id) DO UPDATE SET {updates};")
        else:
            statements.append(f"{insert} ON CONFLICT DO NOTHING;")
    return '\n'.join(statements+['COMMIT;',''])

def apply(data):
    import psycopg2
    explicit=os.getenv('SYNC_DATABASE_URL')
    if explicit:
        conn=psycopg2.connect(explicit.replace('postgresql+psycopg2://','postgresql://'))
    else:
        conn=psycopg2.connect(host=os.getenv('POSTGRES_HOST','localhost'),port=os.getenv('POSTGRES_PORT','5432'),dbname=os.getenv('POSTGRES_DB','adaptive_history_db'),user=os.getenv('POSTGRES_USER','adaptive_admin'),password=os.getenv('POSTGRES_PASSWORD','AdaptiveHistory@2026'))
    inserted=0
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_xact_lock(310026)")
                for table,columns,values in rows_for(data):
                    clean_values = [json.dumps(v) if isinstance(v, (dict, list)) else v for v in values]
                    # A conflicting natural key with another UUID must not silently redirect references.
                    natural={'users':'username','historical_topics':'code'}.get(table)
                    if natural:
                        cur.execute(f'SELECT id FROM {table} WHERE {natural}=%s',(clean_values[columns.index(natural)],))
                        found=cur.fetchone()
                        require(not found or str(found[0])==clean_values[0],f'{table}: existing natural key uses a different UUID; review mapping before seeding')
                    placeholders = ', '.join(['%s']*len(clean_values))
                    if table in ('historical_periods','historical_topics','topic_relations'):
                        updates = ', '.join(f'{column}=EXCLUDED.{column}' for column in columns if column != 'id')
                        sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO UPDATE SET {updates}"
                    else:
                        sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
                    cur.execute(sql, clean_values)
                    inserted+=cur.rowcount
        return inserted
    finally:conn.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--validate',action='store_true')
    modes.add_argument('--export-sql',type=Path,metavar='PATH')
    modes.add_argument('--apply',action='store_true')
    parser.add_argument('--release',action='store_true',help='Require the complete Week 3 dataset')
    parser.add_argument('--seed-dir',type=Path,default=SEED_DIR)
    args=parser.parse_args()
    try:
        data=load_data(args.seed_dir)
        counts=validate(data,args.release)
        print(json.dumps({'counts':counts,'total':sum(counts.values())},ensure_ascii=False))
        if args.export_sql:
            args.export_sql.write_text(export_sql(data),encoding='utf-8')
            print(f'Exported: {args.export_sql}')
        if args.apply:print(f'Inserted: {apply(data)}')
    except Exception as error:
        print(f'SEED FAILED: {error}',file=sys.stderr)
        return 1
    return 0
if __name__=='__main__':
    raise SystemExit(main())
