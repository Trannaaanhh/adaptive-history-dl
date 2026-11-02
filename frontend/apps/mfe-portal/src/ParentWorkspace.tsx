import {useEffect,useState,type FormEvent} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';
import SchoolList from '../../shell/src/components/SchoolList';
import {statusLabel} from '../../shell/src/components/SchoolContext';
import '../../shell/src/components/SchoolRolesWorkspace.css';
import LearningReport,{fields,type Report} from './FamilyLearningReport';
export default function ParentWorkspace({onNavigate}:Partial<RemoteAppProps>){
 const children=useData<any[]>('/api/v1/parent/children'),[selected,setSelected]=useState(()=>new URLSearchParams(location.search).get('studentId')||''),a=useAction();
 useEffect(()=>{const changed=()=>setSelected(new URLSearchParams(location.search).get('studentId')||'');addEventListener('ah-notification-navigation',changed);return()=>removeEventListener('ah-notification-navigation',changed);},[]);
 const approved=children.data?.filter(c=>c.status==='APPROVED')||[];const child=approved.find(c=>c.student_id===selected)||approved[0];
 const report=useData<Report>(child?`/api/v1/parent/child/${child.student_id}/mastery-report`:null),notices=useData<any[]>(child?`/api/v1/parent/child/${child.student_id}/notices`:null);
 return <WorkflowFrame role="PARENT" title="Đồng hành cùng con" onNavigate={onNavigate}><Feedback {...a}/><Load {...children}/><button onClick={()=>children.refresh()}>Kiểm tra yêu cầu liên kết</button>
 <section><h3>1. Liên kết với học sinh</h3><p>Nhận mã mời liên kết dùng một lần từ GVCN. Sau khi gửi, chờ GVCN xác minh quan hệ.</p>
 <form onSubmit={e=>{const f=fields(e);void a.run(async()=>{await apiFetch('/api/v1/parent/link-student',{method:'POST',body:JSON.stringify((()=>{const parts=f.invitation.trim().split('.');if(parts.length!==3)throw Error('Mã mời không đúng định dạng. Sao chép đầy đủ mã từ GVCN.');return {student_code:parts[0],classroom_id:parts[1],link_pin:parts[2],relationship:f.relationship};})())});a.setMessage('Đã gửi yêu cầu. Chờ GVCN xác minh.');children.refresh();});}}><div className="workflow-row"><label>Mã mời từ GVCN<input name="invitation" type="password" autoComplete="off" required maxLength={200} placeholder="Dán đầy đủ mã mời được gửi riêng"/></label><label>Quan hệ<select name="relationship"><option value="FATHER">Cha</option><option value="MOTHER">Mẹ</option><option value="GUARDIAN">Người giám hộ</option></select></label></div><button disabled={a.busy}>Gửi yêu cầu liên kết</button></form>
 {children.data?.map(c=><p key={c.id}>{c.full_name} · {c.classroom_name} · {statusLabel(c.status)} {c.review_note&&`— ${c.review_note}`}</p>)}</section>
 <section><h3>2. Theo dõi con đã được xác minh</h3>{child?<><label>Học sinh đang xem<select value={child.student_id} onChange={e=>setSelected(e.target.value)}>{approved.map(c=><option key={c.id} value={c.student_id}>{c.full_name} · {c.classroom_name}</option>)}</select></label><button onClick={()=>{report.refresh();notices.refresh();children.refresh();}}>Cập nhật báo cáo</button><Load {...report}/>{report.data&&<LearningReport report={report.data}/>}<h3>Thông báo từ GVCN</h3><Load {...notices}/>{notices.data?.length?notices.data.map(n=><article key={n.id}><h4>{n.title}</h4><p className="school-notice-body">{n.body}</p><small>{new Date(n.created_at).toLocaleString('vi-VN')}</small></article>):<p>Chưa có thông báo.</p>}</>:<p>Chưa có liên kết được duyệt. Bạn chưa được xem dữ liệu học sinh.</p>}</section>
 </WorkflowFrame>;
}
