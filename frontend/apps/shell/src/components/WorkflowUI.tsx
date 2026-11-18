import NotificationFocus from './NotificationFocus';
import {BookField} from './CatalogFields';
import {SchoolClassSelector} from './SchoolContext';
import './SchoolWorkspace.css';
import {useEffect,useState,useContext,createContext,type ReactNode} from 'react';
import {apiFetch,tokenStorage,type RemoteAppProps} from '@adaptive-history/shared-types';
import {HistoryMasthead,HistoryNavigation,HistoryFooter,historySurface,roleMenus,HistoryRouteContext} from './HistoryChrome';

import './WorkflowUI.css';
import {navigationItem,navigationGroups,workspaceLabels,type NavigationRole} from './workspaceNavigation';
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
export function Load({loading,error,refresh}:{loading:boolean;error:string;refresh:()=>void}){return <>{loading&&<p className="workspace-loading" role="status">Đang tải dữ liệu, vui lòng chờ…</p>}{error&&<div role="alert"><p>Chưa cập nhật được dữ liệu. Bạn có thể thử tải lại.</p><details><summary>Xem chi tiết lỗi</summary><p>{error}</p></details><button onClick={refresh}>Tải lại dữ liệu</button></div>}</>;}
export function useAction(){const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');return{busy,message,error,setMessage,run:async(action:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Không thực hiện được');}finally{setBusy(false);}}};}
export function Feedback({busy,error,message}:{busy:boolean;error:string;message:string}){return <>{busy&&<p role="status">Đang xử lý…</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</>;}
const WorkspaceAccess=createContext<{role:NavigationRole;features?:Record<string,boolean>}>({role:'STUDENT'});
export function WorkflowFrame({role,title,onNavigate,children}:{role:keyof typeof roleMenus;title:string;onNavigate?:RemoteAppProps['onNavigate'];children:ReactNode}){
 const active=selectedWorkspace();
 const raw=useContext(HistoryRouteContext);
 const [features,setFeatures]=useState<Record<string,boolean>>();
 const actualRole=active==='SUBJECT_TEACHER'?'TEACHER':active;
 if(tokenStorage.getUser()&&actualRole in roleMenus)role=actualRole as keyof typeof roleMenus;
 const entry=navigationItem(role,raw);
 const start=role==='TEACHER'?'today':'dashboard';
 return <div className="history-home workflow" data-workspace={role} style={historySurface}><a className="history-skip" href="#workspace-content">Bỏ qua điều hướng</a><div className="history-home__ornament history-home__ornament--left" aria-hidden="true"/><div className="history-home__ornament history-home__ornament--right" aria-hidden="true"/><HistoryMasthead/><HistoryNavigation role={role} onNavigate={onNavigate} onFeatures={setFeatures}/><SchoolClassSelector role={role}/><main id="workspace-content" className="workflow-content"><NotificationFocus/><p className="history-breadcrumb">{workspaceLabels[role]} / {entry?.label||title}</p><h2>{entry?.label||title}</h2>{entry&&<p className="workspace-purpose">{entry.description}</p>}{raw!==start&&raw!=='dashboard'&&<button className="workspace-back" onClick={()=>onNavigate?.(start)}> Về việc cần làm</button>}<WorkspaceAccess.Provider value={{role,features}}>{children}</WorkspaceAccess.Provider><details className="workspace-help"><summary>Trợ giúp sử dụng</summary><p>Chọn đúng vai trò và lớp hoặc con đang xem ở phía trên. Đánh dấu đã đọc thông báo không có nghĩa là đã hoàn thành nhiệm vụ.</p><ul>{navigationGroups(role,features).flatMap(g=>g.items).map(i=><li key={i.tab}><button onClick={()=>onNavigate?.(i.tab)}>{i.label}</button> — {i.description}</li>)}</ul></details></main><HistoryFooter/></div>;
}
export function Scope({grade,book,onGrade,onBook}:{grade:number;book:string;onGrade:(n:number)=>void;onBook:(s:string)=>void}){useEffect(()=>{localStorage.setItem('ah_learning_scope:'+tokenStorage.getUser()?.id,JSON.stringify({grade,textbook:book}));},[grade,book]);return <div className="workflow-row"><label>Khối lớp<select value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Bộ sách<BookField value={book} onChange={onBook}/></label></div>;}

export type StartStep={label:string;done:boolean|null;tab:string};
export function GettingStarted({steps,onNavigate}:{steps:StartStep[];onNavigate?:RemoteAppProps['onNavigate']}){
 const access=useContext(WorkspaceAccess);
 const allowed=(tab:string)=>{const i=navigationItem(access.role,tab);return !!i&&(!i.feature||access.features?.[i.feature]===true);};
 const key='ah_start_help:v1:'+tokenStorage.getUser()?.id+':'+selectedWorkspace();
 const read=()=>{try{return localStorage.getItem(key)!=='closed';}catch{return true;}};
 const [open,setOpen]=useState(read);
 useEffect(()=>setOpen(read()),[key]);
 return <details className="workspace-start" open={open}><summary onClick={e=>{e.preventDefault();const next=!open;setOpen(next);try{localStorage.setItem(key,next?'open':'closed');}catch{/* Private browsing may disable storage. */}}}>Bắt đầu sử dụng</summary><ol>{steps.map(step=><li key={step.label}><span>{step.done===null?'Chưa kiểm tra':step.done?'✓ Đã sẵn sàng':'Cần thực hiện'}</span><button disabled={!allowed(step.tab)} onClick={()=>onNavigate?.(step.tab)}>{step.label}</button></li>)}</ol></details>;
}
export function TaskOverview({priority,ongoing,other}:{priority:ReactNode;ongoing:ReactNode;other?:ReactNode}){return <><div className="workspace-task-overview"><section><p className="workspace-kicker">Cần làm trước</p>{priority}</section><section><p className="workspace-kicker">Đang thực hiện</p>{ongoing}</section></div>{other&&<section className="workspace-other"><h3>Các việc khác</h3>{other}</section>}</>;}

export function WorkspaceAction({tab,onNavigate,onClick,children,disabled=false}:{tab:string;onNavigate?:RemoteAppProps['onNavigate'];onClick?:()=>void;children:ReactNode;disabled?:boolean}){const {role,features}=useContext(WorkspaceAccess);const item=navigationItem(role,tab);if(!item||(item.feature&&features?.[item.feature]!==true))return null;return <button type="button" disabled={disabled} onClick={onClick||(()=>onNavigate?.(tab))}>{children}</button>;}
