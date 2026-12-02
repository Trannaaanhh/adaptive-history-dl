import {useEffect,useState} from 'react';
import {apiFetch,tokenStorage,API_BASE_URL,type UserRole} from '@adaptive-history/shared-types';
export type SchoolClass={id:string;name:string;grade:number;textbook:string|null;school_year:string;teacher_id:string;teacher_name:string;code:string|null;students:number;teaching_access?:boolean};
const key=()=>{const user=tokenStorage.getUser();return `ah_active_class:${user?.id||'anonymous'}:${localStorage.getItem('ah_workspace:'+user?.id)||user?.role||''}`;};
// Share in-flight reads across Shell/MFE bundles; never cache completed permission data.
type ClassRequest={promise:Promise<SchoolClass[]>;controller:AbortController;subscribers:number};
const requestsKey=Symbol.for('adaptive-history.school-class-requests');
function requestScope(){const user=tokenStorage.getUser();return JSON.stringify([API_BASE_URL,user?.id,localStorage.getItem('ah_workspace:'+user?.id)]);}
function sharedClasses(scope:string){
 const host=globalThis as any;
 const requests:Map<string,ClassRequest>=host[requestsKey]||(host[requestsKey]=new Map());
 let entry=requests.get(scope);
 if(!entry){
  const controller=new AbortController();
  entry={controller,subscribers:0,promise:Promise.resolve([])};
  const current=entry;
  entry.promise=apiFetch<SchoolClass[]>('/api/v1/school/classes',{signal:controller.signal}).finally(()=>{if(requests.get(scope)===current)requests.delete(scope);});
  requests.set(scope,entry);
 }
 entry.subscribers++;
 return {promise:entry.promise,release:()=>{entry!.subscribers--;if(!entry!.subscribers&&requests.get(scope)===entry){requests.delete(scope);entry!.controller.abort();}}};
}
export function useSchoolClasses(enabled=true){
 const scope=requestScope();
 const[snapshot,setSnapshot]=useState<{scope:string;rows:SchoolClass[]}>({scope:'',rows:[]}),[activeClassId,setId]=useState(()=>localStorage.getItem(key())||''),[error,setError]=useState(''),[version,setVersion]=useState(0),[loading,setLoading]=useState(enabled);
 const classes=snapshot.scope===scope?snapshot.rows:[];
 useEffect(()=>{
  if(!enabled){setLoading(false);return;}
  let live=true;const request=sharedClasses(scope);setLoading(true);setError('');
  request.promise.then(rows=>{if(!live||requestScope()!==scope)return;setSnapshot({scope,rows});const selected=rows.find(r=>r.id===new URLSearchParams(location.search).get('classroomId'))||rows.find(r=>r.id===localStorage.getItem(key()))||rows.find(r=>r.id===localStorage.getItem('ah_active_class:'+tokenStorage.getUser()?.id))||rows[0];selectClass(selected?.id||'',rows);}).catch(e=>{if(live&&requestScope()===scope){setError(e.message);if([401,403,404].includes(e.status))setSnapshot({scope,rows:[]});}}).finally(()=>{if(live&&requestScope()===scope)setLoading(false);});
  return()=>{live=false;request.release();};
 },[enabled,version,scope]);
 useEffect(()=>{const changed=()=>setId(localStorage.getItem(key())||'');addEventListener('ah-class-changed',changed);return()=>removeEventListener('ah-class-changed',changed);},[scope]);
 function selectClass(id:string,rows=classes){if(requestScope()!==scope)return;const url=new URL(location.href);if(url.searchParams.has('classroomId')&&url.searchParams.get('classroomId')!==id)url.searchParams.delete('assignmentId');if(id)url.searchParams.set('classroomId',id);else url.searchParams.delete('classroomId');history.replaceState(history.state,'',url);localStorage.setItem(key(),id);setId(id);const room=rows.find(r=>r.id===id);if(room?.textbook)localStorage.setItem('ah_learning_scope:'+tokenStorage.getUser()?.id,JSON.stringify({grade:room.grade,textbook:room.textbook}));dispatchEvent(new Event('ah-class-changed'));}
 const selectedId=snapshot.scope===scope?activeClassId:localStorage.getItem(key())||'';
 return {classes,activeClassId:selectedId,activeClass:classes.find(c=>c.id===selectedId),selectClass,error,loading,refresh:()=>setVersion(v=>v+1)};
}
export function SchoolClassSelector({role}:{role:string}){
 const enabled=role==='STUDENT'||role==='TEACHER';const school=useSchoolClasses(enabled);if(!enabled)return null;
 return <div className="school-class-context">{school.classes.length>0?<label>Lớp đang xem<select aria-label="Lớp đang xem" value={school.activeClassId} onChange={e=>school.selectClass(e.target.value)}>{school.classes.map(c=><option key={c.id} value={c.id}>{c.name} · {c.school_year}</option>)}</select></label>:<span>{school.loading?'Đang tải lớp…':school.error?'Không tải được lớp. Hãy thử lại trên trang Lớp học.':role==='TEACHER'?'Chưa có lớp được phân công.':'Chưa tham gia lớp học.'}</span>}{school.activeClass&&<span>Khối {school.activeClass.grade} · {school.activeClass.textbook?bookLabel(school.activeClass.textbook):'Lớp chưa cấu hình bộ sách'}</span>}</div>;
}
export const bookLabel=(value:string)=>({KNTT:'Kết nối tri thức',CHAN_TROI:'Chân trời sáng tạo',CANH_DIEU:'Cánh Diều',EXTENDED:'Tài liệu bổ trợ'}[value]||value);
export const statusLabel=(value:string)=>({STUDENT:'Học sinh',TEACHER:'Giáo viên',ADMIN:'Quản trị viên',PARENT:'Phụ huynh',SUBJECT_TEACHER:'Giáo viên',HOMEROOM_TEACHER:'Giáo viên',HEAD_OF_DEPARTMENT:'Nhiệm vụ đã ngừng sử dụng',HEALTHY:'Hoạt động bình thường',DEGRADED:'Hoạt động hạn chế',CONNECTED:'Đã kết nối',READY:'Sẵn sàng',UNAVAILABLE:'Chưa sẵn sàng',OCR_PENDING:'Chờ nhận dạng chữ',OCR_PROCESSING:'Đang nhận dạng chữ',OCR_FAILED:'Nhận dạng chữ thất bại',WITHDRAWN:'Đã rút',ARCHIVED:'Đã lưu trữ',SUBMITTED:'Đã nộp',IN_PROGRESS:'Đang làm',NOT_STARTED:'Chưa bắt đầu',PENDING:'Chờ xử lý',PRIVATE:'Bản nháp',PUBLISHED:'Đã xuất bản',CLASS_PUBLISHED:'Tài liệu lớp học nội bộ (Hậu kiểm)',REJECTED:'Không được chấp nhận',NEEDS_REVISION:'Cần chỉnh sửa',REVOKED:'Đã thu hồi',APPROVED:'Đã chấp nhận',TEACHER_APPROVED:'Đã kiểm tra, chờ nguồn được duyệt',COMPLETED:'Đã nộp',ACTIVE:'Đang hoạt động',LOCKED:'Đã khóa',INACTIVE:'Ngừng hoạt động'}[value]||value);
