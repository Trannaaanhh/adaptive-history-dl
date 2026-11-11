import {useEffect,useState} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';
import {relationship} from '../../mfe-portal/src/FamilyLearningReport';
import {statusLabel} from '../../shell/src/components/SchoolContext';

type Link={id:string;student_id:string;classroom_id:string;parent_name:string;student_name:string;classroom_name:string;relationship:string;status:string;review_note:string|null;created_at:string;self_review:boolean};
type Page={workspace:string;classes:{id:string;name:string}[];items:Link[];total:number;page:number;page_size:number};
export default function ParentLinkReviews({onNavigate,workspace}:Pick<RemoteAppProps,'onNavigate'|'workspace'>){
 const role=workspace==='HOMEROOM_TEACHER'?'HOMEROOM_TEACHER':'TEACHER';
 const rights=useData<{available_roles:{code:string;features?:Record<string,boolean>}[]}>('/api/v1/auth/my-roles');
 const allowed=rights.data?.available_roles.some(r=>r.code===(workspace||'SUBJECT_TEACHER')&&r.features?.parent_link_review);
 const[room,setRoom]=useState(()=>new URLSearchParams(location.search).get('classroomId')||''),[status,setStatus]=useState('PENDING'),[search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState(''),[note,setNote]=useState('');
 const data=useData<Page>(allowed?'/api/v1/school/parent-link-reviews?'+new URLSearchParams({status,q:query,page:String(page),...(room?{classroom_id:room}:{})}):null),action=useAction();
 useEffect(()=>{const timer=setTimeout(()=>{setQuery(search);setPage(1);},250);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{setSelected('');setNote('');},[room,status,page,query,workspace]);
 useEffect(()=>{const refresh=()=>data.refresh();const timer=setInterval(()=>{if(!document.hidden)refresh();},10000);addEventListener('focus',refresh);return()=>{clearInterval(timer);removeEventListener('focus',refresh);};},[data.refresh]);
 const item=data.data?.items.find(row=>row.id===selected);
 async function decide(decision:string){if(!item)return;if(!window.confirm((decision==='APPROVED'?'Duyệt':decision==='REJECTED'?'Từ chối':'Thu hồi')+' liên kết của '+item.parent_name+' với '+item.student_name+'?'))return;
  await action.run(async()=>{await apiFetch('/api/v1/school/parent-link-reviews/'+item.id+'/review',{method:'POST',body:JSON.stringify({decision,note})});setSelected('');setNote('');data.refresh();dispatchEvent(new Event('ah-work-items-changed'));action.setMessage('Đã cập nhật liên kết phụ huynh.');});
 }
 return <WorkflowFrame role={role} title="Duyệt liên kết phụ huynh" onNavigate={onNavigate}>
  <p>Xác minh phụ huynh của học sinh trong các lớp được phân công. Duyệt liên kết cho phép xem thông tin học tập; không thêm phụ huynh vào danh sách học sinh.</p>
  <Feedback {...action}/><Load {...rights}/><Load {...data}/>{rights.data&&!allowed&&<p role="alert">Không gian hiện tại chưa được cấp quyền duyệt liên kết phụ huynh. Liên hệ quản trị viên.</p>}
  {data.data&&<><div className="workflow-row"><label>Lớp<select value={room} onChange={e=>{setRoom(e.target.value);setPage(1);}}><option value="">Tất cả lớp được phân công</option>{data.data.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Trạng thái<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>{['PENDING','APPROVED','REJECTED','REVOKED','ALL'].map(s=><option key={s} value={s}>{s==='ALL'?'Tất cả':statusLabel(s)}</option>)}</select></label><label>Tìm phụ huynh hoặc học sinh<input value={search} onChange={e=>setSearch(e.target.value)} maxLength={200}/></label></div>
   {!data.data.classes.length?<p>Đã cấp chức năng — chưa có lớp được phân công trong không gian này.</p>:<><p>{data.data.total} liên kết phù hợp.</p><div className="workflow-scroll" role="region" aria-label="Danh sách liên kết phụ huynh" tabIndex={0}><table><thead><tr><th>Phụ huynh</th><th>Học sinh</th><th>Lớp</th><th>Quan hệ</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{data.data.items.map(row=><tr key={row.id} data-notification-entity-id={row.id}><td>{row.parent_name}{row.self_review&&' (Tài khoản của bạn)'}</td><td>{row.student_name}</td><td>{row.classroom_name}</td><td>{relationship(row.relationship)}</td><td>{statusLabel(row.status)}</td><td><button disabled={action.busy} onClick={()=>{setSelected(row.id);setNote('');}}>Xem và xử lý</button></td></tr>)}</tbody></table></div>{!data.data.items.length&&<p>Không có liên kết phù hợp bộ lọc.</p>}</>}
   {data.data.total>data.data.page_size&&<nav aria-label="Phân trang liên kết"><button disabled={page<=1||action.busy} onClick={()=>setPage(page-1)}>Trước</button><span>Trang {page}/{Math.max(1,Math.ceil(data.data.total/data.data.page_size))}</span><button disabled={page*data.data.page_size>=data.data.total||action.busy} onClick={()=>setPage(page+1)}>Sau</button></nav>}
   {item&&<section><h3>{item.parent_name} — {item.student_name}</h3><p>{item.classroom_name} · {relationship(item.relationship)} · {statusLabel(item.status)}</p>{item.review_note&&<p>Nhận xét trước: {item.review_note}</p>}{item.self_review&&<p>Bạn đang xét duyệt liên kết của chính mình trong lớp được phân công. Thao tác được ghi vào nhật ký.</p>}{['PENDING','APPROVED'].includes(item.status)?<form onSubmit={e=>{e.preventDefault();void decide(item.status==='PENDING'?'APPROVED':'REVOKED');}}><label>Ghi chú xác minh<textarea value={note} onChange={e=>setNote(e.target.value)} required minLength={5} maxLength={2000}/></label><button disabled={action.busy||note.trim().length<5}>{item.status==='PENDING'?'Duyệt liên kết':'Thu hồi liên kết'}</button>{item.status==='PENDING'&&<button type="button" disabled={action.busy||note.trim().length<5} onClick={()=>void decide('REJECTED')}>Từ chối</button>}</form>:<p>Yêu cầu này đã được xử lý.</p>}<button onClick={()=>setSelected('')}>Đóng chi tiết</button></section>}
  </>}
 </WorkflowFrame>;
}
