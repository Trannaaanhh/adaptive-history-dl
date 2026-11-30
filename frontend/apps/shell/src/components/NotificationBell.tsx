import {useEffect, useId, useRef, useState, useSyncExternalStore} from 'react';
import type {KeyboardEvent,CSSProperties} from 'react';
import {Bell} from 'lucide-react';

import {tokenStorage,notificationKindLabels,notificationTaskPresentation} from '@adaptive-history/shared-types';
import type {AuthUser, NotificationItem, NotificationPage} from '@adaptive-history/shared-types';
import {notificationsApi, navigateNotification,notificationCountStore,activeNotificationWorkspace} from '@adaptive-history/shared-api';
import './Notifications.css';
import NotificationStatus from './NotificationStatus';

interface DropdownProps {
  id: string;
  panelStyle?: CSSProperties;
  data: NotificationPage | null;
  loading: boolean;
  busy: boolean;
  error: string;
  onRetry: () => void;
  onPage: (page: number) => void;
  onRead: (item: NotificationItem) => void;
  onOpen: (item: NotificationItem) => void;
  onReadAll: () => void;
  onClose: () => void;
  onViewAll: () => void;
}

export function NotificationDropdown(props: DropdownProps) {
  const {id, data, loading, busy, error} = props;
  return <section id={id} className="notification-dropdown" style={props.panelStyle} role="dialog" aria-label="Thông báo" aria-busy={loading || busy}>
    <div className="notification-dropdown__heading"><h2>Thông báo</h2><button type="button" onClick={props.onClose} aria-label="Đóng thông báo">Đóng</button></div>
    {!!(data?.unseen_count??data?.unread_count)&&<button className="notification-read-all" type="button" disabled={busy} onClick={props.onReadAll}>Đánh dấu tất cả đã đọc</button>}

    {loading && <p role="status">{data ? 'Đang cập nhật…' : 'Đang tải thông báo…'}</p>}
    {error && <p role="alert">{error} <button type="button" disabled={busy} onClick={props.onRetry}>Thử lại</button></p>}
    {!loading && !error && data?.items.length === 0 && <div className="notification-empty"><strong>Bạn đã xem hết việc mới</strong><p>Thông báo mới của vai trò này sẽ xuất hiện ở đây.</p></div>}

    <ul>{data?.items.map(item => <li key={item.id} data-notification-id={item.id} className={`${item.read_at?'is-read':'is-unread'}${item.task_pending?' has-pending-task':''}`}>
      <button type="button" className="notification-item__open" disabled={busy} onClick={() => props.onOpen(item)}>
        <strong>{!item.read_at && <span className="notification-dot" aria-label="Chưa đọc"/>}{item.title}</strong>
        <small>{notificationKindLabels[item.kind]??'Thông báo hệ thống'}</small><NotificationStatus item={item}/><span>{item.body}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('vi-VN')}</time>
        {item.is_task&&<span className="notification-task-action">{notificationTaskPresentation(item).action} </span>}
      </button>
      {!item.read_at && <button type="button" className="notification-item__read" disabled={busy} onClick={() => props.onRead(item)}>Đánh dấu đã đọc</button>}
    </li>)}</ul>
    {data && data.total > data.page_size && <div className="notification-pagination" aria-label="Phân trang thông báo">
      <button type="button" disabled={busy || loading || data.page === 1} onClick={() => props.onPage(data.page - 1)}>Trước</button>
      <span>Trang {data.page}/{Math.ceil(data.total / data.page_size)}</span>
      <button type="button" disabled={busy || loading || data.page * data.page_size >= data.total} onClick={() => props.onPage(data.page + 1)}>Sau</button>
    </div>}
    <footer className="notification-dropdown__footer"><p>Đã đọc không đồng nghĩa hoàn thành nhiệm vụ.</p><button type="button" onClick={props.onViewAll}>Xem tất cả thông báo</button></footer>
  </section>;
}

export default function NotificationBell({onNavigate}: {onNavigate?: (tab: string) => void}) {
  const user = tokenStorage.getUser<AuthUser>();
  const userId = user?.id;
  const id = useId(), root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [panelStyle,setPanelStyle]=useState<CSSProperties>({});
  useEffect(()=>{
    if(!open)return;
    const position=()=>{const rect=trigger.current?.getBoundingClientRect();if(!rect)return;const height=window.innerHeight,width=window.innerWidth;const top=width<=480?12:Math.max(12,Math.min(rect.bottom+10,height-260));setPanelStyle({top,right:Math.max(12,width-rect.right),maxHeight:Math.min(600,height-top-12),...(width<=480?{right:12,left:12,width:'auto'}:{})});};
    position();window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
    return()=>{window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);};
  },[open]);
  const workspace=activeNotificationWorkspace(userId);
  const identity=userId+':'+workspace, dataIdentity=useRef(identity);
  const counter=notificationCountStore(userId);
  const {count,unseen,pendingTasks,error:countError,revision:countRevision}=useSyncExternalStore(counter.subscribe,counter.getSnapshot,counter.getSnapshot);
  const [data, setData] = useState<NotificationPage | null>(null), [page, setPage] = useState(1);
  const cachedPages=useRef(new Map<string,NotificationPage>());
  const [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [version, setVersion] = useState(0);
  const lifetime = useRef<AbortController | null>(null), operation = useRef(false), generation = useRef(0);
  const refresh = () => {setVersion(value => value + 1); dispatchEvent(new Event('ah-notifications-changed'));};
  const close = () => {setOpen(false); trigger.current?.focus();};

  useEffect(() => {
    const controller=new AbortController();lifetime.current=controller;generation.current++;
    dataIdentity.current=identity;cachedPages.current.clear();setData(null);setOpen(false);setPage(1);setError('');setBusy(false);operation.current=false;
    return()=>controller.abort();
  },[userId,workspace]);

  useEffect(() => {
    if (!open || !userId) return;
    const controller = new AbortController(); const cacheKey=userId+':'+workspace+':'+page; setData(cachedPages.current.get(cacheKey)||null); setLoading(true); setError('');
    notificationsApi.list(page, controller.signal,'all',true).then(result => {if (!controller.signal.aborted) {dataIdentity.current=identity;cachedPages.current.set(cacheKey,result); setData(result); if(page>Math.max(1,Math.ceil(result.total/result.page_size)))setPage(Math.max(1,Math.ceil(result.total/result.page_size))); counter.setCount(result.unread_count);}})
      .catch(e => {if (!controller.signal.aborted) setError('Chưa cập nhật được thông báo. ' + (e instanceof Error ? e.message : 'Hãy thử lại.'));})
      .finally(() => {if (!controller.signal.aborted) setLoading(false);});
    return () => controller.abort();
  }, [open, page, version, userId, workspace, countRevision]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {if (!root.current?.contains(event.target as Node)) setOpen(false);};
    const frame = requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.notification-dropdown button')?.focus());
    document.addEventListener('pointerdown', dismiss);
    return () => {cancelAnimationFrame(frame); document.removeEventListener('pointerdown', dismiss);};
  }, [open]);

  async function act(action: 'open' | 'read' | 'all', item?: NotificationItem) {
    if (operation.current || !userId) return;
    operation.current = true; setBusy(true); setError('');
    const revision = generation.current, signal = lifetime.current?.signal;
    try {
      const target = action === 'open' ? await notificationsApi.open(item!.id, signal) : null;
      if (action === 'read') await notificationsApi.read(item!.id, signal);
      if (action === 'all') await notificationsApi.readAll(signal);
      if (signal?.aborted || revision !== generation.current || tokenStorage.getUser<AuthUser>()?.id !== userId) return;
      refresh();
      if (target) {close(); navigateNotification(target, userId, onNavigate);}
    } catch (e) {if (!signal?.aborted && revision === generation.current) setError(e instanceof Error ? e.message : 'Không thực hiện được thao tác.');}
    finally {if (revision === generation.current) {operation.current = false; setBusy(false);}}
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (event.key === 'Escape') {event.preventDefault(); close();}
    if (event.key === 'Tab') {
      const buttons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []);
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (event.shiftKey && index === 0) {event.preventDefault(); buttons[buttons.length - 1]?.focus();}
      else if (!event.shiftKey && index === buttons.length - 1) {event.preventDefault(); buttons[0]?.focus();}
    }
  }

  if (!userId) return null;
  return <div className="notification-bell" ref={root} onKeyDown={keyboard}>
    <button ref={trigger} type="button" className="notification-bell__trigger" aria-label={`Thông báo${countError ? ', chưa cập nhật được' : `, ${unseen} chưa đọc, ${pendingTasks} nhiệm vụ chưa hoàn thành`}`} aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={() => {setPage(1); setOpen(value => !value);}}>
      <Bell size={22} aria-hidden="true"/>{countError&&<span className="notification-sync-error" aria-hidden="true">!</span>}{count > 0 && <span className={`notification-badge${!unseen&&pendingTasks?' is-pending-only':''}`} aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </button>
    {open && <NotificationDropdown id={id} panelStyle={panelStyle} data={dataIdentity.current===identity?data:null} loading={loading} busy={busy} error={error} onRetry={refresh} onPage={setPage} onRead={item => void act('read', item)} onOpen={item => void act('open', item)} onReadAll={() => void act('all')} onClose={close} onViewAll={()=>{close();if(onNavigate)onNavigate('notifications');else{const url=new URL(location.href);url.searchParams.set('view','workspace');url.searchParams.set('tab','notifications');location.assign(url.toString());}}}/>}
  </div>;
}
