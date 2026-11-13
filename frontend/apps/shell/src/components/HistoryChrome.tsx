import {createContext,useContext,useState,useEffect,useSyncExternalStore,type CSSProperties} from 'react';
import {Menu,X} from 'lucide-react';
import {apiFetch,tokenStorage,navigationBadgePresentation,navigationBadgeForTab} from '@adaptive-history/shared-types';
import paper from '../assets/figma-home/paper.png';
import pattern from '../assets/figma-home/pattern.png';
import motif from '../assets/figma-home/history-motif.png';
import drum from '../assets/figma-home/drum.png';
import monument from '../assets/figma-home/monument.png';
import footerPattern from '../assets/figma-home/footer-pattern.png';
import navDetail from '../assets/figma-home/nav-detail.svg';
import {workspaceNavigation,navigationGroups,navigationItem} from './workspaceNavigation';
import '../pages/HomePage.css';
import './HistoryChrome.css';
import RoleContextSwitcher,{type WorkspaceRole} from './RoleContextSwitcher';
import NotificationBell from './NotificationBell';
import {notificationCountStore} from '@adaptive-history/shared-api';
import type {NotificationWorkspace} from '@adaptive-history/shared-types';
import {requestNavigation} from '../navigationGuard';

export const historySurface={'--paper-image':`url(${paper})`,'--pattern-image':`url(${pattern})`,'--footer-pattern':`url(${footerPattern})`} as CSSProperties;
export const HistoryRouteContext=createContext('');
export function HistoryMasthead(){return <header className="history-masthead"><img className="history-masthead__statue" src={monument} alt="Tượng đài minh họa"/><img className="history-masthead__motif" src={motif} alt=""/><img className="history-masthead__drum" src={drum} alt="Họa tiết trống đồng"/><div className="history-masthead__inner"><p className="history-masthead__eyebrow">CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><p className="history-masthead__tagline">Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</p></div></header>;}
export const roleMenus=Object.fromEntries(Object.entries(workspaceNavigation).map(([role,groups])=>[role,groups.filter(g=>g.items.length).map(g=>[g.label,g.items[0].tab])])) as Record<keyof typeof workspaceNavigation,[string,string][]>;
export function cleanDisplayName(name?: string, role?: string): string {
  if (!name) return 'Chưa đăng nhập';
  return name.replace(/\s*\((Giáo viên|Học sinh)\)\s*$/iu, '').trim();
}

export function HistoryNavigation({role,onNavigate,activeTab,onFeatures}:{role:keyof typeof roleMenus;onNavigate?:(tab:string)=>void;activeTab?:string;onFeatures?:(features:Record<string,boolean>|undefined)=>void}){
 const[workspaceRoles,setWorkspaceRoles]=useState<WorkspaceRole[]>([]);
 const[open,setOpen]=useState(false),[error,setError]=useState(''),[help,setHelp]=useState(false);const route=useContext(HistoryRouteContext);const raw=activeTab||route||'dashboard';
 const [user, setUser] = useState(() => tokenStorage.getUser());

 useEffect(() => {
  const controller = new AbortController();
  const userId = tokenStorage.getUser()?.id;
  if (tokenStorage.getAccessToken()) {
    apiFetch<any>('/api/v1/auth/me', {signal: controller.signal}).then(fresh => {
      if (!controller.signal.aborted && fresh?.id === userId && tokenStorage.getUser()?.id === userId && tokenStorage.getAccessToken()) {
        setUser(fresh);
        localStorage.setItem('ah_user', JSON.stringify(fresh));
      }
    }).catch(() => {});
  }
  return () => controller.abort();
 }, []);

 const counter=notificationCountStore(user?.id);
 const {badges,error:badgeError}=useSyncExternalStore(counter.subscribe,counter.getSnapshot,counter.getSnapshot);
 const scope:NotificationWorkspace=role==='TEACHER'?'SUBJECT_TEACHER':role;
 function badge(tab:string){
  const value=navigationBadgeForTab(badges,scope,tab);
  if(!value)return null;
  const {count,label}=navigationBadgePresentation(value);
  if(!count)return null;
  const description=label+(badgeError?' (chưa cập nhật được)':'');
  return <span className={`history-tab-badge ${value.tasks?'has-tasks':'has-information'}`} data-badge-tasks={value.tasks} data-badge-unread={value.unread} title={description} aria-label={description}>{count>99?'99+':count}</span>;
 }
 function go(tab:string){setOpen(false);onNavigate?.(tab);dispatchEvent(new Event('ah-work-items-changed'));}
 async function logout(){if(!requestNavigation())return;setError('');try{await apiFetch('/api/v1/auth/logout',{method:'POST'});tokenStorage.clearSession();if(onNavigate)onNavigate('logout');else location.assign('/');}catch(e){setError(e instanceof Error?e.message:'Không đăng xuất được. Hãy thử lại.');}}
 const features=workspaceRoles.find(r=>r.code===scope)?.features;
 useEffect(()=>{onFeatures?.(features);},[features,onFeatures]);
 const groups=navigationGroups(role,features);
 const entry=navigationItem(role,raw);
 const activeGroup=groups.find(g=>g.items.some(i=>i===entry||i.tab===entry?.tab));
 useEffect(()=>{const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);document.querySelectorAll<HTMLDetailsElement>('.history-workspace-nav details[open],.workspace-account-menu[open],.workspace-role-tools[open]').forEach(el=>el.open=false);}};addEventListener('keydown',escape);return()=>removeEventListener('keydown',escape);},[]);
 const subItems=activeGroup?.label==='Thêm'?[]:activeGroup?.items||[];
 return <><nav className={`history-nav history-workspace-nav ${open?'is-open':''}`} aria-label="Điều hướng công việc">
 <button className="history-nav__toggle" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?<X/>:<Menu/>}<span>Menu</span></button>
 <div className="history-nav__items">{groups.map(g=>g.label==='Thêm'?<details className="workspace-more" key={g.label}><summary className={activeGroup===g?'is-active':''}>{activeGroup===g&&<img src={navDetail} alt=""/>}Thêm</summary><div className="workspace-more__items">{g.items.map(i=><button key={i.tab} data-tab={i.tab} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');go(i.tab);}}><strong>{i.label}</strong><small>{i.description}</small>{badge(i.tab)}</button>)}<button onClick={()=>{const panel=document.querySelector<HTMLDetailsElement>('.workspace-help');if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth'});}else setHelp(true);document.querySelector<HTMLDetailsElement>('.workspace-more')?.removeAttribute('open');setOpen(false);}}>Trợ giúp sử dụng</button></div></details>:<button key={g.label} data-tab={g.items[0].tab} aria-current={activeGroup===g?'page':undefined} className={`history-nav__item ${activeGroup===g?'is-active':''}`} onClick={()=>go(g.items[0].tab)}>{activeGroup===g&&<img src={navDetail} alt=""/>}{g.label}{badge(g.items[0].tab)}</button>)}</div></nav>
 <div className="history-account-toolbar"><RoleContextSwitcher onRoles={setWorkspaceRoles}/><span><strong>{cleanDisplayName(user?.full_name,role)}</strong></span><div><NotificationBell onNavigate={onNavigate}/><details className="workspace-account-menu"><summary>Tài khoản</summary><div><button onClick={()=>go('home')}>Trang chủ</button><button onClick={()=>go('profile')}>Hồ sơ và bảo mật</button>{user&&<button onClick={()=>void logout()}>Đăng xuất</button>}</div></details></div></div>
 {subItems.length>1&&<nav className="workspace-subnav" aria-label={activeGroup?.label}>{subItems.map(i=><button key={i.tab} data-tab={i.tab} aria-current={entry?.tab===i.tab?'page':undefined} onClick={()=>go(i.tab)}>{i.label}{badge(i.tab)}</button>)}</nav>}
 {help&&<section className="workspace-help"><h3>Trợ giúp sử dụng</h3><p>Chọn vai trò và lớp đang xem trước khi thao tác. Kiểm tra để gợi ý ôn tập (CAT) khác bài giáo viên giao; dữ liệu chưa đánh giá không phải điểm 0.</p><button onClick={()=>setHelp(false)}>Đóng trợ giúp</button></section>}
 {error&&<p className="history-session-error" role="alert">{error}</p>}</>;
}

export function HistoryFooter(){return <footer className="history-footer" style={historySurface}><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Học liệu có nguồn • Giáo viên biên soạn • Quản trị viên thẩm định</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Hệ thống học tập thích ứng Lịch sử Việt Nam</p></div></footer>;}
