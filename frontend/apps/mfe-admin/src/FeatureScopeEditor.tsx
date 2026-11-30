import {useEffect,useState} from 'react';
import {apiFetch} from '@adaptive-history/shared-types';
import {useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';

type Scope={kind:'SELF'|'CLASS'|'SYSTEM';classroom_id?:string;academic_year?:string;expires_at?:string};
type Feature={key:string;label:string;scope_types:string[];delegation_ready:boolean;eligible_roles:string[];restriction_reason:string};
type Policy={version:number;features:Feature[];rules:Record<string,Record<string,boolean>>};
type Options={users:{id:string;username:string;full_name:string;workspaces:{code:string;label:string}[]}[];classrooms:{id:string;name:string;academic_year:string}[]};

export default function FeatureScopeEditor({policy}:{policy:Policy}){
 const[search,setSearch]=useState(''),[query,setQuery]=useState(''),[user,setUser]=useState(''),[workspace,setWorkspace]=useState(''),[feature,setFeature]=useState('parent_link_review');
 const[scopes,setScopes]=useState<Scope[]>([]),[kind,setKind]=useState<Scope['kind']>('CLASS'),[room,setRoom]=useState(''),[expiry,setExpiry]=useState(''),[confirm,setConfirm]=useState(false);
 const options=useData<Options>('/api/v1/admin/role-permissions/scope-options?q='+encodeURIComponent(query));
 const url=user&&workspace&&feature?`/api/v1/admin/role-permissions/scopes/${user}/${workspace}/${feature}`:null;
 const saved=useData<{revision:number;scopes:Scope[]}>(url),action=useAction();
 const history=useData<{id:number;revision:number;actor_id:string;created_at:string;before_scopes:Scope[];after_scopes:Scope[]}[]>(url?url+'/history':null);
 useEffect(()=>{const timer=setTimeout(()=>setQuery(search),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{setScopes(saved.data?.scopes||[]);setConfirm(false);},[saved.data,url,policy.version]);
 const target=options.data?.users.find(u=>u.id===user),selected=policy.features.find(f=>f.key===feature);
 const dirty=JSON.stringify(scopes)!==JSON.stringify(saved.data?.scopes||[]);
 const enabled=!!policy.rules[workspace]?.[feature];
 const canGrant=!!workspace&&!!selected?.delegation_ready&&!!selected?.eligible_roles.includes(workspace);
 function add(){
  if(!canGrant||!enabled)return;
  const c=options.data?.classrooms.find(c=>c.id===room);if(kind==='CLASS'&&!c)return;
  const scope:Scope={kind,...(kind==='CLASS'&&c?{classroom_id:c.id,academic_year:c.academic_year}:{}),...(expiry?{expires_at:new Date(expiry).toISOString()}:{})};
  setScopes(old=>kind==='SYSTEM'?[scope]:[...old.filter(s=>s.kind!=='SYSTEM'&&(s.kind!==kind||s.classroom_id!==scope.classroom_id)),scope]);setConfirm(false);
 }
 return <section aria-label="Cấp phạm vi theo tài khoản"><h3>Phạm vi sử dụng của từng tài khoản</h3>
  <p>Chỉ cấp thêm phạm vi cho các chức năng được hỗ trợ. Chọn chức năng không cấp chéo để xem hoặc thu hồi phạm vi cũ; không thể cấp mới. Quyền gốc và phân công hiện có được giữ nguyên.</p>
  <label>Tìm tài khoản<input value={search} maxLength={200} onChange={e=>setSearch(e.target.value)} placeholder="Tên hoặc tài khoản"/></label><Load {...options}/>
  <div className="workflow-row"><label>Tài khoản<select value={user} disabled={action.busy} onChange={e=>{setUser(e.target.value);setWorkspace('');setConfirm(false);}}><option value="">Chọn tài khoản</option>{options.data?.users.map(u=><option key={u.id} value={u.id}>{u.full_name} ({u.username})</option>)}</select></label>
   <label>Không gian làm việc<select value={workspace} disabled={action.busy||!target} onChange={e=>{setWorkspace(e.target.value);setConfirm(false);}}><option value="">Chọn không gian làm việc</option>{target?.workspaces.map(r=><option key={r.code} value={r.code}>{r.label}</option>)}</select></label>
   <label>Chức năng<select value={feature} disabled={action.busy} onChange={e=>{setFeature(e.target.value);setKind((policy.features.find(f=>f.key===e.target.value)?.scope_types[0]||'CLASS') as Scope['kind']);setConfirm(false);}}>{policy.features.map(f=><option key={f.key} value={f.key} disabled={!workspace} style={f.delegation_ready&&f.eligible_roles.includes(workspace)?undefined:{color:'#8b8175'}}>{f.label}{workspace&&(!f.delegation_ready||!f.eligible_roles.includes(workspace))?' — Không cấp phạm vi chéo':''}</option>)}</select></label></div>
  <Load {...saved}/><Feedback {...action}/>
  {user&&workspace&&!enabled&&<p role="alert">Chức năng này chưa được bật cho không gian làm việc. Lưu bảng quyền trước khi cấp thêm phạm vi.</p>}
  {selected&&workspace&&!canGrant&&<p role="status">{selected.restriction_reason} Phần này chỉ cho xem và thu hồi phạm vi cũ.</p>}
  {saved.data&&<><div className="workflow-row"><label>Loại phạm vi<select value={kind} disabled={action.busy||!canGrant} onChange={e=>{setKind(e.target.value as Scope['kind']);setConfirm(false);}}>{selected?.scope_types.map(k=><option key={k} value={k}>{k==='CLASS'?'Lớp và năm học':k==='SELF'?'Dữ liệu của bản thân':'Toàn hệ thống (cấp riêng)'}</option>)}</select></label>
   {kind==='CLASS'&&<label>Lớp — năm học<select value={room} disabled={action.busy||!canGrant} onChange={e=>setRoom(e.target.value)}><option value="">Chọn lớp</option>{options.data?.classrooms.map(c=><option key={c.id} value={c.id}>{c.name} · {c.academic_year}</option>)}</select></label>}
   <label>Hết hạn (không bắt buộc)<input type="datetime-local" disabled={action.busy||!canGrant} value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
   <button type="button" disabled={action.busy||!enabled||!canGrant||(kind==='CLASS'&&!room)} onClick={add}>Thêm phạm vi vào bản nháp</button></div>
   {kind==='SYSTEM'&&<p role="alert">Phạm vi toàn hệ thống áp dụng cho dữ liệu của chức năng được cấp. Chỉ quản trị viên có quyền sửa bảng phân quyền và cấp vai trò quản trị viên.</p>}
   {!canGrant&&scopes.length>0&&<button type="button" disabled={action.busy} onClick={()=>{setScopes([]);setConfirm(false);}}>Thu hồi tất cả phạm vi cũ</button>}
   <ul>{scopes.map((s,i)=><li key={s.kind+String(s.classroom_id)}>{s.kind==='CLASS'?`${options.data?.classrooms.find(c=>c.id===s.classroom_id)?.name||s.classroom_id} · ${s.academic_year}`:s.kind}{s.expires_at&&` · Hết hạn ${new Date(s.expires_at).toLocaleString('vi-VN')}`} <button type="button" disabled={action.busy} onClick={()=>{setScopes(scopes.filter((_,j)=>j!==i));setConfirm(false);}}>Thu hồi trong bản nháp</button></li>)}</ul>
   {!scopes.length&&<p>Không có phạm vi cấp riêng; chỉ giữ quyền gốc theo phân công hiện có.</p>}
   <button disabled={!dirty||action.busy||saved.loading||(!canGrant&&scopes.length>0)} onClick={()=>setConfirm(true)}>Xem lại phạm vi</button>
   {confirm&&<div role="region" aria-label="Xác nhận cấp phạm vi"><p>Xác nhận thay phạm vi của {target?.full_name} — {workspace} — {selected?.label}: {scopes.length} phạm vi. Các mục đã bỏ sẽ bị thu hồi.</p><button disabled={action.busy||saved.loading} onClick={()=>void action.run(async()=>{if(!url||!saved.data)return;await apiFetch(url,{method:'PUT',body:JSON.stringify({revision:saved.data.revision,scopes})});setConfirm(false);saved.refresh();history.refresh();dispatchEvent(new Event('ah-permissions-changed'));action.setMessage('Đã lưu phạm vi. Quyền gốc của tài khoản không thay đổi.');})}>Xác nhận lưu phạm vi</button><button disabled={action.busy} onClick={()=>setConfirm(false)}>Quay lại</button></div>}
   <h4>Lịch sử cấp và thu hồi phạm vi</h4><Load {...history}/>{history.data?.map(h=><details key={h.id}><summary>Phiên bản {h.revision} · {new Date(h.created_at).toLocaleString('vi-VN')} · {h.before_scopes.length} → {h.after_scopes.length} phạm vi</summary><p>Người xử lý: {h.actor_id}</p><pre>{JSON.stringify({truoc:h.before_scopes,sau:h.after_scopes},null,2)}</pre></details>)}
  </>}
 </section>;
}
