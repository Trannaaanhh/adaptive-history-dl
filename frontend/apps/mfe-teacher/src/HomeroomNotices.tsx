import {useEffect,useState,type FormEvent} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';

type Room={id:string;name:string;school_year:string;students:{id:string;full_name:string}[]};
type Preview={students:number;parents:number;email_recipients:number;without_email:number;email_ready:boolean};
type Notice={id:string;title:string;body:string;created_at:string;email_requested:boolean;email_status:Record<string,number>};
const labels:Record<string,string>={PENDING:'Chờ gửi',SENDING:'Đang gửi',ACCEPTED:'Nhà cung cấp đã tiếp nhận',FAILED:'Gửi thất bại',SKIPPED:'Không gửi',UNKNOWN:'Chưa xác định kết quả — cần kiểm tra'};
export default function HomeroomNotices({onNavigate}:Partial<RemoteAppProps>){
 const rooms=useData<Room[]>('/api/v1/homeroom/notices/recipients');
 const [roomId,setRoomId]=useState(''),[selected,setSelected]=useState<string[]>([]),[q,setQ]=useState('');
 const [title,setTitle]=useState(''),[body,setBody]=useState(''),[email,setEmail]=useState(false);
 const [preview,setPreview]=useState<Preview|null>(null),[requestId,setRequestId]=useState(()=>crypto.randomUUID());
 const action=useAction(),room=rooms.data?.find(r=>r.id===roomId)||rooms.data?.[0];
 const notices=useData<Notice[]>(room?`/api/v1/homeroom/notices?classroom_id=${room.id}`:null);
 const visible=room?.students.filter(s=>s.full_name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi')))||[];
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
 return <WorkflowFrame role="HOMEROOM_TEACHER" title="Thông báo cho phụ huynh" onNavigate={onNavigate}>
 <p>Chọn học sinh để gửi cho những phụ huynh đã được xác minh liên kết. Thông báo luôn có trên web; email là tùy chọn.</p><Load {...rooms}/><Feedback {...action}/>
 {room?<><label>Lớp chủ nhiệm<select disabled={action.busy} value={room.id} onChange={e=>setRoomId(e.target.value)}>{rooms.data?.map(r=><option key={r.id} value={r.id}>{r.name} · {r.school_year}</option>)}</select></label>
 <form onSubmit={prepare}><fieldset disabled={action.busy||!!preview}><legend>1. Chọn người nhận</legend><label>Tìm học sinh<input value={q} onChange={e=>setQ(e.target.value)}/></label>
 <div className="workflow-row"><button type="button" onClick={()=>setSelected(ids=>[...new Set([...ids,...visible.map(s=>s.id)])])}>Chọn kết quả đang lọc ({visible.length})</button><button type="button" onClick={()=>setSelected([])}>Bỏ chọn</button><strong>Đã chọn {selected.length}/{room.students.length} học sinh</strong></div>
 <div className="family-recipient-list">{visible.map(s=><label key={s.id}><input type="checkbox" checked={selected.includes(s.id)} onChange={e=>setSelected(ids=>e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{s.full_name}</label>)}</div>
 <label>Tiêu đề<input value={title} onChange={e=>setTitle(e.target.value)} required minLength={3} maxLength={200}/></label><label>Nội dung<textarea value={body} onChange={e=>setBody(e.target.value)} required minLength={5} maxLength={5000}/></label>
 <p>✓ Thông báo trên website</p><label><input type="checkbox" checked={email} onChange={e=>setEmail(e.target.checked)}/> Gửi thêm qua email</label>
 <button disabled={!selected.length}>Xem lại trước khi gửi</button></fieldset></form>
 {preview&&<section role="region" aria-label="Xác nhận gửi thông báo"><h3>Xác nhận người nhận — {room.name}</h3><p>{preview.students} học sinh · {preview.parents} phụ huynh có liên kết được duyệt.{email&&` Email: ${preview.email_recipients} địa chỉ, ${preview.without_email} phụ huynh chưa có email.`}</p>
 {email&&!preview.email_ready&&<p role="alert">Kênh email chưa được cấu hình. Thông báo web vẫn được lưu; email sẽ được ghi là không gửi.</p>}
 <strong>{title}</strong><p className="school-notice-body">{body}</p><button disabled={action.busy} onClick={()=>void send()}>Xác nhận gửi</button><button disabled={action.busy} onClick={()=>setPreview(null)}>Chỉnh sửa</button></section>}
 <section><h3>Thông báo đã gửi</h3><button disabled={action.busy} onClick={notices.refresh}>Cập nhật trạng thái</button><Load {...notices}/>{notices.data?.map(n=><details key={n.id}><summary>{n.title} · {new Date(n.created_at).toLocaleString('vi-VN')}</summary><p className="school-notice-body">{n.body}</p><p>Đã lưu trên web{n.email_requested?' · Có yêu cầu email':' · Không gửi email'}</p>{Object.entries(n.email_status).map(([status,count])=><p key={status}>{labels[status]||status}: {count}</p>)}</details>)}</section></>:!rooms.loading&&!rooms.error&&<p>Chưa có lớp chủ nhiệm được phân công.</p>}
 </WorkflowFrame>;
}
