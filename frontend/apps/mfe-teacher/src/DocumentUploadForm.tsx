import type {FormEvent} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {BookField,TopicField,DocumentClassificationFields} from '../../shell/src/components/CatalogFields';

/** The same form and upload endpoint serve the question studio and slide studio. */
export async function uploadTeachingDocument<T>(body:FormData,signal?:AbortSignal){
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

export default function DocumentUploadForm({label='Nạp tài liệu nguồn',grade,book,busy,onGrade,onBook,onSubmit,requireRights=true,accept='.pdf,.docx,.txt'}:{
 label?:string;grade:number;book:string;busy:boolean;onGrade?:(grade:number)=>void;onBook:(book:string)=>void;
 onSubmit:(event:FormEvent<HTMLFormElement>)=>void;requireRights?:boolean;accept?:string;
}){
 return <form aria-label={label} onSubmit={onSubmit}><fieldset disabled={busy}><legend>Thông tin tài liệu nguồn</legend>
  <p>Hỗ trợ PDF, Word (.docx), TXT. Tệp tối đa 100 MB. PDF scan được tự động nhận dạng chữ tiếng Việt. Giới hạn đọc: PDF 300 trang, văn bản 500.000 ký tự, Word sau giải nén 40 MB.</p><p>Tài liệu được lưu riêng tư trên Cloudinary khi kho này được cấu hình; chỉ xuất hiện với học sinh sau khi được duyệt.</p>{busy&&<p role="status">Đang đọc tài liệu. PDF scan nhiều trang có thể mất vài phút. Hãy chờ hoàn tất; sau đó kiểm tra lại chữ với tài liệu gốc.</p>}
  <label>Tệp tài liệu (bắt buộc)<input type="file" name="file" accept={accept} required onChange={e=>{const file=e.target.files?.[0];const title=e.currentTarget.form?.elements.namedItem('title');if(file&&title instanceof HTMLInputElement&&!title.value.trim())title.value=file.name.replace(/\.[^.]+$/,'').slice(0,200);}}/></label>
  <label>Tiêu đề nguồn (bắt buộc)<input name="title" required maxLength={200}/></label>
  <div className="workflow-row">{onGrade?<label>Khối<select name="grade" value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>:<input type="hidden" name="grade" value={grade}/>}
   <label>Bộ sách<BookField value={book} onChange={onBook}/></label><TopicField/>
  </div>
  <div className="workflow-row"><DocumentClassificationFields/></div>
  <label>Đường dẫn tài liệu gốc{requireRights?' (bắt buộc)':' (nếu có)'}<input name="source_url" type="url" required={requireRights} maxLength={2000}/></label>
  <label>Quyền sử dụng{requireRights&&' (bắt buộc)'}<input name="usage_rights" required={requireRights} minLength={requireRights?5:undefined} maxLength={200}/></label>
  <button disabled={busy||!book.trim()}>Nạp tài liệu</button>
 </fieldset></form>;
}
