import {AccountOnboarding} from './pages/AccountSetup';
import {lazy,Suspense,useEffect,useState} from 'react';
import {RemoteView} from './RemoteView';
import type {UserRole,AuthUser} from '@adaptive-history/shared-types';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistrationPage from './pages/RegistrationPage';
import {authApi,tokenStorage} from './services/apiClient';
import './pages/ProfileHost.css';
import {selectedWorkspace} from './components/RoleContextSwitcher';
import {requestNavigation} from './navigationGuard';
const CampaignPage=lazy(()=>import('./pages/CampaignPage'));
const ToursPage=lazy(()=>import('./pages/ToursPage'));
const TourPage=lazy(()=>import('./pages/TourPage'));
const RoomJoinPage=lazy(()=>import('../../mfe-teacher/src/RoomJoinPage'));
import useNavigationHistory from './useNavigationHistory';
import {resolveWorkspaceTab} from './routing';
type View='home'|'login'|'register'|'workspace'|'tour'|'tours'|'campaign';
function route(){const q=new URLSearchParams(location.search),cat=q.get('catView');const pathPage=location.pathname.replace(/\/+$/,'');const view=pathPage==='/login'?'login':pathPage==='/register'?'register':q.get('view');const legacyTeacher=/^\/(teacher|student|admin|parent)(?:\/|$)/.test(location.pathname);return {view:(cat||legacyTeacher?'workspace':['login','register','workspace','tour','tours','campaign'].includes(view||'')?view:'home') as View,tab:q.get('tab')||(cat==='result'?'cat-result':cat==='exam'?'cat':legacyTeacher?(location.pathname.split('/')[2]||'dashboard'):'dashboard')};}
export default function App(){
 const[currentUser,setUser]=useState<AuthUser|null>(()=>tokenStorage.getUser()),[screen,setScreen]=useState(route),[notice,setNotice]=useState<{text:string;isError:boolean}|null>(null),[target,setTarget]=useState<UserRole|null>(null);
 const pushHistory=useNavigationHistory(()=>{setScreen(route());setUser(tokenStorage.getUser());});
 useEffect(()=>{const expired=()=>{setUser(null);setNotice({text:'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',isError:false});navigate('login',true);};addEventListener('ah-session-expired',expired);return()=>removeEventListener('ah-session-expired',expired);},[]);
 const[workspace,setWorkspace]=useState(selectedWorkspace);
 const scope=workspace||selectedWorkspace();
 const activeTab=currentUser?resolveWorkspaceTab(currentUser.role,screen.tab,scope):screen.tab;
 useEffect(()=>{
  if(screen.view!=='workspace'||activeTab===screen.tab)return;
  const url=new URL(location.href);url.pathname='/';url.searchParams.set('view','workspace');url.searchParams.set('tab',activeTab);
  url.searchParams.delete('catView');url.searchParams.delete('catSession');
  pushHistory(url,true);setScreen({...screen,tab:activeTab});
 },[screen.view,screen.tab,activeTab]);
 useEffect(()=>{const changed=()=>{setWorkspace(selectedWorkspace());const url=new URL(location.href);for(const key of ['classroomId','assignmentId','studentId','document','documentId','studioSourceDocument','attemptId','topicId','catSession','catView'])url.searchParams.delete(key);history.replaceState(history.state,'',url);navigate('dashboard',true);};addEventListener('ah-workspace-changed',changed);return()=>removeEventListener('ah-workspace-changed',changed);},[]);
 function navigate(tab:string,force=false){
  if(!force&&tab!=='logout'&&!requestNavigation())return;
  if(tab==='logout'){tokenStorage.clearSession();setUser(null);setNotice(null);tab='home';}
  const view:View=tab==='home'?'home':tab==='tours'?'tours':tab==='login'?'login':tab==='register'?'register':'workspace';
  const url=new URL(location.href);url.pathname='/';
  if(view==='home'){url.search='';}else if(view==='tours'){url.search='?view=tours';url.hash='';}else{url.searchParams.set('view',view);if(view==='workspace')url.searchParams.set('tab',tab);else url.searchParams.delete('tab');}
  if(!['cat','cat-result','result'].includes(tab)){url.searchParams.delete('catView');url.searchParams.delete('catSession');}
  pushHistory(url);if(view==='home')setUser(tokenStorage.getUser());setScreen({view,tab:view==='workspace'?tab:'dashboard'});scrollTo(0,0);
 }
 function openPortal(role:UserRole){const user=tokenStorage.getUser();setTarget(role);if(!user){setNotice({text:'Đăng nhập để mở không gian của bạn.',isError:false});navigate('login');return;}if(user.role!==role){setNotice({text:'Tài khoản hiện tại chưa được cấp quyền cho không gian này. Hãy đăng nhập đúng tài khoản hoặc liên hệ nhà trường để được cấp quyền.',isError:true});navigate('login');return;}setUser(user);setWorkspace(selectedWorkspace());setNotice(null);navigate('dashboard');}
 function openTour(slug:string){
  if(!requestNavigation())return;
  try{sessionStorage.setItem('history-tour-scroll',String(window.scrollY));}catch{}
  const url=new URL(location.href);url.pathname='/';url.search='';url.hash='';url.searchParams.set('view','tour');url.searchParams.set('tour',slug);
  pushHistory(url);setScreen({view:'tour',tab:'dashboard'});scrollTo(0,0);
 }
 function backToTours(){
  const url=new URL(location.href);url.search='?view=tours';url.hash='';
  pushHistory(url);setScreen({view:'tours',tab:'dashboard'});
 }
 function homeSection(id:string){navigate('home');setTimeout(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'}),0);}
 if(new URLSearchParams(location.search).has('join'))return <Suspense fallback={<main><p role="status">Đang mở phòng học…</p></main>}><RoomJoinPage/></Suspense>;
 if(screen.view==='register')return <RegistrationPage onHome={()=>navigate('home')} onLogin={()=>navigate('login')} onOpenPortal={openPortal} onNavigateHome={homeSection}/>;
 if(screen.view==='login'||(screen.view==='workspace'&&!currentUser))return <LoginPage onHome={()=>navigate('home')} onRegister={()=>navigate('register')} onOpenPortal={openPortal} onNavigateHome={homeSection} initialNotice={notice} targetRole={target}/>;
 if(screen.view==='workspace'&&currentUser&&(currentUser as any).profile_completed===false)return <AccountOnboarding onComplete={()=>setUser(tokenStorage.getUser())}/>;
 if(screen.view==='campaign')return <Suspense fallback={<p role="status">Đang mở bài giới thiệu…</p>}><CampaignPage slug={new URLSearchParams(location.search).get('campaign')||''} currentUser={currentUser} onOpenLogin={()=>navigate('login')} onLogout={()=>{void authApi.logout().catch(()=>{}).then(()=>navigate('logout'));}} onNavigate={navigate}/></Suspense>;
 if(screen.view==='tour')return <Suspense fallback={<p role="status">Đang mở địa điểm…</p>}><TourPage key={location.search} slug={new URLSearchParams(location.search).get('tour')||''} onBack={backToTours}/></Suspense>;
 if(screen.view==='tours')return <Suspense fallback={<p role="status">Đang mở danh sách địa điểm…</p>}><ToursPage currentUser={currentUser} onOpenTour={openTour} onOpenLogin={()=>navigate('login')} onLogout={()=>{void authApi.logout().catch(()=>{}).then(()=>navigate('logout'));}} onNavigate={navigate}/></Suspense>;
 if(screen.view==='home')return <HomePage currentUser={currentUser} onOpenPortal={openPortal} onOpenLogin={()=>navigate('login')} onLogout={()=>{void authApi.logout().catch(()=>{}).then(()=>navigate('logout'));}} onNavigate={navigate}/>;
 return <div className="student-profile-host"><RemoteView key={scope} workspace={scope} role={scope==='PARENT'?'PARENT':currentUser!.role} activeTab={activeTab} onNavigate={navigate} currentUser={currentUser} onLogout={()=>{void authApi.logout().then(()=>navigate('logout'));}}/></div>;
}
