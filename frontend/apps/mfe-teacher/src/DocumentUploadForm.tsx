import type {FormEvent} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {BookField,TopicField} from '../../shell/src/components/CatalogFields';

/** The same form and upload endpoint serve the question studio and slide studio. */
export function uploadTeachingDocument<T>(body:FormData,signal?:AbortSignal){
 const file=body.get('file');
 if(file instanceof File&&file.size>10_000_000)throw Error('Tệp tối đa 10 MB');
 return apiFetch<T>('/api/v1/teacher/documents/upload',{method:'POST',body,signal});
}

export default function DocumentUploadForm({label='Nạp tài liệu nguồn',grade,book,busy,onGrade,onBook,onSubmit,requireRights=true,accept='.pdf,.docx,.txt'}:{
 label?:string;grade:number;book:string;busy:boolean;onGrade?:(grade:number)=>void;onBook:(book:string)=>void;
 onSubmit:(event:FormEvent<HTMLFormElement>)=>void;requireRights?:boolean;accept?:string;
}){
 return <form aria-label={label} onSubmit={onSubmit}><fieldset disabled={busy}><legend>Thông tin tài liệu nguồn</legend>
  <p>PDF cần có lớp văn bản; không tự OCR hoặc xuất bản. Tệp tối đa 10 MB.</p>
  <label>Tiêu đề nguồn<input name="title" required maxLength={200}/></label>
  <div className="workflow-row">{onGrade?<label>Khối<select name="grade" value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>:<input type="hidden" name="grade" value={grade}/>}
   <label>Bộ sách<BookField value={book} onChange={onBook}/></label><TopicField/>
  </div>
  <label>URL nguồn{!requireRights&&' (nếu có)'}<input name="source_url" type="url" required={requireRights} maxLength={2000}/></label>
  <label>Quyền sử dụng<input name="usage_rights" required={requireRights} minLength={requireRights?5:undefined} maxLength={200}/></label>
  <label>Tệp tài liệu<input type="file" name="file" accept={accept} required/></label><button disabled={busy||!book.trim()}>Nạp tài liệu</button>
 </fieldset></form>;
}
