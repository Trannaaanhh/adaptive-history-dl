import type {FormEvent} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {BookField,TopicField,DocumentClassificationFields} from '../../shell/src/components/CatalogFields';

/** The same form and upload endpoint serve the question studio and slide studio. */
export async function uploadTeachingDocument<T>(body:FormData,signal?:AbortSignal){
 const title=String(body.get('title')||'').trim();if(!title||title.length>200)throw Error('Tiêu đề cần từ 1 đến 200 ký tự.');body.set('title',title);
 const file=body.get('file');
 if(file instanceof File&&file.size>100_000_000)throw Error('Tệp tối đa 100 MB');
 let document=await apiFetch<T & {id:string;status:string;review_note?:string}>('/api/v1/teacher/documents/upload',{method:'POST',body,signal});
 const deadline=Date.now()+65*60*1000;
 while(document.status==='OCR_PENDING'){
  if(signal?.aborted)throw new DOMException('Đã hủy chờ','AbortError');
  if(Date.now()>deadline)throw Error('Tài liệu vẫn đang nhận dạng. Hãy mở lại danh sách tài liệu để kiểm tra.');
  await new Promise(resolve=>setTimeout(resolve,4000));
  document=await apiFetch<typeof document>('/api/v1/teacher/documents/'+document.id,{signal});
 }
 if(document.status==='OCR_FAILED')throw Error(document.review_note||'Chưa nhận dạng được tài liệu. Hãy thử lại từ danh sách tài liệu.');
 return document;
}

export default function DocumentUploadForm({label='Nạp tài liệu nguồn',grade,book,busy,onGrade,onBook,onSubmit,requireSource=true,accept='.pdf,.docx,.txt'}:{
 label?:string;grade:number;book:string;busy:boolean;onGrade?:(grade:number)=>void;onBook:(book:string)=>void;
 onSubmit:(event:FormEvent<HTMLFormElement>)=>void;requireSource?:boolean;accept?:string;
}){
 return <form className="document-upload-form" aria-label={label} onSubmit={onSubmit}><fieldset disabled={busy} aria-label="Thông tin tài liệu nguồn">
  {busy&&<p role="status">Đang đọc tài liệu, vui lòng chờ…</p>}
  <label>Tệp tài liệu (bắt buộc)<input type="file" name="file" accept={accept} required onChange={e=>{const file=e.target.files?.[0];const title=e.currentTarget.form?.elements.namedItem('title');if(file&&title instanceof HTMLInputElement&&!title.value.trim())title.value=file.name.replace(/\.[^.]+$/,'').slice(0,200);}}/></label>
  <label>Tiêu đề nguồn (bắt buộc)<input name="title" required maxLength={200}/></label>
  <div className="workflow-row">{onGrade?<label>Khối<select name="grade" value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>:<input type="hidden" name="grade" value={grade}/>}
   <label>Bộ sách<BookField value={book} onChange={onBook}/></label><TopicField/>
  </div>
  <div className="workflow-row"><DocumentClassificationFields/></div>
  <label>Đường dẫn tài liệu gốc{requireSource?' (bắt buộc)':' (nếu có)'}<input name="source_url" type="url" required={requireSource} maxLength={2000}/></label>
  <button disabled={busy||!book.trim()}>Nạp tài liệu</button>
 </fieldset></form>;
}
