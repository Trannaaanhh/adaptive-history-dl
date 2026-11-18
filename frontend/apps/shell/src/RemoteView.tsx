import React, {Component,lazy,Suspense,useEffect,useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from './components/WorkflowUI';
import NotificationHistoryPage from './components/NotificationHistoryPage';
import {remoteForTab} from './components/workspaceNavigation';
const Portal = lazy(() => import('portal/PortalApp'));
const Teacher = lazy(() => import('teacher/TeacherApp'));
const Admin = lazy(() => import('admin/AdminApp'));
class RemoteBoundary extends Component<React.PropsWithChildren<Pick<RemoteAppProps,'role'|'onNavigate'>>,{failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<WorkflowFrame role={this.props.role} title="Không tải được phân hệ" onNavigate={this.props.onNavigate}><div role="alert"><p>Phân hệ đang mất kết nối. Hãy thử lại sau khi dịch vụ khởi động.</p><button onClick={()=>window.location.reload()}>Tải lại trang</button></div></WorkflowFrame>:this.props.children;}
}
export function RemoteView(props:RemoteAppProps){
 if(props.activeTab==='notifications')return <NotificationHistoryPage role={props.workspace==='SUBJECT_TEACHER'?'TEACHER':props.workspace||props.role} onNavigate={props.onNavigate}/>;
 // Feature pages can live in another MFE; the account/workspace identity is
 // preserved. The receiving MFE and API still check effective capabilities.
 const destination=remoteForTab(props.activeTab||'',props.workspace||props.role);
 const View=destination==='teacher'?Teacher:destination==='portal'?Portal:destination==='admin'?Admin:(props.role==='STUDENT'||props.role==='PARENT')?Portal:props.role==='TEACHER'?Teacher:Admin;
 return <RemoteBoundary key={props.role} role={props.role} onNavigate={props.onNavigate}><Suspense fallback={<WorkflowFrame role={props.role} title="Đang tải phân hệ" onNavigate={props.onNavigate}><p role="status">Đang tải phân hệ…</p></WorkflowFrame>}><View {...props}/></Suspense></RemoteBoundary>;
}
export function ServiceStatus({label,url}:{label:string,url:string}){
 const [status,setStatus]=useState('Đang kiểm tra');
 useEffect(()=>{
 let disposed=false;const controllers=new Set<AbortController>();
 async function poll(){
 const controller=new AbortController();controllers.add(controller);
 const timeout=setTimeout(()=>controller.abort(),4000);
 try{const res=await fetch(url+'/ready',{signal:controller.signal});const body=await res.json();if(!disposed)setStatus(res.ok&&body.status==='READY'?'Sẵn sàng':'Chưa sẵn sàng');}
 catch{if(!disposed)setStatus('Mất kết nối');}
 finally{clearTimeout(timeout);controllers.delete(controller);}
 }
 void poll();const interval=setInterval(poll,10000);
 return ()=>{disposed=true;clearInterval(interval);controllers.forEach(c=>c.abort());};
 },[url]);
 return <span role="status" style={{color:status==='Sẵn sàng'?'#10b981':'#f59e0b'}}>{label}: {status}</span>;
}
