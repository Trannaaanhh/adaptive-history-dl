import {useEffect,useRef,useState} from 'react';
import {Load,useData} from '../../shell/src/components/WorkflowUI';

export type QuestionSourceRange={document_id:string;start:number;end:number;text_sha:string};
type Section={start:number;end:number;title:string;preview:string;characters:number};
type Outline={document_id:string;title:string;text_sha:string;characters:number;sections:Section[]};

/** Source selection is separate from instructions: only the chosen text reaches AI. */
export default function QuestionSourceScope({documentId,onChange}:{documentId:string;onChange:(range:QuestionSourceRange|null,valid:boolean)=>void}){
 const outline=useData<Outline>('/api/v1/teacher/documents/'+documentId+'/question-sections');
 const[choice,setChoice]=useState('all'),[quote,setQuote]=useState('');
 const source=useData<{text:string}>(choice==='custom'?'/api/v1/teacher/documents/'+documentId:null);
 const callback=useRef(onChange);callback.current=onChange;
 useEffect(()=>{if(outline.data&&outline.data.characters>100000&&choice==='all')setChoice('');},[outline.data,choice]);
 const section=outline.data?.sections.find((_,i)=>String(i)===choice);
 const start=source.data?.text.indexOf(quote)??-1;
 const unique=quote.trim().length>=10&&start>=0&&source.data?.text.indexOf(quote,start+1)===-1;
 useEffect(()=>{
  const data=outline.data;
  if(!data){callback.current(null,false);return;}
  if(choice==='all'){callback.current(null,data.characters>0&&data.characters<=100000);return;}
  const range=choice==='custom'&&unique?{start,end:start+quote.length}:section;
  callback.current(data&&range?{document_id:documentId,start:range.start,end:range.end,text_sha:data.text_sha}:null,Boolean(data&&range));
 },[choice,quote,start,unique,outline.data,section,documentId]);
 return <fieldset className="studio-source-scope"><legend>Phần tài liệu dùng để soạn câu hỏi</legend><Load {...outline}/>{outline.data&&<>
  <p><strong>{outline.data.title}</strong></p>
  <label>Phạm vi nguồn<select value={choice} onChange={e=>{setChoice(e.target.value);callback.current(null,e.target.value==='all'&&(outline.data?.characters??Infinity)<=100000);}}>
   <option value="" disabled>Chọn phần văn bản để soạn câu hỏi</option>
   <option value="all" disabled={outline.data.characters>100000}>Toàn bộ tài liệu · {outline.data.characters.toLocaleString('vi-VN')} ký tự</option>
   {outline.data.sections.map((s,i)=><option key={s.start} value={i}>{s.title} · vị trí {i+1} · {s.characters.toLocaleString('vi-VN')} ký tự</option>)}
   <option value="custom">Chọn bằng đoạn văn nguyên văn</option>
  </select></label>
  {outline.data.characters>100000&&!choice&&<p role="alert">Tài liệu dài hơn một lượt soạn. Chọn một phần văn bản bên trên; không cần chia hoặc tải lại tệp.</p>}
  {section&&<><p>Đã chọn {section.characters.toLocaleString('vi-VN')} ký tự. Kiểm tra đoạn đầu để tránh chọn nhầm mục lục.</p><blockquote>{section.preview}</blockquote></>}
  {choice==='custom'&&<><label>Nội dung cần ra câu hỏi — chép nguyên văn từ bản đọc trên web<textarea rows={6} maxLength={100000} value={quote} onChange={e=>setQuote(e.target.value)}/></label><Load {...source}/>{quote&&!source.loading&&<p role={unique?'status':'alert'}>{unique?'Đã đối chiếu đoạn văn với nguồn.':start<0?'Đoạn văn chưa khớp nguyên văn tài liệu. Hãy sao chép từ nội dung đã đọc trên web.':'Đoạn văn quá ngắn hoặc xuất hiện nhiều lần. Hãy chọn đoạn dài hơn để xác định đúng vị trí.'}</p>}</>}
  <details className="studio-source-help"><summary>Cách chọn phạm vi</summary><p><small>Danh sách được nhận diện từ tiêu đề trong văn bản/OCR, chưa phải mục lục đã được xác minh. Nếu không nhận diện được chương, hệ thống chia thành các phần văn bản để bạn chọn và đối chiếu đoạn xem trước. “Định hướng” là yêu cầu soạn; phạm vi nguồn quyết định phần văn bản được gửi.</small></p></details>
 </>}</fieldset>;
}
