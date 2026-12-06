import './DocumentStudio.css';
import {requestNavigation} from '../../shell/src/navigationGuard';
import {bookLabel,statusLabel} from '../../shell/src/components/SchoolContext';
import useUnsavedLessonPlan from './useUnsavedLessonPlan';
import LearningPathEditor from './LearningPathEditor';
import {useDocumentPage,DocumentPageControls,DocumentPagination,questionStudioUrl} from './DocumentPageControls';
import {useState,useEffect} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {DocumentClassificationFields} from '../../shell/src/components/CatalogFields';
import {useData,useAction,Load,Feedback} from '../../shell/src/components/WorkflowUI';
export default function LibraryTeaching({admin=false,initialOpen=false,embedded=false,active=true}:{admin?:boolean;initialOpen?:boolean;embedded?:boolean;active?:boolean}){
 const[navigationVersion,setNavigationVersion]=useState(0);
 const[id,setId]=useState(()=>new URLSearchParams(location.search).get('documentId')||'');
 const[open,setOpen]=useState(initialOpen||Boolean(id)),[visited,setVisited]=useState(initialOpen||Boolean(id));
 const[picking,setPicking]=useState(!id);
 const paged=useDocumentPage(active&&open&&!admin,id?[id]:[]);
 const adminDocs=useData<any[]>(active&&open&&admin?'/api/v1/admin/documents':null);
 const docs=admin?adminDocs:paged;
 const results=admin?adminDocs.data:paged.data;
 const selected=(admin?adminDocs.data:paged.selected)?.find(d=>d.id===id);
 function choose(next:string){
  if(next!==id&&!requestNavigation())return;
  setId(next);setPicking(false);
  const url=new URL(location.href);url.searchParams.set('documentId',next);
  url.searchParams.delete('studioSourceDocument');url.searchParams.delete('attemptId');
  history.replaceState(history.state,'',url);
 }
 useEffect(()=>{
  const changed=()=>{const next=new URLSearchParams(location.search).get('documentId')||'';setId(next);setPicking(!next);setOpen(true);setVisited(true);setNavigationVersion(v=>v+1);docs.refresh();};
  addEventListener('ah-notification-navigation',changed);return()=>removeEventListener('ah-notification-navigation',changed);
 },[]);
 const content=visited&&<div className="library-teaching-workspace">
  {id&&<div className="library-current-document">
   <div><span>Tài liệu đang thiết kế</span><strong>{selected?.title||'Đang tải tài liệu…'}</strong>
    {selected&&<small>Khối {selected.grade} · {bookLabel(selected.textbook)} · {statusLabel(selected.status)}</small>}</div>
   <div className="library-document-actions"><button type="button" aria-expanded={picking} onClick={()=>setPicking(v=>!v)}>{picking?'Ẩn danh sách':'Đổi tài liệu'}</button>
   {selected&&!selected.status.startsWith('OCR_')&&<a className="library-compose-link" href={questionStudioUrl(id)} target="_blank" rel="noreferrer">Soạn câu hỏi từ tài liệu này</a>}</div>
  </div>}
  {(picking||!id)&&<div className="library-document-picker">
   {admin?<Load {...adminDocs}/>:<DocumentPageControls source={paged} pagination={false}/>}
   {!docs.loading&&!docs.error&&(!admin&&!paged.searching)&&results?.length===0&&<p className="library-picker-empty">Không tìm thấy tài liệu. Thử từ khóa khác hoặc chọn “Tất cả” trạng thái.</p>}
   <div className="library-document-results" role="list" aria-label="Kết quả tìm tài liệu">
    {(!admin&&paged.searching?[]:results||[]).map(d=><article key={d.id} role="listitem" className="library-document-result" data-selected={id===d.id}>
     <div className="library-document-info"><strong>{d.title}</strong><small>Khối {d.grade} · {bookLabel(d.textbook)} · {statusLabel(d.status)}</small></div>
     <button type="button" aria-label={'Chọn tài liệu: '+d.title} aria-pressed={id===d.id}
      disabled={d.status.startsWith('OCR_')} onClick={()=>choose(d.id)}>
      {d.status.startsWith('OCR_')?'Chờ xử lý':id===d.id?'Đã chọn':'Chọn'}
     </button>
    </article>)}
   </div>
   {!admin&&<DocumentPagination source={paged}/>}
   {!id&&<p className="library-picker-hint">Chọn một tài liệu trong kết quả để mở mục lục, hoạt động học và chức năng soạn câu hỏi.</p>}
  </div>}
  {id&&<Design key={id+':'+navigationVersion} id={id} admin={admin}/>}
 </div>;
 return embedded?content:<details open={open} onToggle={e=>{setOpen(e.currentTarget.open);if(e.currentTarget.open)setVisited(true);}} data-notification-id={id} className="library-teaching"><summary>Thiết kế học liệu</summary>{content}</details>;
}
function Design({id,admin}:{id:string;admin:boolean}){
 const data=useData<any>('/api/v1/teacher/library/'+id+'/design');
 return <><Load {...data}/>{data.data&&<Editor key={data.data.version} id={id} initial={data.data} admin={admin} refresh={data.refresh}/>}</>;
}
function Editor({id,initial,admin,refresh}:any){
 const[meta,setMeta]=useState<any>({stage:'',kind:'',levels:[],organization:'',review_organization:'',cover_url:null,featured:false,journey_sections:{context:'',development:'',outcome:'',timeline_relevant:true},...initial.metadata}),[acts,setActs]=useState<any[]>(initial.activities),action=useAction();
 const[pathValid,setPathValid]=useState(false);
 useUnsavedLessonPlan(JSON.stringify(meta)!==JSON.stringify({stage:'',kind:'',levels:[],organization:'',review_organization:'',cover_url:null,featured:false,journey_sections:{context:'',development:'',outcome:'',timeline_relevant:true},...initial.metadata})||JSON.stringify(acts)!==JSON.stringify(initial.activities));
 const readonly=!['PRIVATE','REJECTED','PUBLISHED'].includes(initial.status);
 return <section><Feedback {...action}/>{readonly&&<p>Tài liệu đang chờ duyệt hoặc xử lý. Có thể chỉnh thiết kế khi hoàn tất.</p>}{initial.status==='PUBLISHED'&&<p>Thay đổi được áp dụng ngay sau khi lưu.</p>}<form onInvalidCapture={e=>{let node=(e.target as HTMLElement).parentElement;while(node&&node!==e.currentTarget){if(node instanceof HTMLDetailsElement)node.open=true;node=node.parentElement;}}} onSubmit={e=>{e.preventDefault();void action.run(async()=>{if(!pathValid)throw Error('Kiểm tra tên bài, phạm vi trang và các bước học trước khi lưu.');const cleaned=acts.map(({correct_order,questions,...a})=>a);await apiFetch('/api/v1/teacher/library/'+id+'/design',{method:'PUT',body:JSON.stringify({revision:initial.version,metadata:meta,activities:cleaned})});action.setMessage('Đã lưu thiết kế.');refresh();});}}><LearningPathEditor onValidityChange={setPathValid} id={id} pages={initial.pages} pageKind={initial.page_kind} path={meta.learning_path} activities={acts} readonly={readonly||action.busy} onChange={(path,activities)=>{setMeta({...meta,learning_path:path});setActs(activities);}}/><details className="library-extra"><summary>Thông tin nguồn và phần tóm lược (tùy chọn)</summary><fieldset disabled={readonly||action.busy}><legend>Phân loại và thông tin tài liệu</legend><div className="workflow-row"><DocumentClassificationFields stage={meta.stage||''} kind={meta.kind||''} onChange={(key,value)=>setMeta({...meta,[key]:value})}/></div><div className="workflow-row">{[['organization','Đơn vị biên soạn'],['review_organization','Đơn vị thẩm định']].map(([key,label])=><label key={key}>{label}<input value={meta[key]} onChange={e=>setMeta({...meta,[key]:e.target.value})} maxLength={key==='stage'?120:key==='kind'?60:200}/></label>)}</div><label>URL ảnh bìa<input type="url" value={meta.cover_url||''} onChange={e=>setMeta({...meta,cover_url:e.target.value||null})}/></label>{admin&&<label><input type="checkbox" checked={meta.featured} onChange={e=>setMeta({...meta,featured:e.target.checked})}/> Học liệu tiêu biểu</label>}</fieldset><fieldset disabled={readonly||action.busy}><legend>Hành trình học</legend><p>Phần tóm lược có nguồn; giữ nguyên tệp gốc. Với tư liệu khảo tả hoặc truyền thuyết, không trình bày như sự kiện lịch sử đã kiểm chứng.</p>{([['context','Bối cảnh'],['development','Diễn biến hoặc trình tự trong tư liệu'],['outcome','Kết quả, ý nghĩa hoặc lưu ý khi đọc nguồn']] as const).map(([key,label])=><label key={key}>{label}<textarea maxLength={4000} rows={5} value={meta.journey_sections?.[key]||''} onChange={e=>setMeta({...meta,journey_sections:{...meta.journey_sections,[key]:e.target.value}})}/></label>)}<label><input type="checkbox" checked={meta.journey_sections?.timeline_relevant!==false} onChange={e=>setMeta({...meta,journey_sections:{...meta.journey_sections,timeline_relevant:e.target.checked}})}/> Hiển thị niên biểu sự kiện của chủ đề</label></fieldset></details><div className="library-save-bar"><span>Kiểm tra mục lục rồi lưu để áp dụng.</span><button disabled={readonly||action.busy||!pathValid}>{action.busy?'Đang lưu…':'Lưu thiết kế học liệu'}</button></div></form></section>;
}
