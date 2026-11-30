import {useEffect,useState,useSyncExternalStore,useRef} from 'react';
import {tokenStorage,notificationKindLabels,notificationTaskPresentation,type AuthUser,type NotificationItem,type NotificationPage} from '@adaptive-history/shared-types';
import {notificationsApi,navigateNotification,notificationCountStore,activeNotificationWorkspace} from '@adaptive-history/shared-api';
import {WorkflowFrame} from './WorkflowUI';
import type {roleMenus} from './HistoryChrome';
import './Notifications.css';
import NotificationStatus from './NotificationStatus';

export default function NotificationHistoryPage({role,onNavigate}:{role:keyof typeof roleMenus;onNavigate?:(tab:string)=>void}) {
  const lifetime=useRef(new AbortController());
  const userId=tokenStorage.getUser<AuthUser>()?.id;
  const workspace=activeNotificationWorkspace(userId);
  const identity=userId+':'+workspace,dataIdentity=useRef(identity),selectedIdentity=useRef(identity);
  const counter=notificationCountStore(userId);
  const {revision}=useSyncExternalStore(counter.subscribe,counter.getSnapshot,counter.getSnapshot);
  const [page,setPage]=useState(1),[state,setState]=useState('all'),[version,setVersion]=useState(0);
  const [data,setData]=useState<NotificationPage|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [selected,setSelected]=useState<NotificationItem|null>(null);
  useEffect(()=>{setData(null);setSelected(null);setPage(1);setBusy(false);lifetime.current.abort();lifetime.current=new AbortController();return()=>lifetime.current.abort();},[userId,workspace]);
  useEffect(()=>{
    if(!userId)return;const controller=new AbortController();setLoading(true);setError('');
    notificationsApi.list(page,controller.signal,state).then(result=>{if(!controller.signal.aborted){dataIdentity.current=identity;setData(result);counter.setCount(result.unread_count);if(page>1&&!result.items.length)setPage(page-1);}})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[page,state,version,revision,userId,workspace]);
  useEffect(()=>{
    const controller=new AbortController();const id=new URLSearchParams(location.search).get('notificationId');
    if(id)notificationsApi.get(id,controller.signal).then(value=>{if(!controller.signal.aborted){selectedIdentity.current=identity;setSelected(value);}}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    else setSelected(null);
    return()=>controller.abort();
  },[version,userId,workspace,revision]);
  useEffect(()=>{const changed=()=>setVersion(v=>v+1);addEventListener('ah-notification-navigation',changed);return()=>removeEventListener('ah-notification-navigation',changed);},[]);
  async function act(action:'read'|'all'|'open',item?:NotificationItem){
    if(busy||!userId)return;const signal=lifetime.current.signal;setBusy(true);setError('');
    try{
      const target=action==='open'?await notificationsApi.open(item!.id,signal):null;
      if(action==='read')await notificationsApi.read(item!.id,signal);
      if(action==='all'){await notificationsApi.readAll(signal);setPage(1);}
      if(signal.aborted||tokenStorage.getUser<AuthUser>()?.id!==userId)return;
      setVersion(v=>v+1);dispatchEvent(new Event('ah-notifications-changed'));
      if(target)navigateNotification(target,userId,onNavigate);
    }catch(e){if(!signal.aborted)setError(e instanceof Error?e.message:'Không thực hiện được thao tác.');}
    finally{if(!signal.aborted)setBusy(false);}
  }
  const visibleData=dataIdentity.current===identity?data:null,visibleSelected=selectedIdentity.current===identity?selected:null;
  const itemView=(item:NotificationItem)=><article key={item.id} data-notification-id={item.id} className={`${item.read_at?'is-read':'is-unread'}${item.task_pending?' has-pending-task':''}`}>
    <div className="notification-history__content">
      <h3>{item.title}</h3>
      <p className="notification-history__body">{item.body}</p>
      <div className="notification-history__meta">
        <span>{notificationKindLabels[item.kind]??'Thông báo hệ thống'}</span>
        <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'})}</time>
        <NotificationStatus item={item}/>
      </div>
    </div>
    <div className="notification-history__actions">
      <button disabled={busy} onClick={()=>void act('open',item)}>{notificationTaskPresentation(item).action}</button>
      {!item.read_at&&<button className="notification-history__secondary" disabled={busy} onClick={()=>void act('read',item)}>Đánh dấu đã đọc</button>}
    </div>
  </article>;
  return <WorkflowFrame role={role} title="Thông báo của bạn" onNavigate={onNavigate}>
    <section className="notification-history" aria-label="Lịch sử thông báo" aria-busy={loading||busy}>
      <div className="notification-history__toolbar"><label>Trạng thái thông báo<select value={state} onChange={e=>{setState(e.target.value);setPage(1);setSelected(null);const url=new URL(location.href);url.searchParams.delete('notificationId');history.replaceState(null,'',url);}}><option value="all">Tất cả</option><option value="unread">Chưa đọc</option><option value="read">Đã đọc</option><option value="pending">Nhiệm vụ chưa xong</option><option value="completed">Nhiệm vụ đã hoàn thành</option></select></label>
        <button className="notification-history__secondary" disabled={busy||!(visibleData?.unseen_count??visibleData?.unread_count)} onClick={()=>void act('all')}>Đánh dấu tất cả đã đọc</button></div>
      <p className="notification-reading-help">Trạng thái nhiệm vụ cập nhật khi bạn hoàn thành công việc.</p>
      {loading&&<p role="status">Đang tải thông báo…</p>}{error&&<p role="alert">{error} <button onClick={()=>setVersion(v=>v+1)}>Thử lại</button></p>}
      {visibleSelected&&itemView(visibleSelected)}{visibleData?.items.filter(item=>item.id!==visibleSelected?.id).map(itemView)}
      {!loading&&!error&&visibleData?.total===0&&<p>Bạn chưa có thông báo phù hợp.</p>}
      {visibleData&&visibleData.total>visibleData.page_size&&<nav className="notification-pagination" aria-label="Phân trang lịch sử"><button disabled={loading||page<=1} onClick={()=>setPage(page-1)}>Trang trước</button><span>Trang {page}/{Math.max(1,Math.ceil(visibleData.total/visibleData.page_size))} · {visibleData.total} thông báo</span><button disabled={loading||page*visibleData.page_size>=visibleData.total} onClick={()=>setPage(page+1)}>Trang sau</button></nav>}
    </section>
  </WorkflowFrame>;
}
