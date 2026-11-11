import NotificationHistoryPage from './NotificationHistoryPage';
import {lazy,Suspense,useEffect,useState,type ComponentType} from 'react';
import {apiFetch,tokenStorage,SHELL_URL,type RemoteAppProps,type UserRole} from '@adaptive-history/shared-types';
import {selectedWorkspace} from './RoleContextSwitcher';
const ParentWorkspace=lazy(()=>import('../../../mfe-portal/src/ParentWorkspace'));
const ProfilePage=lazy(()=>import('../../../mfe-portal/src/LiveProfilePage'));
const DelegatedParentReviews=lazy(()=>import('../../../mfe-teacher/src/ParentLinkReviews'));
const DelegatedReports=lazy(()=>import('../../../mfe-teacher/src/SchoolReportsPage'));
import {requestNavigation} from '../navigationGuard';
import useNavigationHistory from '../useNavigationHistory';
export default function StandaloneRemote({App,role,initialTab}:{App:ComponentType<Partial<RemoteAppProps>>;role:UserRole;initialTab:string}){
 const read=()=>new URLSearchParams(location.search).get('tab')||location.pathname.split('/').filter(Boolean)[1]||initialTab;
 const[allowed,setAllowed]=useState(false),[authError,setAuthError]=useState('');
 useEffect(()=>{let live=true;setAllowed(false);setAuthError('');apiFetch<any>('/api/v1/auth/me').then(user=>{if(live){if(user.role===role)setAllowed(true);else setAuthError('Tài khoản không được mở cổng này.');}}).catch(()=>{if(live)setAuthError('Đăng nhập đúng tài khoản để tiếp tục.');});return()=>{live=false;};},[role]);
 const[tab,setTab]=useState(read);
 const[workspace,setWorkspace]=useState(selectedWorkspace);
 const pushHistory=useNavigationHistory(()=>setTab(read()));
 useEffect(()=>{const changed=()=>{setWorkspace(selectedWorkspace());navigate('dashboard',true);};addEventListener('ah-workspace-changed',changed);return()=>removeEventListener('ah-workspace-changed',changed);},[]);
 function navigate(next:string,force=false){if(!force&&next!=='logout'&&!requestNavigation())return;if(next==='logout'){tokenStorage.clearSession();location.assign(SHELL_URL);return;}if(next==='home'){location.assign(SHELL_URL);return;}const u=new URL(location.href);u.searchParams.set('tab',next);pushHistory(u);setTab(next);scrollTo(0,0);}
 if(!allowed)return <main><p role={authError?'alert':'status'}>{authError||'Đang kiểm tra quyền truy cập…'}</p>{authError&&<button onClick={()=>location.assign(SHELL_URL+'/?view=login')}>Mở trang đăng nhập</button>}</main>;
 if(tab==='notifications')return <NotificationHistoryPage role={workspace==='SUBJECT_TEACHER'?'TEACHER':workspace||role} onNavigate={navigate}/>;
 if(['parent-link-reviews','results'].includes(tab))return <Suspense fallback={<p role="status">Đang tải chức năng được cấp…</p>}>{tab==='parent-link-reviews'?<DelegatedParentReviews workspace={workspace} onNavigate={navigate}/>:<DelegatedReports onNavigate={navigate}/>}</Suspense>;
 if(workspace==='PARENT')return <Suspense fallback={<p role="status">Đang tải nội dung…</p>}>{tab==='profile'?<ProfilePage role="PARENT" onNavigate={navigate}/>:<ParentWorkspace onNavigate={navigate}/>}</Suspense>;
 return <App key={workspace} workspace={workspace} role={role} activeTab={tab} onNavigate={navigate} currentUser={tokenStorage.getUser()} onLogout={()=>{void apiFetch('/api/v1/auth/logout',{method:'POST'}).finally(()=>{tokenStorage.clearSession();location.assign(SHELL_URL);});}}/>;
}
