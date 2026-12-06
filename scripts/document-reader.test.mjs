import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../frontend/apps/mfe-portal/package.json',import.meta.url));
const {build}=require('esbuild');
const compiled=await build({entryPoints:['frontend/apps/mfe-portal/src/SourcePageImage.tsx'],bundle:true,write:false,format:'iife',globalName:'Reader',jsx:'automatic',plugins:[{name:'boundaries',setup(b){
 b.onResolve({filter:/^react(?:\/jsx-runtime)?$|apiClient$/},a=>({path:a.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:a.path==='react/jsx-runtime'?'export const jsx=(type,props)=>({type,props}),jsxs=jsx;':a.path==='react'?'export const useEffect=(...a)=>globalThis.effect(...a),useRef=(...a)=>globalThis.ref(...a),useState=(...a)=>globalThis.state(...a);':'export const authorizedFetch=(...a)=>globalThis.fetchPage(...a);'}));
}}]});
function harness(cache){
 const slots=[];let index=0,jobs=[],requests=0;
 const g={AbortController,URL,Blob,fetchPage:async()=>{requests++;return {ok:true,blob:async()=>new Blob(['image'])};},effect(fn,deps){const i=index++,old=slots[i];if(!old||deps.some((v,k)=>v!==old.deps[k])){jobs.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},ref(value){const i=index++;return slots[i]??(slots[i]={current:value});},state(initial){const i=index++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];}};
 vm.runInNewContext(compiled.outputFiles[0].text,g);
 return {requests:()=>requests,render(active,onReady){index=0;jobs=[];const tree=g.Reader.default({id:'doc',page:2,zoom:100,cache,version:'sha',active,onReady});if(tree.type==='img')tree.props.ref.current={complete:true,naturalWidth:600};jobs.forEach(run=>run());return tree;},stop(){for(const slot of slots)slot?.cleanup?.();}};
}
test('prefetched cached image becomes ready when selected, without refetch',()=>{
 const cache=new Map([['sha:2',{url:'blob:cached',bytes:100}]]),h=harness(cache);let ready=0;
 h.render(false,()=>ready++);assert.equal(ready,0);
 h.render(true,()=>ready++);assert.equal(ready,1);assert.equal(h.requests(),0);h.stop();assert.equal(cache.size,1);
});
test('unmount and revisit reuse the cached page instead of another HTTP request',async()=>{
 const cache=new Map(),h=harness(cache);h.render(true,()=>{});for(let i=0;i<10;i++)await Promise.resolve();
 assert.equal(h.requests(),1);assert.equal(cache.size,1);h.stop();
 const next=harness(cache);const tree=next.render(true,()=>{});assert.equal(tree.type,'img');assert.equal(next.requests(),0);next.stop();
 for(const item of cache.values())URL.revokeObjectURL(item.url);
});


test('failed decoded image is evicted so retry makes a fresh request',async()=>{
 const cache=new Map([['sha:2',{url:'blob:broken',bytes:10}]]),h=harness(cache);
 const image=h.render(true,()=>{});image.props.onError();
 assert.equal(cache.size,0);assert.equal(h.render(true,()=>{}).props.role,'alert');
 h.render(true,()=>{}).props.children[1].props.onClick();h.render(true,()=>{});
 for(let i=0;i<10;i++)await Promise.resolve();
 assert.equal(h.requests(),1);h.stop();for(const item of cache.values())URL.revokeObjectURL(item.url);
});

// Opt-in browser integration test. Uses installed Playwright without adding a dependency.
// API data, document pages and provider responses are synthetic; no live database/provider calls.
if(process.env.READER_UI_TEST==='1')await test('reader UI: navigation, drafts, cache, errors and responsive layouts',{timeout:180000},async t=>{
 const fs=await import('node:fs/promises'),path=await import('node:path'),os=await import('node:os'),http=await import('node:http');
 let playwright;
 const cache=path.join(process.env.LOCALAPPDATA||os.homedir(),'npm-cache','_npx');
 for(const folder of await fs.readdir(cache)){try{const load=createRequire(path.join(cache,folder,'node_modules/playwright/package.json'));playwright=load('playwright');playwright.expect=load('playwright/test').expect;break;}catch{}}
 assert.ok(playwright,'Use an existing Playwright installation to run this opt-in test.');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'history-reader-ui-'));
 const output=process.env.READER_UI_OUTPUT||path.join(temp,'evidence');await fs.mkdir(output,{recursive:true});
 const actualCatalog=path.resolve('frontend/apps/shell/src/components/CatalogFields.tsx').replaceAll('\\','/');
 const shared=`export const API_BASE_URL='';export const tokenStorage={getUser:()=>({id:'ui-test',role:'STUDENT'}),getAccessToken:()=> 'mock'};export const HISTORY_LEVELS=[['RECALL','Tái hiện sự kiện'],['UNDERSTAND','Giải thích bối cảnh'],['APPLY','Phân tích & So sánh'],['ADVANCED','Rút ra bài học & Liên hệ']];export const historyLevelLabel=x=>HISTORY_LEVELS.find(([k])=>k===x)?.[1]||x;export async function apiFetch(url,init={}){const r=await fetch(url,{...init,headers:{'Content-Type':'application/json',...init.headers}});if(!r.ok){const e=Error('Không truy cập được tài liệu TEST');e.status=r.status;throw e;}return r.json();}export const authorizedFetch=(url,init)=>fetch(url,init);`;
 const hooks=`import{useState,useEffect}from'react';import{apiFetch}from'@adaptive-history/shared-types';export function useData(url){const[data,setData]=useState(null);useEffect(()=>{apiFetch(url).then(setData)},[url]);return{data,error:'',loading:!data,refresh(){}}}export function useAction(){const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');return{busy,message,error,setMessage,async run(fn){setBusy(true);try{await fn()}catch(e){setError(e.message)}finally{setBusy(false)}}}}export function Feedback({error,message}){return <p>{error||message}</p>}export function Load({loading,error}){return loading?<p>Đang tải…</p>:error?<p role="alert">{error}</p>:null}`;
 await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import LibraryViewer from './frontend/apps/mfe-portal/src/LibraryViewer';import ResourceLibrary from './frontend/apps/mfe-portal/src/ResourceLibrary';import DocumentUploadForm from './frontend/apps/mfe-teacher/src/DocumentUploadForm';import {DocumentClassificationFields} from './frontend/apps/shell/src/components/CatalogFields';import './frontend/apps/shell/src/components/WorkflowUI.css';createRoot(document.getElementById('app')).render(location.search.includes('upload')?<div className="workflow"><main className="workflow-content"><DocumentUploadForm grade={12} book="TEST" busy={false} onBook={()=>{}} onSubmit={e=>{e.preventDefault();window.__uploadData=Object.fromEntries(new FormData(e.currentTarget));}}/></main></div>:location.search.includes('legacy')?<DocumentClassificationFields stage="Giai đoạn cũ" kind="Loại cũ" onChange={()=>{}}/>:location.search.includes('library')?<div className="workflow"><main className="workflow-content"><button className="workspace-back">Về việc cần làm</button><ResourceLibrary/></main></div>:<LibraryViewer id="ui-test" onClose={()=>{document.body.dataset.closed='true'}}/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,format:'esm',target:'es2022',outdir:temp,entryNames:'reader',jsx:'automatic',loader:{'.svg':'dataurl','.gif':'dataurl'},plugins:[{name:'test-api-boundaries',setup(b){
  b.onResolve({filter:/^@adaptive-history\/shared-types$|packages\/shared-types\/apiClient$/},()=>({path:'api',namespace:'mock'}));
  b.onResolve({filter:/\?classification$/},a=>({path:a.path.replace(/\?classification$/,''),namespace:'file'}));
  b.onResolve({filter:/components\/CatalogFields$/},()=>({path:'fields',namespace:'mock'}));
  b.onResolve({filter:/WorkflowUI$/},()=>({path:'hooks',namespace:'mock'}));
  b.onResolve({filter:/^pdfjs-dist$/},()=>({path:'pdf',namespace:'mock'}));
  b.onResolve({filter:/\?url$/},()=>({path:'worker',namespace:'mock'}));
  b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:a.path==='api'?shared:a.path==='hooks'?hooks:a.path==='fields'?`export {DocumentClassificationFields} from ${JSON.stringify(actualCatalog+'?classification')};export function TopicField(){return <input type="hidden" name="topic_id" value="00000000-0000-0000-0000-000000000001"/>}export function BookField({value,onChange}){return <select name="textbook" value={value} onChange={e=>onChange(e.target.value)}><option value="">Tất cả</option><option>TEST</option><option>EMPTY</option></select>}`:a.path==='pdf'?`export class TextLayer{};export const GlobalWorkerOptions={};export const getDocument=()=>{throw Error('PDF parser mock')}`:`export default 'mock-worker';`,loader:['hooks','fields'].includes(a.path)?'jsx':'js',resolveDir:process.cwd()}));
 }}]});
 const server=http.createServer(async(req,res)=>{try{const name=req.url==='/reader.css'?'reader.css':req.url==='/reader.js'?'reader.js':null;if(name){res.setHeader('Content-Type',name.endsWith('.css')?'text/css':'text/javascript');res.end(await fs.readFile(path.join(temp,name)));}else{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/reader.css"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif}:root{--history-red:#c3423f;--history-body-leading:1.6;--history-font-body:Arial,sans-serif;--history-space-3:12px;--history-space-4:16px;--history-space-5:24px}</style><body><div id="app"></div><script type="module" src="/reader.js"></script></body></html>')}}catch{res.writeHead(404).end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const address='http://127.0.0.1:'+server.address().port;
 const executable=path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
 let browser;const errors=[];
 try{
  browser=await playwright.chromium.launch({headless:true,executablePath:executable});
  for(const width of [1440,1024,768,390])await t.test('viewport '+width,async()=>{
   const context=await browser.newContext({viewport:{width,height:960}}),page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   const images=new Map(),reading=[];let workspaces=0,originals=0,failPage=0,denyWorkspace=false;
   const workspace={document:{id:'ui-test',title:'Lịch sử 12 — Tài liệu kiểm thử giao diện',filename:'tai-lieu-test.pdf',sha256:'ui-sha',grade:12,textbook:'TEST',text:'Tài liệu tổng hợp dùng để kiểm thử giao diện.'},version:1,page_kind:'SOURCE_PDF',pages:Array.from({length:20},(_,i)=>({number:i+1,width:794,height:1123,text:'Nội dung TEST trang '+(i+1)})),progress:{last_page:3,percent:10,required_completed:0,required_total:1},metadata:{},marks:[],attempts:[],activities:[{id:'essay-test',kind:'essay',title:'Phân tích tư liệu TEST',page:3,prompt:'Trình bày nhận xét có dẫn chứng.',rubric:[],required:false}]};
   await page.route('**/api/v1/**',async route=>{
    const url=new URL(route.request().url()),p=url.pathname;let data={};
    if(p.endsWith('/workspace')){workspaces++;if(denyWorkspace){await route.fulfill({status:403,body:'TEST denied'});return;}data=workspace;}
    else if(p.endsWith('/reading')){reading.push(route.request().postDataJSON());data=workspace.progress;}
    else if(p.endsWith('/file')){originals++;await route.fulfill({status:503,body:'TEST failure'});return;}
    else if(p.endsWith('/school/classes'))data=[];
    else if(p.endsWith('/image')){
     const n=Number(p.match(/pages\/(\d+)/)?.[1]);images.set(n,(images.get(n)||0)+1);
     if(n===failPage){failPage=0;await route.fulfill({status:503,body:'TEST page error'});return;}
     await route.fulfill({status:200,contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123"><rect width="794" height="1123" fill="#fffdf8"/><rect x="48" y="48" width="698" height="1027" fill="none" stroke="#ddcfb8"/><text x="90" y="130" fill="#8a392f" font-size="24">TÀI LIỆU KIỂM THỬ GIAO DIỆN</text><text x="90" y="205" fill="#43342c" font-size="42">LỊCH SỬ 12</text><text x="90" y="265" fill="#796b57" font-size="22">Trang ${n} · Dữ liệu tổng hợp</text><path d="M90 310H700M90 380H680M90 430H700M90 480H640M90 530H700" stroke="#ddd2be" stroke-width="9"/></svg>`});return;
    }
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
   });
   await page.goto(address);
   await playwright.expect(page.getByRole('heading',{name:'Các bước học tài liệu',includeHidden:true})).toBeAttached();
   await playwright.expect(page.getByRole('button',{name:'Đọc tiếp từ trang 3',exact:true})).toBeVisible();
   assert.equal(await page.getByRole('button',{name:/Bối cảnh/}).count(),0,'do not show missing content sections');
   await page.getByRole('button',{name:'Tiếp theo: Luyện tập',exact:true}).click();
   await playwright.expect(page.getByRole('button',{name:'Phân tích tư liệu TEST',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Đọc tài liệu',exact:true}).first().click();
   const number=page.getByRole('textbox',{name:'Trang đang đọc'});
   await playwright.expect(number).toHaveValue('3');await page.locator('#resource-page-3 img').waitFor();
   assert.equal(originals,0);assert.ok(images.size<=3,'initial load bounded to current and adjacent pages');
   await page.waitForTimeout(200);await page.screenshot({path:path.join(output,`reader-${width}-read.png`)});
   const before=images.get(3),initialRequests=workspaces;
   await number.fill('5');assert.equal(await number.inputValue(),'5');
   assert.equal(await page.locator('#resource-page-5 img').count(),0,'typing alone must not navigate');
   await number.press('Enter');await page.locator('#resource-page-5 img').waitFor();await playwright.expect(number).toHaveValue('5');
   await number.fill('0');await number.press('Enter');await playwright.expect(number).toHaveAttribute('aria-invalid','true');
   await number.fill('5');await number.press('Enter');
   await page.getByRole('button',{name:'Công cụ học',exact:true}).click();
   const drawer=page.getByRole('complementary',{name:'Công cụ học'});
   await playwright.expect(drawer).toBeVisible();
   await drawer.getByRole('button',{name:/^Tự luận/}).click();
   const answer=drawer.getByRole('textbox',{name:'Bài làm'});await answer.fill('Bản nháp TEST phải được giữ khi chuyển công cụ.');
   await drawer.getByRole('button',{name:/^Sổ tay/}).click();
   await drawer.getByRole('button',{name:/^Tự luận/}).click();
   await playwright.expect(answer).toHaveValue('Bản nháp TEST phải được giữ khi chuyển công cụ.');
   await page.waitForTimeout(200);await page.screenshot({path:path.join(output,`reader-${width}-tools.png`)});
   await drawer.getByRole('button',{name:'Đóng bảng học tập'}).click();
   await playwright.expect(number).toHaveValue('5');
   if(width<1024){
    await page.getByRole('button',{name:'Công cụ học',exact:true}).click();
    await drawer.getByRole('button',{name:'Xem nguồn tại trang 3',exact:true}).click();
    await playwright.expect(drawer).toBeHidden();await playwright.expect(number).toHaveValue('3');
    await page.getByRole('button',{name:'Công cụ học',exact:true}).click();
    await playwright.expect(answer).toHaveValue('Bản nháp TEST phải được giữ khi chuyển công cụ.');
    await drawer.getByRole('button',{name:'Đóng bảng học tập'}).click();await number.fill('5');await number.press('Enter');
   }
   const zoomBefore=Number((await page.getByLabel('Tỷ lệ hiển thị').textContent()).replace('%',''));
   await page.getByRole('button',{name:'Phóng to',exact:true}).click();
   await playwright.expect(page.getByLabel('Tỷ lệ hiển thị')).toHaveText(Math.min(150,zoomBefore+10)+'%');
   await page.getByRole('button',{name:'Thu nhỏ',exact:true}).click();
   await page.getByRole('button',{name:'Vừa chiều rộng',exact:true}).click();
   if(width===1440){
    await page.evaluate(()=>{const root=document.querySelector('.reader-canvas'),target=document.querySelector('#resource-page-6');root.scrollTop+=target.getBoundingClientRect().top-root.getBoundingClientRect().top-24});
    await playwright.expect(number).toHaveValue('6');await page.locator('#resource-page-6 img').waitFor();
    await page.waitForTimeout(5800);assert.ok(reading.some(e=>e.page===6&&e.event==='complete'),'visible ready page records progress');
    const beforeRetry=workspaces;failPage=9;await number.fill('9');await number.press('Enter');
    await page.locator('#resource-page-9').getByRole('button',{name:'Tải lại trang này'}).click();await page.locator('#resource-page-9 img').waitFor();
    assert.equal(workspaces,beforeRetry,'page retry must not reload workspace');
    await page.locator('.reader-options>summary').click();await page.getByRole('button',{name:'Chọn chữ trong PDF'}).click();
    await page.getByRole('button',{name:'Đọc ảnh trang',exact:true}).click();
    await playwright.expect(page.getByText('Chưa mở được chế độ chọn chữ.',{exact:false})).toHaveCount(0);
    await number.fill('3');await number.press('Enter');await page.locator('#resource-page-3 img').waitFor();assert.equal(images.get(3),before,'revisit uses cached image');
   }
   assert.equal(await page.evaluate(()=>document.querySelector('.library-reader').scrollWidth>window.innerWidth),false,'reader chrome must fit viewport');
   assert.equal(await page.locator('.reader-dock').count(),0,'floating tool buttons removed');
   if(width===1440){
    for(const ext of ['docx','txt']){
     workspace.page_kind='READER';workspace.document.filename='tai-lieu-test.'+ext;
     const originalBefore=originals;
     await page.reload();await page.locator('.reader-mode').getByRole('button',{name:'Đọc tài liệu',exact:true}).click();
     await playwright.expect(page.locator('#resource-page-3 .library-source-text')).toHaveText('Nội dung TEST trang 3');
     assert.equal(originals,originalBefore,'text reading must not download original '+ext);
    }
    workspace.activities=[];await page.reload();
    await playwright.expect(page.getByText('Tài liệu này chưa có bài luyện tập.',{exact:false})).toBeVisible();
    await page.getByRole('button',{name:'Viết ghi chú',exact:true}).click();
    await playwright.expect(page.getByRole('complementary',{name:'Công cụ học'})).toBeVisible();
    denyWorkspace=true;await page.reload();await playwright.expect(page.getByRole('alert')).toContainText('Không truy cập được tài liệu TEST');
    assert.equal(await page.locator('[data-page]').count(),0,'denied workspace does not render cached pages');
   }
   await context.close();
  });
  for(const width of [1440,390])await t.test('self-study library '+width,async()=>{
   const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   const cover='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#f2e1be"/><text x="55" y="170" font-size="42" fill="#84362c">LỊCH SỬ · TEST</text></svg>');
   const docs=['NOT_STARTED','IN_PROGRESS','COMPLETED'].map((state,i)=>({id:'doc-'+i,title:['Tư liệu mới','Tư liệu đang học','Tư liệu đã hoàn thành'][i],metadata:{cover_url:cover,...(i?{stage:'Kháng chiến chống Pháp',kind:'Phiếu tự học',levels:['UNDERSTAND']}:{})},progress:{state,percent:[0,30,100][i]}}));
   let lastQuery;
   await page.route('**/api/v1/**',async route=>{
    lastQuery=new URL(route.request().url()).searchParams;
    const items=docs.filter(d=>(!lastQuery.get('state')||d.progress.state===lastQuery.get('state'))&&['stage','kind','level'].every(key=>{
     const chosen=lastQuery.get(key);if(!chosen)return true;const value=key==='level'?d.metadata.levels:d.metadata[key];return chosen==='__unclassified__'?(!value||(Array.isArray(value)&&!value.length)):Array.isArray(value)?value.includes(chosen):value===chosen;
    }));
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({items,total:items.length,facets:{stages:lastQuery.get('textbook')==='EMPTY'?[]:['Kháng chiến chống Pháp'],kinds:lastQuery.get('textbook')==='EMPTY'?[]:['Phiếu tự học'],levels:lastQuery.get('textbook')==='EMPTY'?[]:['UNDERSTAND'],unclassified:{stages:1,kinds:1,levels:1}},featured:[]})});
   });
   await page.goto(address+'/?library=1');
   await playwright.expect(page.getByRole('heading',{name:'Tự học theo 3 bước'})).toBeVisible();
   await playwright.expect(page.getByRole('button',{name:'Bắt đầu học',exact:true})).toBeVisible();
   await playwright.expect(page.getByRole('button',{name:'Tiếp tục học',exact:true})).toBeVisible();
   await playwright.expect(page.getByRole('button',{name:'Đọc lại tài liệu',exact:true})).toBeVisible();
   assert.equal(await page.getByText('Bộ lọc học thuật',{exact:true}).count(),0);
   const back=page.getByRole('button',{name:'Về việc cần làm',exact:true});
   assert.equal(await back.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   assert.equal(await back.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(195, 66, 63)');
   if(width===390)await page.getByRole('button',{name:'Lọc tài liệu',exact:true}).click();
   const state=page.getByLabel('Tình trạng học');await state.selectOption('IN_PROGRESS');
   await playwright.expect(page.locator('.resource-result-count')).toHaveText('1 tài liệu phù hợp');
   assert.equal(lastQuery.get('state'),'IN_PROGRESS');
   await page.getByLabel('Nội dung muốn luyện').selectOption('UNDERSTAND');
   await playwright.expect(page.getByLabel('Nội dung muốn luyện')).toHaveValue('UNDERSTAND');
   await playwright.expect(page.getByLabel('Nội dung muốn luyện').locator('option:checked')).toHaveText('Giải thích bối cảnh');
   await page.getByRole('button',{name:'Xóa bộ lọc',exact:true}).click();
   await playwright.expect(page.locator('.resource-result-count')).toHaveText('3 tài liệu phù hợp');
   await page.getByLabel('Giai đoạn lịch sử').selectOption('__unclassified__');
   await playwright.expect(page.locator('.resource-result-count')).toHaveText('1 tài liệu phù hợp');
   assert.equal(lastQuery.get('stage'),'__unclassified__');
   await page.getByRole('button',{name:'Xóa bộ lọc',exact:true}).click();
   await playwright.expect(page.locator('.resource-result-count')).toHaveText('3 tài liệu phù hợp');
   await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(output,`self-study-${width}.png`)});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.getByRole('combobox',{name:'Bộ sách',exact:true}).selectOption('EMPTY');
   await playwright.expect(page.getByLabel('Giai đoạn lịch sử')).toHaveCount(0);
   await playwright.expect(page.getByLabel('Loại tài liệu')).toHaveCount(0);
   await playwright.expect(page.getByLabel('Nội dung muốn luyện')).toHaveCount(0);
   await context.close();
  });
  for(const width of [1440,390])await t.test('teacher upload classification '+width,async()=>{
   const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/v1/catalog',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({books:[],topics:[],periods:[],document_classification:{stages:['Nhiều giai đoạn','Kháng chiến chống Pháp'],kinds:['Sách giáo khoa','Phiếu tự học']}})}));
   await page.goto(address+'/?upload=1');
   const stage=page.getByLabel('Giai đoạn lịch sử',{exact:false}),kind=page.getByLabel('Loại tài liệu',{exact:true});
   await playwright.expect(stage.locator('option')).toHaveCount(3);
   await playwright.expect(stage).toHaveValue('');await playwright.expect(kind).toHaveValue('');
   await page.getByLabel('Tệp tài liệu (bắt buộc)').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('Dữ liệu tổng hợp kiểm thử giao diện.')});
   await page.getByLabel('Đường dẫn tài liệu gốc',{exact:false}).fill('https://example.org/test');
   await page.getByLabel('Quyền sử dụng',{exact:false}).fill('Tài liệu tổng hợp cho kiểm thử.');
   await stage.selectOption('Nhiều giai đoạn');await kind.selectOption('Sách giáo khoa');
   await page.getByRole('button',{name:'Nạp tài liệu',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>({stage:window.__uploadData.stage,kind:window.__uploadData.kind})),{stage:'Nhiều giai đoạn',kind:'Sách giáo khoa'});
   await stage.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,`upload-classification-${width}.png`)});
   await page.locator('form').evaluate(el=>el.reset());await playwright.expect(stage).toHaveValue('');
   await page.goto(address+'/?legacy=1');
   await playwright.expect(page.getByLabel('Giai đoạn lịch sử',{exact:false})).toHaveValue('Giai đoạn cũ');
   await playwright.expect(page.getByLabel('Loại tài liệu',{exact:true})).toHaveValue('Loại cũ');
   await context.close();
  });
  assert.deepEqual(errors,[]);console.log('UI evidence (synthetic API): '+output);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
// Teacher workspace regression fixture: real components, synthetic API, no database/provider calls.
if(process.env.TEACHER_UI_TEST==='1')await test('teacher topic editor and timetable responsive flows',{timeout:120000},async()=>{
 const fs=await import('node:fs/promises'),path=await import('node:path'),os=await import('node:os'),http=await import('node:http');
 const cache=path.join(process.env.LOCALAPPDATA,'npm-cache','_npx');let pw;
 for(const folder of await fs.readdir(cache)){try{const load=createRequire(path.join(cache,folder,'node_modules/playwright/package.json'));pw=load('playwright');pw.expect=load('playwright/test').expect;break;}catch{}}
 assert.ok(pw);const temp=await fs.mkdtemp(path.join(os.tmpdir(),'history-teacher-ui-')),output=path.join(os.homedir(),'Downloads','teacher-ux-2026-11-16');await fs.mkdir(output,{recursive:true});
 await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import Timetable from './frontend/apps/mfe-teacher/src/TimetablePage';import Topics from './frontend/apps/mfe-teacher/src/TeacherKnowledgeGraphPage';import './frontend/apps/mfe-teacher/src/css/TeacherWorkspace.css';import './frontend/apps/shell/src/components/InterfaceRhythm.css';import './frontend/apps/shell/src/components/WorkflowUI.css';createRoot(document.getElementById('app')).render(location.search.includes('topics')?<Topics currentUser={{id:'test'}}/>:<Timetable/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,jsx:'automatic',format:'esm',outdir:temp,entryNames:'teacher',plugins:[{name:'boundaries',setup(b){
  b.onResolve({filter:/^@adaptive-history\/shared-types$/},()=>({path:'api',namespace:'mock'}));
  b.onResolve({filter:/TeacherPageFrame$|WorkflowUI$/},()=>({path:'frame',namespace:'mock'}));
  b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:a.path==='api'?`export const API_BASE_URL='';export const tokenStorage={getUser:()=>({id:'test'})};export async function apiFetch(url,init){const r=await fetch(url,init);if(!r.ok)throw Error('Lỗi TEST');return r.json()}`:`export function WorkflowFrame({title,children}){return <div className="history-home workflow"><main className="workflow-content"><h1>{title}</h1>{children}</main></div>};export default function Frame({children,className}){return <div className={'history-home teacher-workspace '+className}>{children}</div>}`,loader:'jsx',resolveDir:process.cwd()}));
 }}]});
 const server=http.createServer(async(req,res)=>{const name=req.url==='/teacher.js'?'teacher.js':req.url==='/teacher.css'?'teacher.css':null;res.setHeader('Content-Type',name?(name.endsWith('.css')?'text/css':'text/javascript'):'text/html');res.end(name?await fs.readFile(path.join(temp,name)):'<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/teacher.css"><style>body{margin:20px;font-family:Roboto,Arial,sans-serif;background:#fff8e9}:root{--font-family:Roboto,Arial,sans-serif}button,input,select,textarea{font:inherit}button{cursor:pointer}</style><div id="app"></div><script type="module" src="/teacher.js"></script></html>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const address='http://127.0.0.1:'+server.address().port;
 const browser=await pw.chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe')});
 try{for(const width of [1440,768,390]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();const errors=[],queries=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
  const periods=[{id:'p1',name:'Thời kỳ TEST',slug:'test',start_year:1945,end_year:1954,order_index:0}],topics=[{id:'t1',period_id:'p1',code:'TEST1',title:'Chủ đề thử nghiệm',summary:'Tóm tắt TEST',content_markdown:'Nội dung TEST',coordinate_x:0,coordinate_y:0},{id:'t2',period_id:'p1',code:'TEST2',title:'Chủ đề đối chứng',summary:'Tóm tắt',coordinate_x:200,coordinate_y:100}];
  await page.route('**/api/v1/**',async route=>{const req=route.request(),url=new URL(req.url()),p=url.pathname;queries.push(url);let data={};
   if(req.method()==='POST'||req.method()==='PUT'){writes.push({path:p,data:req.postDataJSON()});data={id:'test',...req.postDataJSON()};}
   else if(p.endsWith('/topics/periods'))data=periods;
   else if(p.endsWith('/topics/relations'))data=[];
   else if(p.endsWith('/topics/graph'))data={nodes:topics,edges:[]};
   else if(p.endsWith('/topics'))data=topics;
   else if(p.includes('/topics/'))data=topics.find(t=>p.endsWith('/'+t.id));
   else if(p.endsWith('/classes'))data=[{id:'class1',name:'Lớp TEST A'},{id:'class2',name:'Lớp TEST B'}];
   else if(p.endsWith('/slots'))data={series:[],items:[{id:'slot1',date:url.searchParams.get('start'),start_time:'07:00',end_time:'07:45',title:'Tiết lịch sử TEST',classroom_id:'class1',room:'A1',links:{}}]};
   else if(p.endsWith('/holidays'))data=[];
   else if(p.endsWith('/assignments'))data=[];
   else data={items:[],total:0};
   await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(address);await pw.expect(page.getByRole('heading',{name:'Lịch dạy',exact:true})).toHaveCount(1);await pw.expect(page.locator('.timetable-slot:visible')).toHaveCount(1);
  assert.equal(queries.some(u=>u.pathname.endsWith('/lesson-plans')),false,'closed request form does not preload tools');
  const start=await page.getByLabel('Tuần đang xem').inputValue();assert.equal(new Date(start+'T12:00:00').getDay(),1);
  await page.getByLabel('Lọc lớp').selectOption('class2');await pw.expect(page.locator('.timetable-slot:visible')).toHaveCount(0);
  await page.getByLabel('Lọc lớp').selectOption('class1');await page.locator('.timetable-slot:visible').click();await pw.expect(page.getByRole('region',{name:'Chi tiết tiết học'})).toBeVisible();
  await page.getByLabel('Trạng thái',{exact:true}).selectOption('APPROVED');await pw.expect.poll(()=>queries.some(u=>u.searchParams.get('status')==='APPROVED')).toBeTruthy();
  await page.screenshot({path:path.join(output,`timetable-${width}.png`),fullPage:true});
  await page.getByText('Đăng ký tiết hoặc đề nghị đổi lịch',{exact:true}).click();await page.getByLabel('Phòng',{exact:true}).fill('Phòng TEST');await page.getByLabel('Lý do / Nội dung đăng ký').fill('Đăng ký tiết TEST');await page.getByRole('button',{name:'Gửi chờ duyệt',exact:true}).click();await pw.expect.poll(()=>writes.length).toBe(1);assert.equal(writes[0].data.kind,'REGISTER');
  await page.goto(address+'/?topics');await page.getByRole('button',{name:'Chủ đề thử nghiệm',exact:true}).waitFor();assert.equal(await page.locator('.react-flow').count(),0,'list is the initial view');
  await page.getByRole('button',{name:'Chủ đề thử nghiệm',exact:true}).click();await pw.expect(page.getByLabel('Tên chủ đề',{exact:true})).toHaveValue('Chủ đề thử nghiệm');await page.getByLabel('Tên chủ đề',{exact:true}).fill('Chủ đề đang sửa');
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Chủ đề đối chứng',exact:true}).click();await pw.expect(page.getByLabel('Tên chủ đề',{exact:true})).toHaveValue('Chủ đề đang sửa');
  await page.getByRole('button',{name:'Chủ đề thử nghiệm',exact:true}).click();await pw.expect(page.getByLabel('Tên chủ đề',{exact:true})).toHaveValue('Chủ đề đang sửa');
  await page.getByRole('button',{name:/Sơ đồ quan hệ/}).click();await page.locator('.react-flow').waitFor();await pw.expect(page.getByLabel('Tên chủ đề',{exact:true})).toHaveValue('Chủ đề đang sửa');
  await page.getByRole('button',{name:/Danh sách chủ đề/}).click();await page.screenshot({path:path.join(output,`topics-${width}.png`),fullPage:true});
  await page.getByLabel('Tìm chủ đề trong thời kỳ').fill('đối chứng');await pw.expect(page.getByRole('button',{name:'Chủ đề thử nghiệm',exact:true})).toHaveCount(0);await page.getByLabel('Tìm chủ đề trong thời kỳ').fill('');
  await page.getByRole('button',{name:'Lưu bản nháp',exact:true}).click();await pw.expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('teacher-event-drafts:test'))[0].topicForm.title)).toBe('Chủ đề đang sửa');
  await page.getByLabel('Tên chủ đề',{exact:true}).fill('Thay đổi tạm thời');await page.getByRole('button',{name:'Bản nháp trên thiết bị',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:/Khôi phục/}).click();await pw.expect(page.getByLabel('Tên chủ đề',{exact:true})).toHaveValue('Chủ đề đang sửa');
  await page.getByRole('button',{name:'Lưu chủ đề',exact:true}).click();await pw.expect.poll(()=>writes.some(w=>w.path.endsWith('/topics/t1')&&w.data.title==='Chủ đề đang sửa')).toBeTruthy();
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'no page overflow');await context.close();
 }}finally{await browser.close();server.close();}
});
