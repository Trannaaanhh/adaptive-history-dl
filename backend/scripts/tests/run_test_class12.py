"""Disposable PostgreSQL acceptance runner; does not connect to Supabase."""
import subprocess,json,uuid,tempfile
from pathlib import Path
from urllib.parse import quote
root=Path(__file__).resolve().parents[3]
def run(args):subprocess.run(args,check=True,cwd=root)
cid=subprocess.check_output(['docker','compose','ps','-q','postgres'],cwd=root,text=True).strip()
info=json.loads(subprocess.check_output(['docker','inspect',cid],text=True))[0]
env=dict(x.split('=',1) for x in info['Config']['Env'] if '=' in x)
user=env['POSTGRES_USER'];port=info['NetworkSettings']['Ports']['5432/tcp'][0]['HostPort'];name='test_seed12_'+uuid.uuid4().hex[:10]
run(['docker','exec',cid,'createdb','-U',user,name])
url=f'{quote(user,safe="")}:{quote(env["POSTGRES_PASSWORD"],safe="")}@host.docker.internal:{port}/{name}'
with tempfile.TemporaryDirectory(prefix='history-test12-') as temp:
 p=Path(temp);ef=p/'db.env';ef.write_text('DATABASE_URL=postgresql+asyncpg://'+url+'\nSYNC_DATABASE_URL=postgresql+psycopg2://'+url+'\nREDIS_URL=redis://host.docker.internal:6379/0\nSQL_ECHO=false\n',encoding='utf-8')
 common=['docker','run','--rm','--env-file',str(ef),'--mount',f'type=bind,source={root / "backend"},target=/workspace/backend,readonly']
 run(common+['history-seed-tools','python','-m','alembic','upgrade','head'])
 for mode in ['apply','apply','verify']:run(['python','backend/scripts/seed_test_class12.py','--mode',mode,'--env-file',str(ef),'--credentials-output',str(p/'accounts.json')])
 run(common+['--mount',f'type=bind,source={p},target=/checks,readonly','history-seed-tools','python','/workspace/backend/scripts/tests/acceptance_test_class12.py'])
 print('ACCEPTANCE DATABASE:',name)
