import NotificationFocus from './NotificationFocus';
import {BookField} from './CatalogFields';
import {SchoolClassSelector} from './SchoolContext';
import './SchoolWorkspace.css';
import {useEffect,useState,type ReactNode} from 'react';
import {apiFetch,tokenStorage,type RemoteAppProps} from '@adaptive-history/shared-types';
import {HistoryMasthead,HistoryNavigation,HistoryFooter,historySurface,roleMenus} from './HistoryChrome';

import './WorkflowUI.css';

export function useData<T>(url:string|null){
 const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{if(!url){setData(null);return;}let active=true;const controller=new AbortController();setLoading(true);setError('');setData(null);
 apiFetch<T>(url,{signal:controller.signal}).then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;controller.abort();};},[url,version]);
 return {data,error,loading,refresh:()=>setVersion(v=>v+1)};
}
export function Load({loading,error,refresh}:{loading:boolean;error:string;refresh:()=>void}){return <>{loading&&<p role="status">Đang tải dữ liệu…</p>}{error&&<p role="alert">{error} <button onClick={refresh}>Thử lại</button></p>}</>;}
export function useAction(){const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');return{busy,message,error,setMessage,run:async(action:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Không thực hiện được');}finally{setBusy(false);}}};}
export function Feedback({busy,error,message}:{busy:boolean;error:string;message:string}){return <>{busy&&<p role="status">Đang xử lý…</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</>;}
export function WorkflowFrame({role,title,onNavigate,children}:{role:keyof typeof roleMenus;title:string;onNavigate?:RemoteAppProps['onNavigate'];children:ReactNode}){
 return <div className="history-home workflow" data-workspace={role} style={historySurface}><a className="history-skip" href="#workspace-content">Bỏ qua điều hướng</a><div className="history-home__ornament history-home__ornament--left" aria-hidden="true"/><div className="history-home__ornament history-home__ornament--right" aria-hidden="true"/><HistoryMasthead/><HistoryNavigation key={title} role={role} onNavigate={onNavigate}/><SchoolClassSelector role={role}/><main id="workspace-content" className="workflow-content"><NotificationFocus/><p className="history-breadcrumb">Trang chủ / Không gian làm việc</p><h2>{title}</h2>{children}</main><HistoryFooter/></div>;
}
export function Scope({grade,book,onGrade,onBook}:{grade:number;book:string;onGrade:(n:number)=>void;onBook:(s:string)=>void}){useEffect(()=>{localStorage.setItem('ah_learning_scope:'+tokenStorage.getUser()?.id,JSON.stringify({grade,textbook:book}));},[grade,book]);return <div className="workflow-row"><label>Khối lớp<select value={grade} onChange={e=>onGrade(Number(e.target.value))}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Bộ sách<BookField value={book} onChange={onBook}/></label></div>;}
