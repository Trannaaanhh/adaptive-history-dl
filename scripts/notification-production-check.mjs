// Production smoke test: TEST12V1 credentials are read locally and never printed.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const base='https://adaptive-history-core1.onrender.com',shell='https://history-shell.vercel.app';
const downloads=path.join(os.homedir(),'Downloads');
const files=(await Promise.all((await fs.readdir(downloads)).filter(n=>/^test12-accounts-.*\.json$/.test(n)).map(async name=>({name,stat:await fs.stat(path.join(downloads,name))})))).sort((a,b)=>b.stat.mtimeMs-a.stat.mtimeMs);
let accounts;
for(const file of files){const data=JSON.parse(await fs.readFile(path.join(downloads,file.name),'utf8'));if(data.fixture==='history-test-class12-v1'&&data.accounts?.length===16){accounts=data.accounts;break;}}
if(!accounts)throw Error('No complete TEST12V1 credential file in Downloads');
const tokens=new Map();
async function api(endpoint,{token,body,role}={}){const r=await fetch(base+'/api/v1'+endpoint,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(role?{'X-Active-Role':role}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(endpoint+' HTTP '+r.status);return r.json();}
async function login(name){const account=accounts.find(a=>a.username===name);for(let attempt=0;;attempt++){try{const r=await api('/auth/login',{body:{username:name,password:account.password}});tokens.set(name,r.access_token);return r;}catch(e){if(attempt>=5||!(/HTTP 502|HTTP 503|timeout/i.test(String(e.message))))throw e;await new Promise(r=>setTimeout(r,5000));}}}

const student=await login('test12_hs12');
const expected=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
let ready=false,stable=0;
for(let i=0;i<36;i++){
 try{const data=await api('/notifications/unread-count',{token:student.access_token});const html=await (await fetch(shell)).text();const src=html.match(/<script[^>]+src="([^"]+)"/)?.[1];const js=src?await (await fetch(shell+src)).text():'';
  const health=await (await fetch(base+'/health')).json();
  if(health.commit===expected&&data.revision&&js.includes('Chưa cập nhật được thông báo.')){if(++stable>=3){ready=true;break;}}else stable=0;
 }catch{}
 if(i%3===0)console.log('Waiting for new Core + Shell deployment...');
 await new Promise(r=>setTimeout(r,10000));
}
if(!ready)throw Error('New Core/Shell build not visible after deployment wait');
console.log('New Core revision and Shell notification UI are live');
const timings=[],errors=[];
// Warm API samples across all 16 test accounts, no fabricated data.
for(const a of accounts)if(!tokens.has(a.username))await login(a.username);
for(let trial=0;trial<2;trial++)await Promise.all(accounts.map(async a=>{for(const endpoint of ['/notifications/unread-count','/notifications?page_size=10']){const start=performance.now();try{await api(endpoint,{token:tokens.get(a.username)});timings.push(performance.now()-start);}catch(e){errors.push(String(e.message));}}}));
const p95=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
const report={environment:'production, HTTPS, warm, TEST12V1',api:{sessions:16,samples:timings.length,errors,p95_ms:Math.round(p95(timings)),max_ms:Math.round(Math.max(...timings))},ui:{status:'NOT_RUN'}};
if(!process.argv.includes('--api-only')){
 const bin=process.env.PATH.split(path.delimiter).find(p=>p.includes('_npx')&&p.endsWith(path.join('node_modules','.bin')));
 if(!bin)throw Error('Run with npm exec --yes --package=playwright -- node scripts/notification-production-check.mjs');
 const require=createRequire(path.resolve(bin,'..','playwright','package.json'));const {chromium}=require('playwright');
 const browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe')});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(shell+'/?view=login',{waitUntil:'domcontentloaded'});
  const a=accounts.find(a=>a.username==='test12_hs12');await page.locator('#login-form input[name="username"]').fill(a.username);await page.locator('#login-form input[name="password"]').fill(a.password);await page.locator('#login-form button[type="submit"]').click();
  await page.locator('.notification-bell__trigger').waitFor({timeout:45000});await page.locator('.notification-bell__trigger').click();
  const teacher=await login('test12_gv');const rooms=await api('/school/classes',{token:teacher.access_token});const list=Array.isArray(rooms)?rooms:rooms.items||rooms.classes||[];const room=list.find(r=>r.class_code==='TEST12V1'||r.code==='TEST12_V1'||r.name?.includes('[TEST] 12A-T'));if(!room)throw Error('TEST12V1 not found in teacher classes');
  const ui=[];
  for(let i=0;i<5;i++){
   const title='[TEST PERF] Thông báo '+Date.now()+'-'+i;
   await api('/homeroom/broadcast-notice',{token:teacher.access_token,role:'HOMEROOM_TEACHER',body:{classroom_id:room.id,student_id:student.user.id,title,body:'Đo cập nhật thông báo tự động, không cần tải lại trang.'}});
   const committed=performance.now();await page.locator('.notification-dropdown').getByText(title,{exact:true}).waitFor({timeout:15000});ui.push(performance.now()-committed);
  }
  report.ui={status:'PASS',samples:ui.length,p95_ms:Math.round(p95(ui)),measure:'POST response (commit acknowledged) to visible dropdown; no page reload'};
  await fs.mkdir('docs/notification-ui',{recursive:true});await page.screenshot({path:'docs/notification-ui/production-1280.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'docs/notification-ui/production-390.png',fullPage:true});
 }catch(e){report.ui={status:'FAIL',reason:String(e.message).slice(0,300)};}finally{await browser.close();}
}
report.meets_api_700ms=errors.length===0&&report.api.p95_ms<=700;report.meets_ui_5s=report.ui.p95_ms<=5000;
await fs.writeFile('docs/notification-production-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
