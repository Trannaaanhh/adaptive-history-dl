import {useEffect,useState} from 'react';
import {apiFetch,tokenStorage} from '@adaptive-history/shared-types';
import {requestNavigation} from '../navigationGuard';
export type WorkspaceCode='STUDENT'|'SUBJECT_TEACHER'|'HOMEROOM_TEACHER'|'HEAD_OF_DEPARTMENT'|'PARENT'|'ADMIN';
export type WorkspaceRole={code:WorkspaceCode;label:string;features?:Record<string,boolean>;classrooms:{id:string;name:string}[]};
export const workspaceKey=()=>`ah_workspace:${tokenStorage.getUser()?.id||''}`;
export function selectedWorkspace():WorkspaceCode{return (localStorage.getItem(workspaceKey())||({TEACHER:'SUBJECT_TEACHER'}[tokenStorage.getUser()?.role as string]||tokenStorage.getUser()?.role)||'STUDENT') as WorkspaceCode;}
export default function RoleContextSwitcher({onRoles}:{onRoles?:(roles:WorkspaceRole[])=>void}){
 const[roles,setRoles]=useState<WorkspaceRole[]>([]),[active,setActive]=useState(selectedWorkspace),[error,setError]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{let live=true;apiFetch<{available_roles:WorkspaceRole[]}>('/api/v1/auth/my-roles').then(data=>{if(!live)return;setRoles(data.available_roles);onRoles?.(data.available_roles);const current=selectedWorkspace();if(!data.available_roles.some(r=>r.code===current)){localStorage.setItem(workspaceKey(),data.available_roles[0].code);dispatchEvent(new Event('ah-workspace-changed'));setActive(data.available_roles[0].code);}setError('');}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[version,onRoles]);
 useEffect(()=>{const refresh=()=>setVersion(v=>v+1);addEventListener('focus',refresh);addEventListener('ah-permissions-changed',refresh);return()=>{removeEventListener('focus',refresh);removeEventListener('ah-permissions-changed',refresh);};},[]);
 async function change(role:string){if(!requestNavigation())return;setBusy(true);setError('');try{await apiFetch('/api/v1/auth/switch-role',{method:'POST',body:JSON.stringify({role})});localStorage.setItem(workspaceKey(),role);setActive(role as WorkspaceCode);dispatchEvent(new Event('ah-workspace-changed'));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="workspace-switcher">{roles.length>1?<label>Không gian làm việc<select aria-label="Không gian làm việc" value={active} disabled={busy} onChange={e=>void change(e.target.value)}>{roles.map(r=><option key={r.code} value={r.code}>{r.label}{r.classrooms.length?' · '+r.classrooms.map(c=>c.name).join(', '):''}</option>)}</select></label>:<span>{roles[0]?.label||'Đang kiểm tra nhiệm vụ…'}</span>}<button onClick={()=>setVersion(v=>v+1)}>Kiểm tra nhiệm vụ</button>{error&&<span role="alert">{error} <button onClick={()=>setVersion(v=>v+1)}>Kiểm tra lại quyền</button></span>}</div>;
}
