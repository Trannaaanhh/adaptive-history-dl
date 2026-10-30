import {useEffect,useState} from 'react';
import {apiFetch,tokenStorage,type UserRole} from '@adaptive-history/shared-types';
export type SchoolClass={id:string;name:string;grade:number;textbook:string|null;school_year:string;teacher_id:string;teacher_name:string;code:string;students:number};
const key=()=>`ah_active_class:${tokenStorage.getUser()?.id||'anonymous'}`;
export function useSchoolClasses(enabled=true){
 const[classes,setClasses]=useState<SchoolClass[]>([]),[activeClassId,setId]=useState(()=>localStorage.getItem(key())||''),[error,setError]=useState(''),[version,setVersion]=useState(0);
 useEffect(()=>{if(!enabled)return;let live=true;const c=new AbortController();apiFetch<SchoolClass[]>('/api/v1/school/classes',{signal:c.signal}).then(rows=>{if(!live)return;setClasses(rows);const selected=rows.find(r=>r.id===localStorage.getItem(key()))||rows[0];selectClass(selected?.id||'',rows);setError('');}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;c.abort();};},[enabled,version]);
 useEffect(()=>{const changed=()=>setId(localStorage.getItem(key())||'');addEventListener('ah-class-changed',changed);return()=>removeEventListener('ah-class-changed',changed);},[]);
 function selectClass(id:string,rows=classes){localStorage.setItem(key(),id);setId(id);const room=rows.find(r=>r.id===id);if(room?.textbook)localStorage.setItem('ah_learning_scope:'+tokenStorage.getUser()?.id,JSON.stringify({grade:room.grade,textbook:room.textbook}));dispatchEvent(new Event('ah-class-changed'));}
 return {classes,activeClassId,activeClass:classes.find(c=>c.id===activeClassId),selectClass,error,refresh:()=>setVersion(v=>v+1)};
}
export function SchoolClassSelector({role}:{role:string}){
 const enabled=role==='STUDENT'||role==='TEACHER';const school=useSchoolClasses(enabled);if(!enabled)return null;
 return <div className="school-class-context">{school.classes.length>0?<label>Lớp đang xem<select aria-label="Lớp đang xem" value={school.activeClassId} onChange={e=>school.selectClass(e.target.value)}>{school.classes.map(c=><option key={c.id} value={c.id}>{c.name} · {c.school_year}</option>)}</select></label>:<span>{school.error?'Không tải được lớp. Hãy thử lại trên trang Lớp học.':role==='TEACHER'?'Chưa có lớp được phân công.':'Chưa tham gia lớp học.'}</span>}{school.activeClass&&<span>Khối {school.activeClass.grade} · {school.activeClass.textbook?bookLabel(school.activeClass.textbook):'Lớp chưa cấu hình bộ sách'}</span>}</div>;
}
export const bookLabel=(value:string)=>({KNTT:'Kết nối tri thức',CHAN_TROI:'Chân trời sáng tạo',CANH_DIEU:'Cánh Diều',EXTENDED:'Tài liệu bổ trợ'}[value]||value);
export const statusLabel=(value:string)=>({PENDING:'Chờ xử lý',PRIVATE:'Bản nháp',PUBLISHED:'Đã xuất bản',REJECTED:'Không được chấp nhận',NEEDS_REVISION:'Cần chỉnh sửa',REVOKED:'Đã thu hồi',APPROVED:'Đã chấp nhận',TEACHER_APPROVED:'Đã kiểm tra, chờ nguồn được duyệt',COMPLETED:'Đã nộp',ACTIVE:'Đang hoạt động',LOCKED:'Đã khóa',INACTIVE:'Ngừng hoạt động'}[value]||value);
