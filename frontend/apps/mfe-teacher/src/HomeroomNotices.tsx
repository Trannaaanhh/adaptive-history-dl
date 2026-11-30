import {useEffect,useState,type FormEvent} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {relationship} from '../../mfe-portal/src/FamilyLearningReport';
import '../../shell/src/components/SchoolRolesWorkspace.css';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';

type Parent={id:string;full_name:string;relationship:string;email:string|null;phone_number:string|null};
type Room={id:string;name:string;school_year:string;students:{id:string;full_name:string;parents:Parent[]}[]};
type Preview={students:number;parents:number;email_recipients:number;without_email:number;email_ready:boolean};
type Notice={id:string;title:string;body:string;created_at:string;email_requested:boolean;email_status:Record<string,number>};
const labels:Record<string,string>={PENDING:'Chờ gửi',SENDING:'Đang gửi',ACCEPTED:'Nhà cung cấp đã tiếp nhận',FAILED:'Gửi thất bại',SKIPPED:'Không gửi',UNKNOWN:'Chưa xác định kết quả — cần kiểm tra'};
export default function HomeroomNotices({onNavigate,workspace}:Partial<RemoteAppProps>){
 const rooms=useData<Room[]>('/api/v1/homeroom/notices/recipients');
 const [roomId,setRoomId]=useState(()=>new URLSearchParams(location.search).get('classroomId')||''),[selected,setSelected]=useState<string[]>([]),[q,setQ]=useState('');
 const [title,setTitle]=useState(''),[body,setBody]=useState(''),[email,setEmail]=useState(false);
 const [preview,setPreview]=useState<Preview|null>(null),[requestId,setRequestId]=useState(()=>crypto.randomUUID());
 const action=useAction(),room=rooms.data?.find(r=>r.id===roomId)||rooms.data?.[0];
 const notices=useData<Notice[]>(room?`/api/v1/homeroom/notices?classroom_id=${room.id}`:null);
 const visible=room?.students.filter(s=>[s.full_name,...(s.parents||[]).map(p=>p.full_name)].some(name=>name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi'))))||[];
 const selectable=visible.filter(s=>s.parents?.length);
 const allSelected=selectable.length>0&&selectable.every(s=>selected.includes(s.id));
 function toggleVisible(checked:boolean){setSelected(ids=>checked?[...new Set([...ids,...selectable.map(s=>s.id)])]:ids.filter(id=>!selectable.some(s=>s.id===id)));}
 useEffect(()=>{setSelected([]);setPreview(null);setQ('');setRequestId(crypto.randomUUID());},[room?.id]);
 useEffect(()=>{setPreview(null);setRequestId(crypto.randomUUID());},[selected,title,body,email]);
 async function prepare(e:FormEvent){e.preventDefault();if(!room)return;await action.run(async()=>{
  setPreview(await apiFetch<Preview>('/api/v1/homeroom/notices/preview',{method:'POST',body:JSON.stringify({classroom_id:room.id,student_ids:selected})}));
 });}
 async function send(){if(!room||!preview)return;await action.run(async()=>{
  const result=await apiFetch<{already_saved?:boolean}>('/api/v1/homeroom/broadcast-notice',{method:'POST',body:JSON.stringify({classroom_id:room.id,student_ids:selected,title,body,email_requested:email,request_id:requestId})});
  action.setMessage(result.already_saved?'Thông báo đã được lưu trước đó, không gửi trùng.':'Đã lưu thông báo trên web.'+(email?' Email được xử lý qua hàng đợi; xem trạng thái bên dưới.':''));
  setPreview(null);setTitle('');setBody('');setSelected([]);notices.refresh();dispatchEvent(new Event('ah-notifications-changed'));
 });}
 return <WorkflowFrame role={workspace==='SUBJECT_TEACHER'?'TEACHER':workspace||'HOMEROOM_TEACHER'} title="Thông báo cho phụ huynh" onNavigate={onNavigate}>
 <p>Mỗi dòng chọn một học sinh; thông báo gửi cho tất cả phụ huynh đã được xác minh liên kết với học sinh đó. Thông báo luôn có trên web; email là tùy chọn.</p><Load {...rooms}/><Feedback {...action}/>
 {room?<><label>Lớp nhận thông báo<select disabled={action.busy} value={room.id} onChange={e=>setRoomId(e.target.value)}>{rooms.data?.map(r=><option key={r.id} value={r.id}>{r.name} · {r.school_year}</option>)}</select></label>
 <form onSubmit={prepare}><fieldset disabled={action.busy||!!preview}><legend>Chọn người nhận và soạn thông báo</legend><label>Tìm học sinh hoặc phụ huynh<input value={q} onChange={e=>setQ(e.target.value)}/></label>
 <div className="workflow-row"><button className="workflow-secondary" type="button" onClick={()=>toggleVisible(true)}>Chọn kết quả có phụ huynh ({selectable.length})</button><button className="workflow-secondary" type="button" onClick={()=>setSelected([])}>Bỏ chọn</button><strong>Đã chọn {selected.length}/{room.students.length} học sinh</strong></div>
 <div className="family-recipient-table workflow-scroll" role="region" aria-label="Bảng chọn học sinh và phụ huynh" tabIndex={0}><table><caption>Người nhận theo học sinh — chỉ liên kết đã được xác minh</caption><thead><tr>
  <th scope="col"><input type="checkbox" aria-label="Chọn tất cả kết quả có phụ huynh" checked={allSelected} ref={el=>{if(el)el.indeterminate=!allSelected&&selectable.some(s=>selected.includes(s.id));}} onChange={e=>toggleVisible(e.target.checked)}/></th><th scope="col">STT</th><th scope="col">Học sinh</th><th scope="col">Phụ huynh nhận thông báo</th><th scope="col">Kênh nhận</th><th scope="col">Thông tin gia đình</th>
 </tr></thead><tbody>{visible.map((s,i)=><tr key={s.id} className={selected.includes(s.id)?'is-selected':''}>
  <td><input type="checkbox" aria-label={'Chọn '+s.full_name} disabled={!s.parents?.length} checked={selected.includes(s.id)} onChange={e=>setSelected(ids=>e.target.checked?[...new Set([...ids,s.id])]:ids.filter(id=>id!==s.id))}/></td><td>{i+1}</td><th scope="row">{s.full_name}</th>
  <td>{s.parents?.map(p=>p.full_name).join(', ')||'Chưa có liên kết được duyệt'}</td><td>{s.parents?.length?`Website · ${s.parents.filter(p=>p.email).length}/${s.parents.length} có email`:'Chưa có người nhận'}</td>
  <td>{!!s.parents?.length&&<details><summary>Xem chi tiết</summary>{s.parents.map(p=><dl key={p.id}><dt>Họ tên phụ huynh</dt><dd>{p.full_name}</dd><dt>Quan hệ với học sinh</dt><dd>{relationship(p.relationship)}</dd><dt>Email</dt><dd>{p.email||'Chưa bổ sung'}</dd><dt>Điện thoại</dt><dd>{p.phone_number||'Chưa bổ sung'}</dd></dl>)}</details>}</td>
 </tr>)}</tbody></table></div>{visible.length===0&&<p>Không có học sinh hoặc phụ huynh phù hợp tìm kiếm.</p>}
 <label>Tiêu đề<input value={title} onChange={e=>setTitle(e.target.value)} required minLength={3} maxLength={200}/></label><label>Nội dung<textarea value={body} onChange={e=>setBody(e.target.value)} required minLength={5} maxLength={5000}/></label>
 <p>✓ Thông báo trên website</p><label><input type="checkbox" checked={email} onChange={e=>setEmail(e.target.checked)}/> Gửi thêm qua email</label>
 <button disabled={!selected.length}>Xem lại trước khi gửi</button></fieldset></form>
 {preview&&<section role="region" aria-label="Xác nhận gửi thông báo"><h3>Xác nhận người nhận — {room.name}</h3><p>{preview.students} học sinh · {preview.parents} phụ huynh có liên kết được duyệt.{email&&` Email: ${preview.email_recipients} địa chỉ, ${preview.without_email} phụ huynh chưa có email.`}</p>
 {email&&!preview.email_ready&&<p role="alert">Kênh email chưa được cấu hình. Thông báo web vẫn được lưu; email sẽ được ghi là không gửi.</p>}
 <strong>{title}</strong><p className="school-notice-body">{body}</p><button disabled={action.busy} onClick={()=>void send()}>Xác nhận gửi</button><button className="workflow-secondary" disabled={action.busy} onClick={()=>setPreview(null)}>Chỉnh sửa</button></section>}
 <section><h3>Thông báo đã gửi</h3><button className="workflow-secondary" disabled={action.busy} onClick={notices.refresh}>Cập nhật trạng thái</button><Load {...notices}/>{notices.data?.map(n=><details key={n.id}><summary>{n.title} · {new Date(n.created_at).toLocaleString('vi-VN')}</summary><p className="school-notice-body">{n.body}</p><p>Đã lưu trên web{n.email_requested?' · Có yêu cầu email':' · Không gửi email'}</p>{Object.entries(n.email_status).map(([status,count])=><p key={status}>{labels[status]||status}: {count}</p>)}</details>)}</section></>:!rooms.loading&&!rooms.error&&<p>Chưa có lớp được phân công cho vai trò đang chọn.</p>}
 </WorkflowFrame>;
}
