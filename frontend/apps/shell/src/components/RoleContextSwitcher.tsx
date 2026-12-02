import {useEffect,useState} from 'react';
import {apiFetch,tokenStorage} from '@adaptive-history/shared-types';
import {requestNavigation} from '../navigationGuard';
export type WorkspaceCode='STUDENT'|'SUBJECT_TEACHER'|'HOMEROOM_TEACHER'|'HEAD_OF_DEPARTMENT'|'PARENT'|'ADMIN';
export type WorkspaceRole={code:WorkspaceCode;label:string;features?:Record<string,boolean>;classrooms:{id:string;name:string}[]};
export const workspaceKey=()=>`ah_workspace:${tokenStorage.getUser()?.id||''}`;
export function selectedWorkspace():WorkspaceCode {
 const key=workspaceKey();
 const saved=localStorage.getItem(key);
 if(saved==='HOMEROOM_TEACHER'){
   localStorage.setItem(key,'SUBJECT_TEACHER');
   return 'SUBJECT_TEACHER';
 }
 if(saved&&saved!=='HEAD_OF_DEPARTMENT')return saved as WorkspaceCode;
 if(saved==='HEAD_OF_DEPARTMENT')localStorage.removeItem(key);
 const role=tokenStorage.getUser()?.role;
 return (role==='TEACHER'?'SUBJECT_TEACHER':role)||'STUDENT';
}
export default function RoleContextSwitcher({onRoles}:{onRoles?:(roles:WorkspaceRole[])=>void}){
 const[roles,setRoles]=useState<WorkspaceRole[]>([]),[active,setActive]=useState(selectedWorkspace),[error,setError]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{let live=true;apiFetch<{available_roles:WorkspaceRole[]}>('/api/v1/auth/my-roles').then(data=>{if(!live)return;const available=data.available_roles.filter(r=>r.code!=='HOMEROOM_TEACHER'&&r.code!=='HEAD_OF_DEPARTMENT').map(r=>r.code==='SUBJECT_TEACHER'?{...r,label:'Giáo viên'}:r);setRoles(available);onRoles?.(available);const current=selectedWorkspace();if(available.length&&!available.some(r=>r.code===current)){localStorage.setItem(workspaceKey(),available[0].code);dispatchEvent(new Event('ah-workspace-changed'));setActive(available[0].code);}setError('');}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[version,onRoles]);
 useEffect(()=>{const refresh=()=>setVersion(v=>v+1);addEventListener('focus',refresh);addEventListener('ah-permissions-changed',refresh);return()=>{removeEventListener('focus',refresh);removeEventListener('ah-permissions-changed',refresh);};},[]);
 async function change(role:string){if(!requestNavigation())return;setBusy(true);setError('');try{await apiFetch('/api/v1/auth/switch-role',{method:'POST',body:JSON.stringify({role})});localStorage.setItem(workspaceKey(),role);setActive(role as WorkspaceCode);dispatchEvent(new Event('ah-workspace-changed'));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="workspace-switcher">{roles.length>1?<label>Bạn đang làm việc với vai trò<select aria-label="Bạn đang làm việc với vai trò" value={active} disabled={busy} onChange={e=>void change(e.target.value)}>{roles.map(r=><option key={r.code} value={r.code}>{r.label}</option>)}</select></label>:<span>{roles[0]?.label||'Đang kiểm tra nhiệm vụ…'}</span>}<details className="workspace-role-tools"><summary>Tùy chọn vai trò</summary><button onClick={()=>setVersion(v=>v+1)}>Cập nhật quyền</button></details>{error&&<span role="alert">{error} <button onClick={()=>setVersion(v=>v+1)}>Kiểm tra lại quyền</button></span>}</div>;
}
