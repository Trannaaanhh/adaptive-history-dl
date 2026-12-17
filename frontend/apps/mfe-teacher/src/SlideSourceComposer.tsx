import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {useDocumentPage,DocumentPageControls} from './DocumentPageControls';
import DocumentUploadForm,{uploadTeachingDocument} from './DocumentUploadForm';
import type {DeckContent,SlideTemplate,TemplateId} from './api/slideDecksApi';
import {SLIDE_DECKS_PATH} from './api/slideDecksApi';

type Doc={id:string;title:string;filename:string;characters:number;grade:number;textbook:string};
export default function SlideSourceComposer({classroomId,grade,book,plan,busy,templates,templateId,onTemplate,onProposal,onBusy}:{
 classroomId:string;grade:number;book:string;plan:{id:string;title:string}|null;busy:boolean;templates:SlideTemplate[];templateId:TemplateId;
 onTemplate:(id:TemplateId)=>void;onProposal:(content:DeckContent,title:string,planId:string|null)=>void;onBusy:(value:boolean)=>void;
}){
 const[selected,setSelected]=useState<string[]>([]),[text,setText]=useState(''),[guidance,setGuidance]=useState(''),[title,setTitle]=useState('Bài giảng Lịch sử'),[count,setCount]=useState(8),[usePlan,setUsePlan]=useState(false),[error,setError]=useState(''),[upload,setUpload]=useState(false),[uploadBook,setUploadBook]=useState(book);
 const docs=useDocumentPage(Boolean(classroomId),selected);
 const request=useRef<AbortController|null>(null),identity=useRef('');
 identity.current=classroomId+'|'+(plan?.id||'');
 useEffect(()=>{request.current?.abort();setSelected([]);setUsePlan(false);setError('');setUpload(false);return()=>request.current?.abort();},[classroomId,plan?.id]);
 useEffect(()=>setUploadBook(book),[book]);
 async function generate(){
  request.current?.abort();const controller=new AbortController();request.current=controller;const scope=identity.current;
  onBusy(true);setError('');
  try{
   const content=await apiFetch<DeckContent>(SLIDE_DECKS_PATH+'/generate-proposal',{method:'POST',signal:controller.signal,body:JSON.stringify({classroom_id:classroomId,title,template_id:templateId,document_ids:selected,lesson_plan_id:usePlan?plan?.id:null,source_text:text,guidance,slide_count:count})});
   if(!controller.signal.aborted&&scope===identity.current)onProposal(content,title,usePlan?plan?.id||null:null);
  }catch(e){if(!controller.signal.aborted&&scope===identity.current)setError((e as Error).message);}
  finally{if(request.current===controller)onBusy(false);}
 }
 return <section className="slide-source-composer" aria-label="Tạo slide từ nguồn"><h4>Chọn mẫu → Chọn nguồn → Xem đề xuất</h4>
  <fieldset disabled={busy}><legend>Mẫu trình bày</legend><div className="slide-template-picker">{templates.map(t=><button type="button" key={t.id} aria-pressed={templateId===t.id} onClick={()=>onTemplate(t.id)}>
   <svg role="img" aria-label={'Xem trước mẫu '+t.name} viewBox="0 0 240 135" style={{background:'#'+t.background}}><rect width="240" height="135" fill={'#'+t.background}/><rect x={t.id==='sources'?8:16} y={t.id==='sources'?12:36} width={t.id==='sources'?4:208} height={t.id==='sources'?108:2} fill={'#'+t.accent}/><rect x="20" y="15" width="140" height="8" fill={'#'+t.accent}/>{t.id==='chronology'?<><path d="M24 72H216" stroke={'#'+t.accent}/>{[32,88,144,208].map(x=><circle key={x} cx={x} cy="72" r="5" fill={'#'+t.accent}/>)}</>:<>{[52,68,84,100].map(y=><rect key={y} x="20" y={y} width={t.id==='sources'?84:194} height="4" fill={'#'+t.ink} opacity=".6"/>)}{t.id==='sources'&&<rect x="124" y="49" width="92" height="58" fill={'#'+t.accent} opacity=".16"/>}</>}</svg>
   <strong>{t.name}</strong><span>{t.description}</span></button>)}</div></fieldset>
  <fieldset disabled={busy}><legend>Nguồn để AI biên soạn</legend><label>Tên bộ slide<input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <DocumentPageControls source={docs}/>{docs.data&&<label>Tài liệu của bạn (chọn tối đa 5)<select multiple aria-label="Tài liệu nguồn cho slide" value={selected} onChange={e=>{const visible=new Set(docs.data?.map(d=>d.id));setSelected([...selected.filter(id=>!visible.has(id)),...[...e.target.selectedOptions].map(o=>o.value)].slice(0,5));}}>{docs.data.map(d=><option key={d.id} value={d.id}>{d.title} · {d.filename} · lớp {d.grade}</option>)}</select></label>}<p>Đã chọn {selected.length}/5 tài liệu. {docs.selected.map(d=>d.title).join(", ")}</p>
   <button type="button" onClick={()=>setUpload(!upload)}>{upload?'Đóng nạp tài liệu':'Nạp Word/PDF vào kho nguồn'}</button>
   {upload&&<DocumentUploadForm label="Nạp nguồn slide" grade={grade} book={uploadBook} busy={busy} onBook={setUploadBook} requireSource={false} accept=".docx,.pdf" onSubmit={async e=>{e.preventDefault();const data=new FormData(e.currentTarget),scope=identity.current;onBusy(true);setError('');try{const doc=await uploadTeachingDocument<Doc>(data);if(scope!==identity.current)return;docs.refresh();if(doc.status!=='OCR_PENDING')setSelected(old=>[...new Set([...old,doc.id])].slice(-5));else setError('Tài liệu scan đang được nhận dạng chữ ở nền; bấm tải lại danh sách sau ít phút để chọn.');setUpload(false);}catch(e){if(scope===identity.current)setError((e as Error).message);}finally{onBusy(false);}}}/> }
   {plan&&<label className="slide-source-check"><input type="checkbox" checked={usePlan} onChange={e=>setUsePlan(e.target.checked)}/>Dùng giáo án: {plan.title}</label>}
   <label>Nội dung giáo viên nhập<textarea value={text} maxLength={60000} rows={5} onChange={e=>setText(e.target.value)} placeholder="Nhập đoạn nội dung cần chuyển thành slide…"/></label>
   <div className="studio-actions"><label>Số slide (3–30)<input type="number" min={3} max={30} value={count} onChange={e=>setCount(Number(e.target.value))}/></label><label>Yêu cầu trọng tâm<textarea value={guidance} maxLength={2000} onChange={e=>setGuidance(e.target.value)}/></label></div>
   <p>Nội dung được gửi tới dịch vụ AI để tạo đề xuất. Giáo viên xem và xác nhận trước khi lưu.</p>
   <button type="button" disabled={busy||!classroomId||!title.trim()||!Number.isInteger(count)||count<3||count>30||(!selected.length&&!text.trim()&&!(plan&&usePlan))} onClick={()=>void generate()}>Tạo đề xuất từ nguồn</button>
  </fieldset>{error&&<p role="alert">{error}</p>}
 </section>;
}

export function templateStyle(template:SlideTemplate|undefined):CSSProperties{
 return template?{'--slide-bg':'#'+template.background,'--slide-ink':'#'+template.ink,'--slide-accent':'#'+template.accent,'--slide-font':template.font} as CSSProperties:{};
}

