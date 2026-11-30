import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import {lazy,Suspense,useEffect} from 'react';
import {SchoolDashboard,ExplorePage} from '../../shell/src/components/SchoolWorkspace';

import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import type {RemoteAppProps} from '@adaptive-history/shared-types';

const ProfilePage=lazy(()=>import('../../mfe-portal/src/LiveProfilePage'));
const SharedReviewsPage=lazy(()=>import('./SharedReviewsPage'));
const ContentReviewPage=lazy(()=>import('./ContentReviewPage'));
const LiveClassesPage=lazy(()=>import('./SchoolClassesPage'));
const LiveAdminPage=lazy(()=>import('./LiveAdminPage'));
const RolePermissionsPage=lazy(()=>import('./RolePermissionsPage'));
const StaffDutiesPage=lazy(()=>import('./StaffDutiesPage'));

function AdminRoutes({role='ADMIN',workspace,activeTab='dashboard',onNavigate}:Partial<RemoteAppProps>){
 const scope=workspace||(role==='TEACHER'?'SUBJECT_TEACHER':role);
 const policy=useData<{available_roles:{code:string;features:Record<string,boolean>}[]}>('/api/v1/auth/my-roles');
 useEffect(()=>{const refresh=()=>policy.refresh();addEventListener('ah-permissions-changed',refresh);addEventListener('focus',refresh);return()=>{removeEventListener('ah-permissions-changed',refresh);removeEventListener('focus',refresh);};},[]);
 const rights=policy.data?.available_roles.find(r=>r.code===scope)?.features;
 const nativeAdmin=role==='ADMIN'&&scope==='ADMIN';
 const feature=({'users':'users',classrooms:'classrooms','staff-duties':'classrooms','content-review':'publication','content-review-questions':'publication','content-review-images':'publication','content-review-shared':'publication',audit:'operations',logs:'operations','nhat-ky':'operations',monitor:'operations',system:'operations','giam-sat':'operations',health:'operations',operations:'operations'} as Record<string,string>)[activeTab];
 const rootOnly=activeTab==='role-permissions'||activeTab==='content-review-shared';
 if((rootOnly&&!nativeAdmin)||(feature?rights?.[feature]!==true:!nativeAdmin))return <WorkflowFrame role={role} title="Quyền truy cập chức năng" onNavigate={onNavigate}><Load {...policy}/>{!policy.loading&&!policy.error&&<p role="alert">Chức năng này chưa được cấp cho vai trò đang chọn. Thay đổi vai trò và bảng phân quyền chỉ dành cho quản trị viên.</p>}</WorkflowFrame>;
 if(activeTab==='role-permissions')return <RolePermissionsPage onNavigate={onNavigate}/>;
 if(activeTab==='staff-duties')return <StaffDutiesPage onNavigate={onNavigate}/>;
 if(activeTab==='dashboard')return <SchoolDashboard role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='operations')return <ExplorePage role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='profile')return <ProfilePage role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='content-review-shared')return <SharedReviewsPage onNavigate={onNavigate}/>;
 if(activeTab==='content-review')return <ContentReviewPage key={activeTab} onNavigate={onNavigate}/>;
 if(activeTab==='content-review-questions')return <ContentReviewPage key={activeTab} view="questions" onNavigate={onNavigate}/>;
 if(activeTab==='content-review-images')return <ContentReviewPage key={activeTab} view="images" onNavigate={onNavigate}/>;
 if(activeTab==='classrooms')return <LiveClassesPage onNavigate={onNavigate}/>;
 if(['audit','logs','nhat-ky'].includes(activeTab))return <LiveAdminPage view="audit" canReview={rights?.publication===true} onNavigate={onNavigate}/>;
 if(['monitor','system','giam-sat','health'].includes(activeTab))return <LiveAdminPage view="monitor" onNavigate={onNavigate}/>;
 return <LiveAdminPage view="users" nativeAdmin={nativeAdmin} onNavigate={onNavigate}/>;
}

export default function AdminApp(props:Partial<RemoteAppProps>){const tab=['timetable','teacher-requests','guardrails','an-toan','safety'].includes(props.activeTab||'')?'dashboard':props.activeTab||'dashboard';return <HistoryRouteContext.Provider value={tab}><div data-active-tab={tab}><Suspense fallback={<WorkflowFrame role={props.role||'ADMIN'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><AdminRoutes {...props} activeTab={tab}/></Suspense></div></HistoryRouteContext.Provider>;}
