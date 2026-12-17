import {useEffect,useRef,useState} from 'react';
import {Load,useData} from '../../shell/src/components/WorkflowUI';

export type QuestionSourceRange={document_id:string;start:number;end:number;text_sha:string};
type Section={start:number;end:number;title:string;preview:string;characters:number};
type Outline={document_id:string;title:string;text_sha:string;characters:number;sections:Section[]};

/** Source selection is separate from instructions: only the chosen text reaches AI. */
export default function QuestionSourceScope({documentId,onChange}:{documentId:string;onChange:(ranges:QuestionSourceRange[],valid:boolean)=>void}){
 const outline=useData<Outline>('/api/v1/teacher/documents/'+documentId+'/question-sections');
 const[mode,setMode]=useState<'all'|'sections'|'custom'>('all'),[picked,setPicked]=useState<number[]>([]),[lastPicked,setLastPicked]=useState<number|null>(null),[quote,setQuote]=useState('');
 const source=useData<{text:string}>(mode==='custom'?'/api/v1/teacher/documents/'+documentId:null);
 const callback=useRef(onChange);callback.current=onChange;
 useEffect(()=>{if(outline.data&&outline.data.characters>100000&&mode==='all')setMode('sections');},[outline.data,mode]);
 const chosenSections=(outline.data?.sections||[]).filter((_,i)=>picked.includes(i));
 const chosenChars=chosenSections.reduce((s,x)=>s+x.characters,0);
 const previewSection=lastPicked!==null?outline.data?.sections[lastPicked]:chosenSections[0];
 const start=source.data?.text.indexOf(quote)??-1;
 const unique=quote.trim().length>=10&&start>=0&&source.data?.text.indexOf(quote,start+1)===-1;
 useEffect(()=>{
  const data=outline.data;
  if(!data){callback.current([],false);return;}
  if(mode==='all'){callback.current([],data.characters>0&&data.characters<=100000);return;}
  if(mode==='sections'){
   const ranges=chosenSections.map(s=>({document_id:documentId,start:s.start,end:s.end,text_sha:data.text_sha}));
   callback.current(ranges,ranges.length>0&&chosenChars<=100000);
   return;
  }
  const ranges=unique?[{document_id:documentId,start,end:start+quote.length,text_sha:data.text_sha}]:[];
  callback.current(ranges,unique);
 },[mode,picked,quote,start,unique,outline.data,chosenChars,documentId]);
 function toggle(index:number){
  setPicked(old=>{
   const exists=old.includes(index);
   const next=exists?old.filter(i=>i!==index):[...old,index].sort((a,b)=>a-b);
   setLastPicked(exists?(next[next.length-1]??null):index);
   return next;
  });
 }
 return <fieldset className="studio-source-scope"><legend>Phần tài liệu dùng để soạn câu hỏi</legend><Load {...outline}/>{outline.data&&<>
  <p><strong>{outline.data.title}</strong></p>
  <label>Phạm vi nguồn<select value={mode} onChange={e=>setMode(e.target.value as 'all'|'sections'|'custom')}>
   <option value="all" disabled={outline.data.characters>100000}>Toàn bộ tài liệu · {outline.data.characters.toLocaleString('vi-VN')} ký tự</option>
   {outline.data.sections.length>0&&<option value="sections">Chọn nhiều chủ đề / phần văn bản ({outline.data.sections.length} phần)</option>}
   <option value="custom">Chọn bằng đoạn văn nguyên văn</option>
  </select></label>
  {mode==='sections'&&<>
   <div className="studio-section-toolbar">
    <span>Đã chọn {picked.length}/{outline.data.sections.length} chủ đề · {chosenChars.toLocaleString('vi-VN')} ký tự</span>
    {picked.length>0&&<button type="button" onClick={()=>{setPicked([]);setLastPicked(null);}}>Bỏ chọn tất cả</button>}
   </div>
   <div className="studio-section-list" role="group" aria-label="Danh sách chủ đề có thể chọn nhiều">
    {outline.data.sections.map((s,i)=><label key={s.start} className={picked.includes(i)?'is-checked':''}>
     <input type="checkbox" checked={picked.includes(i)} onChange={()=>toggle(i)}/>
     <span><strong>{s.title}</strong><small>vị trí {i+1} · {s.characters.toLocaleString('vi-VN')} ký tự</small></span>
    </label>)}
   </div>
   {!picked.length&&<p role="alert">Tích chọn ít nhất một chủ đề/phần văn bản bên trên để soạn câu hỏi.</p>}
   {chosenChars>100000&&<p role="alert">Tổng các chủ đề đã chọn vượt 100.000 ký tự ({chosenChars.toLocaleString('vi-VN')} ký tự). Hãy bỏ bớt chủ đề.</p>}
   {previewSection&&<><p>Xem trước: <strong>{previewSection.title}</strong></p><blockquote>{previewSection.preview}</blockquote></>}
  </>}
  {mode==='custom'&&<><label>Nội dung cần ra câu hỏi — chép nguyên văn từ bản đọc trên web<textarea rows={6} maxLength={100000} value={quote} onChange={e=>setQuote(e.target.value)}/></label><Load {...source}/>{quote&&!source.loading&&<p role={unique?'status':'alert'}>{unique?'Đã đối chiếu đoạn văn với nguồn.':start<0?'Đoạn văn chưa khớp nguyên văn tài liệu. Hãy sao chép từ nội dung đã đọc trên web.':'Đoạn văn quá ngắn hoặc xuất hiện nhiều lần. Hãy chọn đoạn dài hơn để xác định đúng vị trí.'}</p>}</>}
  <details className="studio-source-help"><summary>Cách chọn phạm vi</summary><p><small>Bạn có thể tích chọn nhiều chủ đề cùng lúc (tổng không quá 100.000 ký tự). Danh sách được nhận diện từ tiêu đề trong văn bản/OCR; hãy xem đoạn xem trước để tránh chọn nhầm mục lục.</small></p></details>
 </>}</fieldset>;
}
