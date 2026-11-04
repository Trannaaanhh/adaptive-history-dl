import NotificationHistoryPage from './NotificationHistoryPage';
import {useEffect,useState,type ComponentType} from 'react';
import {apiFetch,tokenStorage,type RemoteAppProps,type UserRole} from '@adaptive-history/shared-types';
import {selectedWorkspace} from './RoleContextSwitcher';
import ParentWorkspace from '../../../mfe-portal/src/ParentWorkspace';
import ProfilePage from '../../../mfe-portal/src/LiveProfilePage';
export default function StandaloneRemote({App,role,initialTab}:{App:ComponentType<Partial<RemoteAppProps>>;role:UserRole;initialTab:string}){
 const read=()=>new URLSearchParams(location.search).get('tab')||initialTab;
 const[tab,setTab]=useState(read);
 const[workspace,setWorkspace]=useState(selectedWorkspace);
 useEffect(()=>{const changed=()=>{setWorkspace(selectedWorkspace());navigate('dashboard');};addEventListener('ah-workspace-changed',changed);return()=>removeEventListener('ah-workspace-changed',changed);},[]);
 useEffect(()=>{const pop=()=>setTab(read());addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);},[initialTab]);
 function navigate(next:string){if(next==='logout'){tokenStorage.clearSession();location.assign('http://localhost:3000');return;}if(next==='home'){location.assign('http://localhost:3000');return;}const u=new URL(location.href);u.searchParams.set('tab',next);history.pushState(null,'',u);setTab(next);scrollTo(0,0);}
 if(tab==='notifications')return <NotificationHistoryPage role={workspace==='SUBJECT_TEACHER'?'TEACHER':workspace||role} onNavigate={navigate}/>;
 if(workspace==='PARENT')return tab==='profile'?<ProfilePage role="PARENT" onNavigate={navigate}/>:<ParentWorkspace onNavigate={navigate}/>;
 return <App key={workspace} workspace={workspace} role={role} activeTab={tab} onNavigate={navigate} currentUser={tokenStorage.getUser()} onLogout={()=>{void apiFetch('/api/v1/auth/logout',{method:'POST'}).finally(()=>{tokenStorage.clearSession();location.assign('http://localhost:3000');});}}/>;
}
