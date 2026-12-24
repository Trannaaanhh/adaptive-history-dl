import SchoolList from '../../shell/src/components/SchoolList';
import {statusLabel} from '../../shell/src/components/SchoolContext';
import {useEffect,useState} from 'react';
import ListPagination from '../../shell/src/components/ListPagination';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';
const serviceNames: Record<string,string> = {postgres:'Cơ sở dữ liệu PostgreSQL',redis:'Bộ nhớ đệm Redis',ai_engine:'Dịch vụ trí tuệ nhân tạo'};
const reviewTypes: Record<string,string> = {DOCUMENT:'Tài liệu',QUESTION:'Câu hỏi',VISUAL_ASSET:'Ảnh tư liệu',CAMPAIGN:'Mốc sự kiện'};
const auditActions: Record<string,string> = {GET:'Xem dữ liệu',POST:'Gửi dữ liệu',PUT:'Cập nhật',PATCH:'Cập nhật một phần',DELETE:'Xóa'};
const modelFields: Record<string,string> = {
 model_version:'Phiên bản mô hình',best_val_auc:'AUC tốt nhất trên tập xác thực',
 best_val_acc:'Độ chính xác tốt nhất trên tập xác thực',epoch:'Vòng huấn luyện',num_concepts:'Số chủ đề',embed_dim:'Số chiều biểu diễn',
 architecture:'Kiến trúc mô hình',architecture_version:'Phiên bản kiến trúc',weights_file:'Tệp trọng số',weights_sha256:'Mã kiểm tra tệp trọng số',dataset_sha256:'Mã kiểm tra bộ dữ liệu',split_sha256:'Mã kiểm tra cách chia dữ liệu',git_commit:'Mã phiên bản nguồn',seed:'Giá trị khởi tạo ngẫu nhiên',dataset_card:'Thông tin bộ dữ liệu',dataset_card_sha256:'Mã kiểm tra thông tin bộ dữ liệu',baseline_checkpoint_sha256:'Mã kiểm tra mô hình đối chứng',test_metrics:'Kết quả kiểm thử',baseline_test_metrics:'Kết quả kiểm thử mô hình đối chứng',auc:'AUC',accuracy:'Độ chính xác',loss:'Hàm mất mát',
};
function ModelDetails({data}:{data:Record<string,unknown>}) {
 return <dl>{Object.entries(data).filter(([,value])=>value!=null).map(([key,value])=>
  <div key={key}><dt>{modelFields[key] ?? 'Thông số bổ sung'}</dt><dd>{typeof value==='object'&&!Array.isArray(value)
   ? <ModelDetails data={value as Record<string,unknown>}/>
   : key==='architecture' && String(value).startsWith('SAKT + GKT')
     ? 'Theo dõi kiến thức bằng cơ chế chú ý và đồ thị (SAKT + GKT)'
     : typeof value==='number' ? value.toLocaleString('vi-VN',{maximumFractionDigits:6}) : String(value)}</dd></div>
 )}</dl>;
}
export default function LiveAdminPage({onNavigate,view='users',canReview=false,nativeAdmin=false}:Pick<RemoteAppProps,'onNavigate'>&{view?:string;canReview?:boolean;nativeAdmin?:boolean}){return <WorkflowFrame role="ADMIN" title={view==='users'?'Tài khoản và phân quyền':view==='audit'?'Nhật ký hệ thống':view==='guardrails'?'Danh mục quy tắc kiểm duyệt':'Giám sát dịch vụ'} onNavigate={onNavigate}>{view==='users'?<><Users nativeAdmin={nativeAdmin}/></>:view==='audit'?<Audit canReview={canReview}/>:view==='guardrails'?<Rules/>:<Monitor/>}</WorkflowFrame>;}
type ManagedUser={id:string;full_name:string;email:string|null;username:string;role:string;status:string};
function Users({nativeAdmin}:{nativeAdmin:boolean}){
 const[filters,setFilters]=useState({search:'',role:'ALL',status:'ALL',page:1});
 const[query,setQuery]=useState(filters);
 useEffect(()=>{
  const timer=setTimeout(()=>setQuery(filters),filters.search!==query.search?300:0);
  return()=>clearTimeout(timer);
 },[filters]);
 const params=new URLSearchParams({
  limit:'7',skip:String((query.page-1)*6),search:query.search,
  role:query.role,user_status:query.status
 });
 const users=useData<ManagedUser[]>('/api/v1/admin/users?'+params),action=useAction();
 const items=users.data?.slice(0,6)||[];
 const pending=users.loading||filters!==query;
 useEffect(()=>{
  if(!users.loading&&!users.error&&filters===query&&users.data?.length===0&&query.page>1)
   setFilters(old=>({...old,page:old.page-1}));
 },[users.loading,users.error,users.data,filters,query]);
 const editFilter=(name:'search'|'role'|'status',value:string)=>setFilters(old=>({...old,[name]:value,page:1}));
 return <>
  <Feedback {...action}/>
  <div className="workflow-row">
   <label>Tìm tài khoản<input type="search" value={filters.search}
    placeholder="Họ tên, email hoặc tên đăng nhập"
    onChange={e=>editFilter('search',e.target.value)}/></label>
   <label>Vai trò<select value={filters.role} onChange={e=>editFilter('role',e.target.value)}>
    <option value="ALL">Tất cả</option>
    {['STUDENT','TEACHER','ADMIN'].map(role=><option key={role} value={role}>{statusLabel(role)}</option>)}
   </select></label>
   <label>Trạng thái<select value={filters.status} onChange={e=>editFilter('status',e.target.value)}>
    <option value="ALL">Tất cả</option>
    {['ACTIVE','LOCKED','INACTIVE'].map(state=><option key={state} value={state}>{statusLabel(state)}</option>)}
   </select></label>
  </div>
  <Load {...users}/>
  {filters!==query&&<p role="status">Đang tìm tài khoản…</p>}
  {!pending&&!users.error&&users.data&&<>
   <SchoolList items={items} label="Tài khoản" pagination={false} showFilters={false}
    numberOffset={(query.page-1)*6}
    text={u=>[u.full_name,u.email,u.username].filter(Boolean).join(' ')}
    columns={[
     {heading:'Họ và tên',cell:u=><strong>{u.full_name}</strong>},
     {heading:'Tên đăng nhập',cell:u=>u.username},
     {heading:'Email',cell:u=>u.email||'Chưa có email'},
     {heading:'Vai trò',cell:u=>statusLabel(u.role)},
     {heading:'Trạng thái',cell:u=>statusLabel(u.status)}
    ]}
    render={u=><article key={u.id}>
     <h3>{u.full_name}</h3><p>{u.username} · {u.email||'Chưa có email'}</p>
     {nativeAdmin&&['STUDENT','TEACHER','ADMIN'].includes(u.role)?
      <form key={u.role+u.status} onSubmit={e=>{
       e.preventDefault();
       const values=new FormData(e.currentTarget);
       void action.run(async()=>{
        await apiFetch('/api/v1/admin/users/'+u.id+'/role',{
         method:'PUT',body:JSON.stringify({role:values.get('role'),status:values.get('status')})
        });
        users.refresh();
        action.setMessage('Đã lưu tài khoản.');
       });
      }}>
       <label>Vai trò<select name="role" defaultValue={u.role} disabled={action.busy}>
        {['STUDENT','TEACHER','ADMIN'].map(role=><option key={role} value={role}>{statusLabel(role)}</option>)}
       </select></label>
       <label>Trạng thái<select name="status" defaultValue={u.status} disabled={action.busy}>
        {!['ACTIVE','LOCKED','INACTIVE'].includes(u.status)&&<option value={u.status}>{statusLabel(u.status)}</option>}
        {['ACTIVE','LOCKED','INACTIVE'].map(state=><option key={state} value={state}>{statusLabel(state)}</option>)}
       </select></label>
       <button disabled={action.busy}>Lưu tài khoản</button>
      </form>:
      <button disabled={action.busy} onClick={()=>void action.run(async()=>{
       await apiFetch('/api/v1/admin/users/'+u.id+'/toggle-status',{method:'POST'});
       users.refresh();action.setMessage('Đã lưu trạng thái tài khoản.');
      })}>{u.status==='ACTIVE'?'Khóa tài khoản':'Mở khóa tài khoản'}</button>
     }
    </article>}/>
   <ListPagination page={query.page} hasMore={(users.data?.length||0)>6}
    label="tài khoản" disabled={pending||action.busy} onChange={page=>setFilters(old=>({...old,page}))}/>
  </>}
 </>;
}
function Audit({canReview}:{canReview:boolean}){const logs=useData<{id:string;action:string;endpoint:string;ip_address:string|null;response_time_ms:number;status_code:number;created_at:string}[]>('/api/v1/admin/audit-logs?limit=200'),reviews=useData<{id:string;entity_type:string;entity_id:string;decision:string;note:string;reviewer_id:string;created_at:string}[]>(canReview?'/api/v1/admin/content-reviews':null);return <><button onClick={()=>{logs.refresh();reviews.refresh();}}>Tải lại nhật ký</button>{canReview&&<section><h3>Quyết định duyệt học liệu</h3><Load {...reviews}/>{reviews.data?.length===0&&<p>Chưa có quyết định duyệt.</p>}{reviews.data?.map(r=><article key={r.id}><strong>{reviewTypes[r.entity_type.toUpperCase()] ?? 'Học liệu'} · {statusLabel(r.decision)}</strong><p>{r.note}</p><small>{r.entity_id} · Người duyệt: {r.reviewer_id} · {new Date(r.created_at).toLocaleString('vi-VN')}</small></article>)}</section>}<section><h3>Nhật ký API được ghi nhận</h3><Load {...logs}/>{logs.data?.length===0&&<p>Chưa có bản ghi nhật ký API.</p>}{logs.data?.map(l=><article key={l.id}>{new Date(l.created_at).toLocaleString('vi-VN')} · {auditActions[l.action] ?? 'Thao tác hệ thống'} · {l.endpoint} · HTTP {l.status_code} · {l.response_time_ms} ms · IP {l.ip_address||'chưa ghi nhận'}</article>)}</section></>;}
function Rules(){const rules=useData<{id:string;rule_name:string;category:string;canonical_source:string|null;is_active:boolean}[]>('/api/v1/admin/guardrails');return <><p>Đây là danh mục quy tắc đang lưu. Tính chính xác lịch sử vẫn cần giáo viên và quản trị viên đối chiếu nguồn; hệ thống chưa cung cấp kiểm chứng tự động đầy đủ.</p><Load {...rules}/>{rules.data?.length===0&&<p>Chưa có quy tắc được khai báo trong cơ sở dữ liệu. Đây là danh mục tham chiếu của quản trị viên, không phải bộ kiểm duyệt AI đang tự hoạt động. Việc duyệt học liệu vẫn do giáo viên và quản trị viên đối chiếu nguồn.</p>}{rules.data?.map(r=><article key={r.id}><h3>{r.rule_name}</h3><p>{r.category} · Trạng thái khai báo: {r.is_active?'bật':'tắt'}</p><p>Nguồn khai báo: {r.canonical_source||'chưa có'}</p></article>)}</>;}
function Monitor(){const stats=useData<{status:string;total_users:number;total_questions:number;total_cat_sessions:number;api_latency_ms:number;active_services:Record<string,string>;model_metadata:Record<string,unknown>|null}>('/api/v1/admin/system-stats');return <><button onClick={stats.refresh}>Kiểm tra lại dịch vụ</button><Load {...stats}/>{stats.data&&<><section><h3>{statusLabel(stats.data.status)}</h3>{Object.entries(stats.data.active_services).map(([k,v])=><p key={k}>{serviceNames[k] ?? 'Dịch vụ hệ thống'}: {statusLabel(v)}</p>)}<p>Thời gian truy vấn kiểm tra: {stats.data.api_latency_ms} ms</p><p>{stats.data.total_users} tài khoản · {stats.data.total_questions} câu hỏi trong cơ sở dữ liệu · {stats.data.total_cat_sessions} phiên kiểm tra thích ứng</p><p>Số câu trong cơ sở dữ liệu bao gồm cả câu đang chờ duyệt.</p></section><section><h3>Thông tin mô hình đang sử dụng</h3><p>Mô hình đang ở chế độ thử nghiệm. Các số liệu dưới đây được lưu cùng mô hình. Kết quả cần được kiểm chứng độc lập.</p>{stats.data.model_metadata ? <ModelDetails data={stats.data.model_metadata}/> : <p>Chưa đọc được thông tin mô hình.</p>}</section></>}</>;}
