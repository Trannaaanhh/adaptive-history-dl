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
 ('01_users_and_roles.json','users',['id','username','email','password_hash','full_name','role','avatar_url','is_active']),
 ('02_historical_periods.json','historical_periods',['id','name','slug','start_year','end_year','description','order_index']),
 ('03_historical_topics.json','historical_topics',['id','period_id','code','title','summary','content_markdown','event_date','location','coordinate_x','coordinate_y']),
 ('04_topic_relations.json','topic_relations',['id','source_topic_id','target_topic_id','relation_type','min_mastery_required','description']),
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
    periods=data['historical_periods']
    slugs=[p.get('slug') for p in periods]
    require(all(isinstance(x,str) and x.strip() for x in slugs),'period slug is required')
    require(len(slugs)==len(set(slugs)),'duplicate period slug')
    for period in periods:
        require(len(period['name'])<=150 and len(period['slug'])<=150,'period name/slug exceeds 150 characters')
        require(period['start_year']<=period['end_year'],'period start_year exceeds end_year')
    topics=data['historical_topics']
    codes=[t['code'] for t in topics]
    require(len(codes)==len(set(codes)),'duplicate topic code')
    coordinates=[]
    for topic in topics:
        require(len(topic['code'])<=50 and len(topic['title'])<=200,'topic code/title exceeds database length')
        require(len(topic.get('event_date') or '')<=50 and len(topic.get('location') or '')<=150,'topic event_date/location exceeds database length')
        require(isinstance(topic.get('summary'),str) and bool(topic['summary'].strip()),'topic summary is required')
        require(isinstance(topic.get('content_markdown'),str) and bool(topic['content_markdown'].strip()),'topic content_markdown is required')
        x,y=topic['coordinate_x'],topic['coordinate_y']
        require(all(isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) for v in (x,y)),'topic coordinates must be finite numbers')
        require(x != 0 or y != 0,'topic coordinates cannot both be zero')
        coordinates.append((x,y))
    require(len(coordinates)==len(set(coordinates)),'duplicate topic coordinates')
    for t in data['historical_topics']:
        require(t['period_id'] in ids['historical_periods'],'unknown period')
    graph={t:[] for t in ids['historical_topics']}
    undirected={t:set() for t in ids['historical_topics']}
    edges=set()
    valid_types={'PREREQUISITE','CAUSAL','CHRONOLOGICAL'}
    edge_type_counts=Counter()
    for r in data['topic_relations']:
        a,b=r['source_topic_id'],r['target_topic_id']
        require(a in graph and b in graph,'unknown edge endpoint')
        require(a!=b and (a,b) not in edges,'duplicate edge or self loop')
        require(r['relation_type'] in valid_types,'invalid relation_type')
        mastery=r['min_mastery_required']
        require(isinstance(mastery,(int,float)) and not isinstance(mastery,bool) and math.isfinite(mastery) and 0.0<=mastery<=1.0,'min_mastery_required must be between 0 and 1')
        require(bool((r.get('description') or '').strip()),'edge description is required')
        graph[a].append(b);edges.add((a,b))
        undirected[a].add(b);undirected[b].add(a)
        edge_type_counts[r['relation_type']]+=1
    require(all(edge_type_counts[t]>0 for t in valid_types),'graph must include all three relation types')
    require(edge_type_counts['PREREQUISITE'] / max(1,len(edges)) >= 0.30,'PREREQUISITE edges must be at least 30%')
    visited=set();active=set()
    def visit(node):
        require(node not in active,'DAG contains a cycle')
        if node in visited:return
        active.add(node)
        for nxt in graph[node]:visit(nxt)
        active.remove(node);visited.add(node)
    for node in graph:visit(node)
    if graph:
        reached=set();pending=[next(iter(graph))]
        while pending:
            node=pending.pop()
            if node in reached:continue
            reached.add(node);pending.extend(undirected[node]-reached)
        require(len(reached)==len(graph),'graph is disconnected')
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
            require(len(q['source_reference'] or '')<=255,'source URL exceeds DB column')
    for artifact in data['historical_artifacts']:
        require(artifact['linked_topic_id'] is None or artifact['linked_topic_id'] in graph,'unknown artifact topic')
    counts={t:len(rows) for t,rows in data.items()}
    counts['question_options']=len(option_ids)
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
    return "'" + str(value).replace("'","''") + "'"

def export_sql(data):
    statements=['-- Generated from data/seed/*.json. Do not edit.','BEGIN;']
    for table,columns,values in rows_for(data):
        statements.append(f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(map(literal,values))}) ON CONFLICT DO NOTHING;")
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
                    # A conflicting natural key with another UUID must not silently redirect references.
                    natural={'users':'username','historical_topics':'code'}.get(table)
                    if natural:
                        cur.execute(f'SELECT id FROM {table} WHERE {natural}=%s',(values[columns.index(natural)],))
                        found=cur.fetchone()
                        require(not found or str(found[0])==values[0],f'{table}: existing natural key uses a different UUID; review mapping before seeding')
                    cur.execute(f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(['%s']*len(values))}) ON CONFLICT DO NOTHING",values)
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
