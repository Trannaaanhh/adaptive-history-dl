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
export const roleMenus={STUDENT:[['Hôm nay','dashboard'],['Lớp của tôi','my-classes'],['Tự học','library'],['Ôn tập','review'],['Tiến độ','map'],['Sổ tay','notebook'],['Trợ lý','chat'],['Khám phá','explore']],TEACHER:[['Hôm nay','today'],['Bài giảng','lesson-plans'],['Học liệu','materials'],['Lớp học','classes'],['Bài tập','assignments'],['Báo cáo năng lực','results'],['Đề dùng chung','shared-drafts'],['Trợ lý','assistant-chat'],['Công cụ giảng dạy','advanced']],ADMIN:[['Tổng quan','dashboard'],['Lớp học','classrooms'],['Tài khoản','users'],['Phân công','staff-duties'],['Phân quyền','role-permissions'],['Duyệt học liệu','content-review'],['Vận hành','operations']],PARENT:[['Tổng quan','dashboard'],['Liên kết con','parent-links'],['Giáo viên của con','parent-teachers'],['Tiến độ','parent-progress'],['Bài tập','parent-assignments'],['Kiểm tra','parent-tests'],['Thông báo lớp','parent-notices']],HOMEROOM_TEACHER:[['Tổng quan chủ nhiệm','dashboard'],['Học sinh','homeroom-students'],['Thông báo phụ huynh','homeroom-notices']],HEAD_OF_DEPARTMENT:[['Thẩm định và báo cáo','dashboard']]};
export function cleanDisplayName(name?: string, role?: string): string {
  if (!name) return 'Chưa đăng nhập';
  return name.replace(/\s*\((Giáo viên|Học sinh)\)\s*$/iu, '').trim();
}

export function HistoryNavigation({role,onNavigate,activeTab}:{role:keyof typeof roleMenus;onNavigate?:(tab:string)=>void;activeTab?:string}){
 const[workspaceRoles,setWorkspaceRoles]=useState<WorkspaceRole[]>([]);
 const[open,setOpen]=useState(false),[error,setError]=useState('');const route=useContext(HistoryRouteContext);const raw=activeTab||route||'dashboard';
 const current=role==='STUDENT'?({lessons:'library',campaign:'explore',battle:'explore',cat:'review','cat-result':'review',result:'review','review-3min':'review',progress:'review','cat-progress':'review','class-join':'my-classes',assignments:'my-classes',tasks:'my-classes',homework:'my-classes',tutor:'chat',companion:'chat',scanner:'explore',scan:'explore',notes:'notebook'}[raw]||raw):role==='TEACHER'?({dashboard:'today',home:'today','hom-nay':'today','slide-studio':'lesson-plans',plans:'lesson-plans','bai-giang':'lesson-plans','giao-an':'lesson-plans','ai-assistant':'materials',media:'materials',library:'materials','tu-lieu':'materials',bank:'materials',questions:'materials','question-bank':'materials','cau-hoi':'materials',dag:'materials',editor:'materials',curriculum:'materials','campaign-editor':'advanced','hoc-lieu':'materials','voice-assistant':'assistant-chat','live-rooms':'classes',timetable:'classes',assign:'assignments',assignment:'assignments','lop-hoc':'classes',reports:'results',report:'results',overview:'results',heatmap:'results','bao-cao':'results','tong-quan':'results','ket-qua':'results'}[raw]||raw):({timetable:'staff-duties',monitor:'operations',guardrails:'operations',audit:'operations','teacher-requests':'users'}[raw]||raw);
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
 const reviewEnabled=workspaceRoles.some(r=>r.code===scope&&r.features?.parent_link_review);
 const featureTabs:Record<string,string>={library:'student',notebook:'student',map:'student',chat:'assistant','assistant-chat':'assistant',materials:'documents','lesson-plans':'lesson_plans',assignments:'assignments',results:'reports',classes:'reports','shared-drafts':'shared_drafts','homeroom-students':'homeroom','homeroom-notices':'notices',users:'users',classrooms:'classrooms','staff-duties':'classrooms','content-review':'publication',operations:'operations'};
 const features=workspaceRoles.find(r=>r.code===scope)?.features;
 const baseMenu=roleMenus[role].filter(([,tab])=>!features||!featureTabs[tab]||features[featureTabs[tab]]!==false);
 const menu=[...baseMenu];
 if(reviewEnabled&&!menu.some(([,tab])=>tab==='parent-link-reviews'))menu.push(['Duyệt phụ huynh','parent-link-reviews']);
 if(features?.reports&&!menu.some(([,tab])=>tab==='results'))menu.push(['Báo cáo năng lực','results']);
 return <><nav className={`history-nav history-workspace-nav ${open?'is-open':''}`} aria-label="Điều hướng"><button className="history-nav__toggle" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?<X/>:<Menu/>}<span>Điều hướng</span></button><div className="history-nav__items"><button className="history-nav__item" onClick={()=>go('home')}>Trang chủ</button>{menu.map(([label,tab])=><button key={tab} data-tab={tab} aria-current={current===tab?'page':undefined} className={`history-nav__item ${current===tab?'is-active':''}`} onClick={()=>go(tab)}>{current===tab&&<img src={navDetail} alt=""/>}{label}{badge(tab)}</button>)}</div></nav><div className="history-account-toolbar"><RoleContextSwitcher onRoles={setWorkspaceRoles}/><span><strong>{cleanDisplayName(user?.full_name, role)}</strong> · {role==='STUDENT'?'Học sinh':role==='TEACHER'?'Giáo viên':role==='PARENT'?'Phụ huynh':role==='HOMEROOM_TEACHER'?'GVCN':role==='HEAD_OF_DEPARTMENT'?'Tổ trưởng':'Quản trị viên'}</span><div><NotificationBell onNavigate={onNavigate}/><button onClick={()=>go('profile')}>Hồ sơ</button>{user&&<button onClick={()=>void logout()}>Đăng xuất</button>}</div></div>{error&&<p className="history-session-error" role="alert">{error}</p>}</>;
}
export function HistoryFooter(){return <footer className="history-footer" style={historySurface}><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Học liệu có nguồn • Giáo viên biên soạn • Quản trị viên thẩm định</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Hệ thống học tập thích ứng Lịch sử Việt Nam</p></div></footer>;}
