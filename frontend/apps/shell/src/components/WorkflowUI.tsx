import NotificationFocus from './NotificationFocus';
import {BookField} from './CatalogFields';
import {SchoolClassSelector} from './SchoolContext';
import './SchoolWorkspace.css';
import {useEffect,useState,type ReactNode} from 'react';
import {apiFetch,tokenStorage,type RemoteAppProps} from '@adaptive-history/shared-types';
import {HistoryMasthead,HistoryNavigation,HistoryFooter,historySurface,roleMenus} from './HistoryChrome';

import './WorkflowUI.css';
import {selectedWorkspace} from './RoleContextSwitcher';

export function useData<T>(url:string|null){
 const user=tokenStorage.getUser();
 const identity=JSON.stringify([user?.id,localStorage.getItem('ah_workspace:'+user?.id),url]);
 const[state,setState]=useState<{identity:string;data:T|null;error:string;loading:boolean}>({identity,data:null,error:'',loading:Boolean(url)}),[version,setVersion]=useState(0);
 useEffect(()=>{
  if(!url){setState({identity,data:null,error:'',loading:false});return;}
  let active=true;const controller=new AbortController();
  setState(old=>({identity,data:old.identity===identity?old.data:null,error:'',loading:true}));
  apiFetch<T>(url,{signal:controller.signal}).then(data=>{if(active)setState({identity,data,error:'',loading:false});}).catch(e=>{if(active)setState(old=>({...old,data:[401,403,404].includes(e.status)?null:old.data,error:e.message,loading:false}));});
  return()=>{active=false;controller.abort();};
 },[identity,version]);
 const current=state.identity===identity?state:{data:null,error:'',loading:Boolean(url)};
 return {data:current.data,error:current.error,loading:current.loading,refresh:()=>setVersion(v=>v+1)};
}
export function Load({loading,error,refresh}:{loading:boolean;error:string;refresh:()=>void}){return <>{loading&&<p role="status">Đang tải dữ liệu…</p>}{error&&<p role="alert">{error} <button onClick={refresh}>Thử lại</button></p>}</>;}
export function useAction(){const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');return{busy,message,error,setMessage,run:async(action:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Không thực hiện được');}finally{setBusy(false);}}};}
export function Feedback({busy,error,message}:{busy:boolean;error:string;message:string}){return <>{busy&&<p role="status">Đang xử lý…</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</>;}
export function WorkflowFrame({role,title,onNavigate,children}:{role:keyof typeof roleMenus;title:string;onNavigate?:RemoteAppProps['onNavigate'];children:ReactNode}){
 const active=selectedWorkspace();
 if(tokenStorage.getUser()&&active in roleMenus)role=active==='SUBJECT_TEACHER'?'TEACHER':active as keyof typeof roleMenus;
 return <div className="history-home workflow" data-workspace={role} style={historySurface}><a className="history-skip" href="#workspace-content">Bỏ qua điều hướng</a><div className="history-home__ornament history-home__ornament--left" aria-hidden="true"/><div className="history-home__ornament history-home__ornament--right" aria-hidden="true"/><HistoryMasthead/><HistoryNavigation key={title} role={role} onNavigate={onNavigate}/><SchoolClassSelector role={role}/><main id="workspace-content" className="workflow-content"><NotificationFocus/><p className="history-breadcrumb">Trang chủ / Không gian làm việc</p><h2>{title}</h2>{children}</main><HistoryFooter/></div>;
}
export function Scope({grade,book,onGrade,onBook}:{grade:number;book:string;onGrade:(n:number)=>void;onBook:(s:string)=>void}){useEffect(()=>{localStorage.setItem('ah_learning_scope:'+tokenStorage.getUser()?.id,JSON.stringify({grade,textbook:book}));},[grade,book]);return <div className="workflow-row"><label>Khối lớp<select value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Bộ sách<BookField value={book} onChange={onBook}/></label></div>;}
