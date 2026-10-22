import React, {Component,lazy,Suspense,useEffect,useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
const Portal = lazy(() =>
  import('portal/PortalApp').catch(() => import('../../mfe-portal/src/PortalApp'))
);
const Teacher = lazy(() =>
  import('teacher/TeacherApp').catch(() => import('../../mfe-teacher/src/TeacherApp'))
);
const Admin = lazy(() =>
  import('admin/AdminApp').catch(() => import('../../mfe-admin/src/AdminApp'))
);
class RemoteBoundary extends Component<React.PropsWithChildren,{failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<div role="alert" className="glass-card"><h2>Không tải được phân hệ</h2><p>Phân hệ đang mất kết nối. Hãy thử lại sau khi dịch vụ khởi động.</p><button onClick={()=>window.location.reload()}>Tải lại trang</button></div>:this.props.children;}
}
export function RemoteView(props:RemoteAppProps){
 const View=props.role==='STUDENT'?Portal:props.role==='TEACHER'?Teacher:Admin;
 return <RemoteBoundary key={props.role}><Suspense fallback={<p role="status">Đang tải phân hệ…</p>}><View {...props}/></Suspense></RemoteBoundary>;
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
