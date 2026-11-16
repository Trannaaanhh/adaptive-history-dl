import SourcePageImage,{type PageImageCache} from './SourcePageImage';
import MarkedText from './MarkedText';
import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {apiFetch} from '@adaptive-history/shared-types';
import {authorizedFetch} from '../../../packages/shared-types/apiClient';
import PersonalDocument from './PersonalDocument';
import LibraryActivities from './LibraryActivities';
import LearningJourney from './LearningJourney';
import SequentialLearning from './SequentialLearning';
import './LibraryViewer.css';
const WordDocument=lazy(()=>import('./WordDocument'));
const PdfPage=lazy(()=>import('./PdfPage'));

export default function LibraryViewer(props:{id:string;onClose:()=>void}){
 return <DocumentReader key={props.id} {...props}/>;
}

function DocumentReader({id,onClose}:{id:string;onClose:()=>void}){
 const[w,setW]=useState<any>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[pdf,setPdf]=useState<PDFDocumentProxy|null>(null),[url,setUrl]=useState(''),[mode,setMode]=useState('journey'),[zoom,setZoom]=useState(100),[page,setPage]=useState(1),[panel,setPanel]=useState(''),[selectedActivities,setSelectedActivities]=useState<Record<string,string>>({}),[expanded,setExpanded]=useState(false),[dirty,setDirty]=useState(false),[quote,setQuote]=useState(''),[note,setNote]=useState(''),[question,setQuestion]=useState(''),[chat,setChat]=useState<any[]>([]),[busy,setBusy]=useState(false);
 const [fileError,setFileError]=useState(''),[fileLoading,setFileLoading]=useState(false);
 const [readingError,setReadingError]=useState('');
 const [toolsOpen,setToolsOpen]=useState(false),[openedTools,setOpenedTools]=useState<string[]>([]);
 const [pageInput,setPageInput]=useState('1'),[pageError,setPageError]=useState('');
 const [canvasWidth,setCanvasWidth]=useState(0),[fitWidth,setFitWidth]=useState(()=>window.innerWidth<768);
 const [fileRetry,setFileRetry]=useState(0);
 const [viewportWidth,setViewportWidth]=useState(()=>window.innerWidth);
 const toolsOverlay=toolsOpen&&viewportWidth<1024;
 const options=useRef<HTMLDetailsElement>(null),toolsButton=useRef<HTMLButtonElement>(null);
 const readingAnchor=useRef({page:1,ratio:0}),jumping=useRef<{page:number;until:number}|null>(null);
 const zoomPercent=fitWidth&&canvasWidth?Math.max(25,Math.min(150,Math.floor((canvasWidth-48)/794*100))):zoom;
 const isReading=mode==='source'||mode==='pdf';
 const pageCount=w?.pages.length||0;
 useEffect(()=>{setPageInput(String(page));setPageError('');},[page]);

 const [readyPage,setReadyPage]=useState(0);
 const imageReady=readyPage===page;
 const sourceRequested=mode==='pdf'||mode==='native';
 const pageImages=useRef<PageImageCache>(new Map());
 useEffect(()=>()=>{for(const item of pageImages.current.values())URL.revokeObjectURL(item.url);pageImages.current.clear();},[id,w?.document.sha256]);
 const dialog=useRef<HTMLDivElement>(null),back=useRef<HTMLButtonElement>(null),canvas=useRef<HTMLElement>(null),first=useRef(true);
 const refresh=useCallback(()=>{void apiFetch<any>('/api/v1/library/'+id+'/workspace').then(data=>{setW(data);if(first.current){setPage(data.progress.last_page||1);readingAnchor.current={page:data.progress.last_page||1,ratio:0};first.current=false;}}).catch(e=>setError(e.message));},[id]);
 useEffect(()=>{refresh();},[refresh]);
 useEffect(()=>{const prior=document.activeElement as HTMLElement,overflow=document.body.style.overflow;document.body.style.overflow='hidden';back.current?.focus();return()=>{document.body.style.overflow=overflow;prior?.focus();};},[]);
 useEffect(()=>{
  if(!w||!sourceRequested)return;
  const controller=new AbortController();let objectUrl='',task:any;
  const timeout=setTimeout(()=>controller.abort(),90000);
  setFileError('');setFileLoading(true);setPdf(null);setUrl('');
  void(async()=>{try{
   const response=await authorizedFetch('/api/v1/learning/library/'+id+'/file',{signal:controller.signal});
   if(!response.ok)throw Error(response.status===403||response.status===404?'Tài liệu không còn được phép truy cập.':'Không tải được tài liệu gốc. Hãy thử lại.');
   const blob=await response.blob();if(controller.signal.aborted)return;
   objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);
   if(w.page_kind==='SOURCE_PDF'){
    const [{getDocument,GlobalWorkerOptions},{default:workerUrl}]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    if(controller.signal.aborted)return;
    GlobalWorkerOptions.workerSrc=workerUrl;
    task=getDocument({data:new Uint8Array(await blob.arrayBuffer())});
    const document=await task.promise;if(!controller.signal.aborted)setPdf(document);
   }
  }catch(e){if(!controller.signal.aborted)setFileError('Chưa mở được tài liệu gốc. '+(e instanceof Error?e.message:''));}
  finally{clearTimeout(timeout);if(!controller.signal.aborted)setFileLoading(false);}})();
  const aborted=()=>{setFileLoading(false);setFileError('Tải tài liệu quá lâu. Hãy kiểm tra kết nối và thử lại.');};controller.signal.addEventListener('abort',aborted);
  return()=>{controller.signal.removeEventListener('abort',aborted);clearTimeout(timeout);controller.abort();task?.destroy();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[id,w?.document.sha256,sourceRequested,fileRetry]);
 function rememberPosition(){
  if(!canvas.current||!isReading||jumping.current)return;
  const node=canvas.current.querySelector<HTMLElement>('[data-page="'+page+'"]');
  if(node&&node.getBoundingClientRect().height){const rect=node.getBoundingClientRect();readingAnchor.current={page,ratio:(canvas.current.getBoundingClientRect().top-rect.top)/rect.height};}
 }
 function changeMode(next:string){
  if(mode===next)return;
  if(dirty&&!window.confirm('Bản cá nhân chưa lưu. Bỏ thay đổi?'))return;
  rememberPosition();setDirty(false);setMode(next);if(options.current)options.current.open=false;
 }
 const jump=(n:number)=>{
  const next=Math.max(1,Math.min(pageCount||1,n));
  if(dirty&&!window.confirm('Bản cá nhân chưa lưu. Bỏ thay đổi?'))return;
  setDirty(false);readingAnchor.current={page:next,ratio:0};jumping.current={page:next,until:Date.now()+1200};
  setMode(current=>current==='pdf'?'pdf':'source');setPage(next);setExpanded(false);if(toolsOverlay)setToolsOpen(false);
  requestAnimationFrame(()=>{
   const node=canvas.current?.querySelector<HTMLElement>('[data-page="'+next+'"]');
   if(node&&canvas.current){canvas.current.scrollTop+=node.getBoundingClientRect().top-canvas.current.getBoundingClientRect().top-24;if(toolsOverlay)canvas.current.focus({preventScroll:true});}
  });
 };
 function commitPage(){
  const n=Number(pageInput);
  if(!/^\d+$/.test(pageInput)||!Number.isInteger(n)||n<1||n>pageCount){setPageError('Nhập số trang từ 1 đến '+pageCount+'.');return;}
  setPageError('');if(n!==page||!isReading)jump(n);
 }
 function changeZoom(next:number){rememberPosition();setFitWidth(false);setZoom(Math.max(25,Math.min(150,next)));}
 function openTool(tool:string,activityId?:string){
  rememberPosition();setToolsOpen(true);setPanel(tool);setExpanded(false);
  setOpenedTools(old=>old.includes(tool)?old:[...old,tool]);
  if(activityId)setSelectedActivities(old=>({...old,[tool]:activityId}));
 }
 function closeTools(){rememberPosition();setToolsOpen(false);setExpanded(false);requestAnimationFrame(()=>toolsButton.current?.focus());}
 useLayoutEffect(()=>{
  const root=canvas.current;
  if(!root||!isReading||expanded)return;
  const anchor=readingAnchor.current,node=root.querySelector<HTMLElement>('[data-page="'+anchor.page+'"]');
  if(node){const rect=node.getBoundingClientRect();root.scrollTop+=rect.top-root.getBoundingClientRect().top+anchor.ratio*rect.height;}
 },[zoomPercent,toolsOpen,expanded,mode,canvasWidth,w?.version]);
 const rememberLatest=useRef(rememberPosition);rememberLatest.current=rememberPosition;
 useEffect(()=>{
  const root=canvas.current;if(!root)return;
  const observer=new ResizeObserver(()=>{rememberLatest.current();setCanvasWidth(root.clientWidth);});
  observer.observe(root);return()=>observer.disconnect();
 },[!!w,mode]);
 useEffect(()=>{
  const resize=()=>{rememberLatest.current();setViewportWidth(window.innerWidth);};
  window.addEventListener('resize',resize);
  const outside=(e:PointerEvent)=>{if(options.current&&!options.current.contains(e.target as Node))options.current.open=false;};
  document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',resize);};
 },[]);
 useEffect(()=>{if(!w||!['source','pdf'].includes(mode)||expanded||toolsOverlay||(w.page_kind==='SOURCE_PDF'&&(mode==='pdf'&&!fileError?!pdf:!imageReady)))return;let cancelled=false;let timer:ReturnType<typeof setTimeout>|undefined;
 const begin=()=>{if(document.visibilityState!=='visible')return;void apiFetch('/api/v1/library/'+id+'/reading',{method:'POST',body:JSON.stringify({version:w.version,page,event:'start'})}).then(()=>{if(cancelled)return;setReadingError('');timer=setTimeout(()=>{if(!cancelled&&document.visibilityState==='visible')void apiFetch<any>('/api/v1/library/'+id+'/reading',{method:'POST',body:JSON.stringify({version:w.version,page,event:'complete'})}).then(p=>{setReadingError('');setW((old:any)=>({...old,progress:p}));}).catch(()=>{if(!cancelled)setReadingError('Chưa lưu được tiến độ đọc. Bạn vẫn có thể đọc tài liệu; hệ thống sẽ thử lại khi bạn quay lại trang hoặc tiếp tục đọc.');});},5500);}).catch(()=>{if(!cancelled)setReadingError('Chưa lưu được tiến độ đọc. Bạn vẫn có thể đọc tài liệu; hệ thống sẽ thử lại khi bạn quay lại trang hoặc tiếp tục đọc.');});};const visibility=()=>{if(timer)clearTimeout(timer);if(document.visibilityState==='visible')begin();};begin();document.addEventListener('visibilitychange',visibility);return()=>{cancelled=true;if(timer)clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);};},[id,page,w?.version,mode,expanded,pdf,imageReady,fileError,toolsOverlay]);
 useEffect(()=>{
  const root=canvas.current;if(!root||!w||!isReading||expanded)return;
  const visible=new Map<Element,IntersectionObserverEntry>();
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting)visible.set(entry.target,entry);else visible.delete(entry.target);}
   if(jumping.current){
    if(Date.now()<jumping.current.until&&!Array.from(visible.keys()).some(el=>Number((el as HTMLElement).dataset.page)===jumping.current?.page))return;
    jumping.current=null;
   }
   const best=Array.from(visible.values()).sort((a,b)=>b.intersectionRect.height-a.intersectionRect.height)[0];
   if(best)setPage(Number((best.target as HTMLElement).dataset.page));
  },{root,threshold:[0,.1,.25,.5,.75,1]});
  root.querySelectorAll('[data-page]').forEach(el=>observer.observe(el));return()=>observer.disconnect();
 },[w?.version,mode,expanded,toolsOpen]);
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Không thực hiện được');}finally{setBusy(false);}}
 function close(){if((dirty||openedTools.includes('essay'))&&!window.confirm('Bạn đã lưu bài làm/bản cá nhân chưa? Đóng trình đọc?'))return;onClose();}
 async function downloadOriginal(){await run(async()=>{
  const response=await authorizedFetch('/api/v1/learning/library/'+id+'/file');
  if(!response.ok)throw Error('Không tải được tài liệu gốc.');
  const blob=await response.blob(),link=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=link;anchor.download=w.document.filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(link),60000);
 });}
 async function mark(){await run(async()=>{await apiFetch('/api/v1/library/'+id+'/marks',{method:'POST',body:JSON.stringify({id:crypto.randomUUID(),source_sha:w.document.sha256,page:quote?w.pages.find((p:any)=>p.text.includes(quote))?.number||page:page,quote,note})});setQuote('');setNote('');setMessage('Đã lưu vào Sổ tay.');refresh();});}
 const count=(key:string)=>key==='notes'?w?.marks.length||0:key==='cards'?w?.activities.filter((a:any)=>['flashcard','timeline'].includes(a.kind)).length||0:key==='cat'?w?.activities.filter((a:any)=>a.kind==='cat').length||0:key==='essay'?w?.activities.filter((a:any)=>a.kind==='essay').length||0:null;
 useEffect(()=>{if(toolsOverlay)dialog.current?.querySelector<HTMLElement>('#reader-tools button')?.focus();},[toolsOverlay]);
 function printDocument(){
  if(w?.page_kind==='SOURCE_PDF'&&mode==='pdf'&&url){
   const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0';frame.src=url;
   frame.onload=()=>{frame.contentWindow?.focus();frame.contentWindow?.print();setTimeout(()=>frame.remove(),60000);};document.body.appendChild(frame);
  }else window.print();
 }
 const tools=[['cat','Trắc nghiệm','Kiểm tra kiến thức theo tài liệu'],['essay','Tự luận','Luyện giải thích và phân tích sử liệu'],['cards','Thẻ ghi nhớ','Ôn sự kiện và mốc thời gian'],['notes','Sổ tay','Lưu trích đoạn và ghi chú riêng'],['assistant','Hỏi về trang này','Giải thích nội dung đang đọc']];
 return createPortal(
  <div ref={dialog} className="library-reader" role="dialog" aria-modal="true" aria-label="Trình đọc học liệu" onKeyDown={e=>{
   if(e.key==='Escape'){
    e.preventDefault();e.stopPropagation();
    if(options.current?.open){options.current.open=false;options.current.querySelector('summary')?.focus();}
    else if(toolsOpen)closeTools();else close();
   }
   if(e.key==='Tab'){
    const focusRoot=toolsOverlay?dialog.current?.querySelector('#reader-tools'):dialog.current;
    const nodes=Array.from(focusRoot?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,textarea,summary,[contenteditable="true"]')||[]).filter(n=>n.getClientRects().length);
    const first=nodes[0],last=nodes[nodes.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  }}>
   <header className="reader-header">
    <button ref={back} onClick={close}>Về thư viện</button>
    <div className="reader-title"><span>{mode==='personal'?'Bản cá nhân':'Tự học'}</span><strong title={w?.document.title}>{w?.document.title||'Đang mở tài liệu…'}</strong></div>
    <details ref={options} className="reader-options">
     <summary>Tùy chọn</summary>
     <div className="reader-options-content">
      <strong>Cách xem tài liệu</strong>
      {w?.page_kind==='SOURCE_PDF'&&<button disabled={!w} onClick={()=>changeMode(mode==='pdf'?'source':'pdf')}>{mode==='pdf'?'Đọc ảnh trang nhanh':'Chọn chữ trong PDF'}</button>}
      {w?.document.filename.toLowerCase().endsWith('.docx')&&<button onClick={()=>changeMode(mode==='native'?'source':'native')}>{mode==='native'?'Đọc văn bản':'Word giữ định dạng'}</button>}
      <button disabled={!w} onClick={()=>changeMode(mode==='personal'?'source':'personal')}>{mode==='personal'?'Trở về tài liệu':'Bản cá nhân (.DOCX)'}</button>
      <button disabled={!w||busy} onClick={()=>void downloadOriginal()}>Tải tài liệu gốc</button>
      <button disabled={!w||(w.page_kind==='SOURCE_PDF'&&(mode!=='pdf'||!url))} title={w?.page_kind==='SOURCE_PDF'&&mode!=='pdf'?'Chọn “Chọn chữ trong PDF” để in đầy đủ tài liệu':undefined} onClick={printDocument}>In tài liệu</button>
      <details className="reader-document-info"><summary>Thông tin tài liệu</summary><p>Nguồn tài liệu đã được thẩm định.</p><p>{w?.page_kind==='READER'?'Trang đọc được chia từ văn bản Word/TXT, có thể khác số trang bản in.':'Số trang tương ứng với PDF gốc.'}</p>{w?.page_kind==='SOURCE_PDF'&&<p>Đọc ảnh trang tải nhanh hơn. Chọn chữ trong PDF cần tải bản gốc.</p>}</details>
     </div>
    </details>
    <button className="reader-close" aria-label="Đóng trình đọc" onClick={close}>Đóng</button>
   </header>
   <div className="reader-toolbar">
    <nav className="reader-mode" aria-label="Cách học">
     <button disabled={!w} aria-pressed={mode!=='journey'} onClick={()=>changeMode('source')}>Đọc tài liệu</button>
     <button disabled={!w} aria-pressed={mode==='journey'} onClick={()=>changeMode('journey')}>Hoạt động học</button>
    </nav>
    {mode!=='journey'&&<div className="reader-page-controls" role="group" aria-label="Chuyển trang">
     <button disabled={!w||page<=1||mode==='personal'} onClick={()=>jump(page-1)}>Trang trước</button>
     <label>Trang <input aria-label="Trang đang đọc" aria-invalid={!!pageError} aria-describedby={pageError?'reader-page-error':undefined} inputMode="numeric" value={pageInput} disabled={!pageCount||mode==='personal'} onChange={e=>{setPageInput(e.target.value);setPageError('');}} onBlur={commitPage} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commitPage();}}}/><span>/ {pageCount||'…'}</span></label>
     <button disabled={!w||page>=pageCount||mode==='personal'} onClick={()=>jump(page+1)}>Trang sau</button>
     {pageError&&<span id="reader-page-error" className="reader-page-error" role="alert">{pageError}</span>}
    </div>}
    {mode!=='journey'&&<div className="reader-zoom" role="group" aria-label="Kích thước tài liệu">
     <button className="reader-zoom-step" disabled={!w||zoomPercent<=25||mode==='journey'||mode==='personal'} aria-label="Thu nhỏ" title="Thu nhỏ" onClick={()=>changeZoom(zoomPercent-10)}>−</button>
     <output aria-label="Tỷ lệ hiển thị">{zoomPercent}%</output>
     <button className="reader-zoom-step" disabled={!w||zoomPercent>=150||mode==='journey'||mode==='personal'} aria-label="Phóng to" title="Phóng to" onClick={()=>changeZoom(zoomPercent+10)}>+</button>
     <button disabled={!w||mode==='journey'||mode==='personal'} aria-pressed={fitWidth} onClick={()=>{rememberPosition();setFitWidth(true);}}>Vừa chiều rộng</button>
    </div>}
    <button ref={toolsButton} className="reader-tools-toggle" disabled={!w} aria-expanded={toolsOpen} aria-controls="reader-tools" onClick={()=>{rememberPosition();if(toolsOpen)closeTools();else setToolsOpen(true);}}>Công cụ học</button>
   </div>
   {error&&<div role="alert" className="reader-message">{error}<button onClick={()=>{setError('');refresh();}}>Thử lại</button></div>}
   {mode==='pdf'&&fileError&&<div role="status" className="reader-message">Chưa mở được chế độ chọn chữ. Bạn vẫn có thể đọc ảnh trang.<button onClick={()=>setFileRetry(n=>n+1)}>Thử lại PDF</button><button onClick={()=>changeMode('source')}>Đọc ảnh trang</button></div>}
   {readingError&&isReading&&<p role="status" className="reader-message">{readingError}</p>}
   {message&&<p role="status" className="reader-message">{message}</p>}
   {!w&&!error&&<div className="reader-loading" role="status">Đang chuẩn bị tài liệu…</div>}
   {w&&<>
    {!(mode==='journey'&&w.metadata?.learning_path?.enabled)&&<div className="reader-status">
     <div><span>{w.metadata?.learning_path?.enabled?'Tiến độ đọc tài liệu':'Tiến độ học'}</span><progress aria-label="Tiến độ học" max={100} value={w.progress.percent}/><strong>{w.progress.percent}%</strong></div>
     <details><summary>Chi tiết tiến độ</summary><p>{w.progress.required_total?`${w.progress.required_completed}/${w.progress.required_total} hoạt động bắt buộc đã hoàn thành.`:'Tài liệu này chưa có bài luyện tập.'} Tiến độ phản ánh việc đọc và làm hoạt động, không phải điểm kiểm tra hay mức độ nắm bài.</p></details>
    </div>}
    {quote.trim()&&isReading&&<div className="reader-selection"><span>Đã chọn một đoạn nội dung</span><button disabled={busy} onMouseDown={e=>e.preventDefault()} onClick={()=>void mark()}>Lưu vào Sổ tay</button><button onClick={()=>setQuote('')}>Bỏ chọn</button></div>}
    <div className={'reader-body '+(toolsOpen?'has-drawer':'')+(expanded?' drawer-expanded':'')}>
     <main ref={canvas} tabIndex={0} aria-label="Nội dung tài liệu" onScroll={rememberPosition} className={'reader-canvas '+(mode==='journey'?'reader-canvas--journey':'')} onMouseUp={()=>{
      if(mode==='personal')return;
      const selection=window.getSelection(),selected=selection?.toString()||'';
      if(selected&&selection?.anchorNode&&canvas.current?.contains(selection.anchorNode)){
       setQuote(selected);const node=selection.anchorNode.parentElement?.closest('[data-page]') as HTMLElement|null;if(node)setPage(Number(node.dataset.page));
      }
     }}>
      {mode==='journey'&&w.metadata?.learning_path?.enabled?<SequentialLearning id={id} onRead={target=>target?jump(target):changeMode('source')}/>:mode==='journey'?<LearningJourney workspace={w} onSource={()=>changeMode('source')} onPage={jump} onTool={openTool}/>
       :mode==='native'?<Suspense fallback={<p role="status">Đang mở Word…</p>}>{url?<WordDocument url={url} zoom={zoomPercent}/>:<div className="reader-message" role="status">{fileLoading?'Đang tải Word…':fileError||'Chưa mở được Word.'}{fileError&&<button onClick={()=>setFileRetry(n=>n+1)}>Thử lại Word</button>}</div>}</Suspense>
       :mode==='personal'?<PersonalDocument id={id} onDirty={setDirty}/>
       :w.pages.map((p:any)=><section id={'resource-page-'+p.number} data-page={p.number} key={p.number} className="reader-page" style={{minHeight:p.height/p.width*794*zoomPercent/100,width:794*zoomPercent/100}}>
        <span className="page-label">Trang {p.number}</span>
        {w.page_kind==='SOURCE_PDF'?(mode!=='pdf'||fileError?
         Math.abs(p.number-page)<=1?<SourcePageImage active={p.number===page} cache={pageImages.current} version={w.document.sha256} id={id} page={p.number} zoom={zoomPercent} onReady={()=>{if(p.number===page){setReadyPage(p.number);}}}/>:<div className="reader-page-placeholder">Trang {p.number}</div>
         :pdf?(Math.abs(p.number-page)<=1?<Suspense fallback={<p role="status">Đang dựng trang PDF…</p>}><PdfPage pdf={pdf} page={p.number} zoom={zoomPercent} quotes={w.marks.filter((m:any)=>m.page===p.number).map((m:any)=>m.quote)} onError={setError}/></Suspense>:<div className="reader-page-placeholder">Trang {p.number}</div>)
         :<p role="status">{fileLoading?'Đang mở PDF để chọn chữ…':'Đang chuẩn bị PDF…'}</p>)
         :<article className="word-reader-page" style={{fontSize:16*zoomPercent/100}}><div className="library-source-text"><MarkedText text={p.text} quotes={w.marks.filter((m:any)=>m.page===p.number).map((m:any)=>m.quote)}/></div></article>}
       </section>)}
     </main>
     {toolsOpen&&<button className="reader-tools-backdrop" aria-label="Đóng công cụ học" onClick={closeTools}/>}
     <aside id="reader-tools" className="reader-drawer" aria-label="Công cụ học" hidden={!toolsOpen}>
      <header><div><span>Vừa đọc vừa luyện tập</span><h2>Công cụ học</h2></div>{panel&&<button className="reader-expand" onClick={()=>{rememberPosition();setExpanded(!expanded);}}>{expanded?'Vừa đọc vừa làm':'Mở rộng'}</button>}<button aria-label="Đóng bảng học tập" onClick={closeTools}>Đóng</button></header>
      <nav className={'reader-tool-list '+(panel?'is-compact':'')} aria-label="Chọn công cụ học">
       {tools.map(([key,label,description])=><button key={key} aria-pressed={panel===key} onClick={()=>openTool(key)}><span>{label}{!!count(key)&&<small>{count(key)}</small>}</span>{!panel&&<span className="reader-tool-description">{description}</span>}</button>)}
      </nav>
      {!panel&&<p className="reader-tool-hint">Chọn công cụ để luyện tập hoặc ghi chú mà không rời tài liệu.</p>}
      <div className="reader-tool-content">
       {openedTools.filter(key=>['cat','essay','cards'].includes(key)).map(key=><div key={key} hidden={panel!==key}><h3>{tools.find(t=>t[0]===key)?.[1]}</h3><LibraryActivities workspace={w} wanted={key} selectedId={selectedActivities[key]} onRefresh={refresh} onPage={jump}/></div>)}
{panel==='notes'&&<><label>Đoạn đã chọn<textarea value={quote} onChange={e=>setQuote(e.target.value)}/></label><label>Ghi chú trang {page}<textarea value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy||(!quote.trim()&&!note.trim())} onClick={()=>void mark()}>Lưu vào Sổ tay</button>{!w.marks.length&&<p>Chưa có ghi chú.</p>}{w.marks.map((m:any)=><section key={m.id}><button onClick={()=>jump(m.page)}>Trang {m.page}</button><blockquote>{m.quote}</blockquote><p>{m.note_content}</p><button disabled={busy} onClick={()=>{const content=window.prompt("Sửa ghi chú riêng",m.note_content);if(content!==null&&content.trim())void run(async()=>{await apiFetch("/api/v1/student/notes/"+m.note_id,{method:"PUT",body:JSON.stringify({title:w.document.title+" · Trang "+m.page,content})});refresh();});}}>Sửa ghi chú</button><button disabled={busy} onClick={()=>{if(confirm("Xóa ghi chú và dấu tô sáng này?"))void run(async()=>{await apiFetch("/api/v1/student/notes/"+m.note_id,{method:"DELETE"});refresh();});}}>Xóa</button><button disabled={busy} onClick={()=>void run(async()=>{await apiFetch('/api/v1/student/flashcards/from-note/'+m.note_id,{method:'POST'});setMessage('Đã tạo thẻ trong Sổ tay học tập.');})}>Tạo thẻ ghi nhớ</button></section>)}</>}{panel==='assistant'&&<><p>Trả lời dựa trên trang {page}. Không dùng trong CAT đang làm.</p><div role="log" aria-live="polite">{chat.map((m,i)=><section key={i}><strong>{m.role==='user'?'Bạn':'Trợ lý'}</strong><p>{m.text}</p>{m.quotes?.map((q:string,j:number)=><blockquote key={j}>{q}</blockquote>)}</section>)}</div><label>Câu hỏi<textarea value={question} onChange={e=>setQuestion(e.target.value)} maxLength={3000}/></label><div>{['Tóm tắt nội dung trang này','Giải thích các thuật ngữ trong trang','Gợi ý cách nhớ mốc thời gian'].map(t=><button key={t} onClick={()=>setQuestion(t)}>{t}</button>)}</div><button disabled={busy||!question.trim()} onClick={()=>void run(async()=>{const text=question;const response=await apiFetch<any>('/api/v1/library/'+id+'/assistant',{method:'POST',body:JSON.stringify({page,message:text})});setChat([...chat,{role:'user',text},{role:'assistant',text:response.answer,quotes:response.quotes}]);setQuestion('');})}>Gửi câu hỏi</button></>}
      </div>
     </aside>
    </div>
   </>}
  </div>,document.body
 );
}
