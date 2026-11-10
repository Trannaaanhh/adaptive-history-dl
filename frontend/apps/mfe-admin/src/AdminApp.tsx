import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import {lazy,Suspense} from 'react';
import {SchoolDashboard,TeacherRequestsPage,ExplorePage} from '../../shell/src/components/SchoolWorkspace';

import {HistoryRouteContext} from '../../shell/src/components/HistoryChrome';
import type {RemoteAppProps} from '@adaptive-history/shared-types';

const ProfilePage=lazy(()=>import('../../mfe-portal/src/LiveProfilePage'));
const TimetablePage=lazy(()=>import('../../mfe-teacher/src/TimetablePage'));
const ContentReviewPage=lazy(()=>import('./ContentReviewPage'));
const LiveClassesPage=lazy(()=>import('./SchoolClassesPage'));
const LiveAdminPage=lazy(()=>import('./LiveAdminPage'));
const RolePermissionsPage=lazy(()=>import('./RolePermissionsPage'));
const StaffDutiesPage=lazy(()=>import('./StaffDutiesPage'));

function AdminRoutes({role='ADMIN',activeTab='dashboard',onNavigate}:Partial<RemoteAppProps>){
 if(role!=='ADMIN')return <p role="alert">Cần đăng nhập tài khoản quản trị viên.</p>;
 if(activeTab==='role-permissions')return <RolePermissionsPage onNavigate={onNavigate}/>;
 if(activeTab==='timetable')return <TimetablePage scope='ADMIN' onNavigate={onNavigate}/>;
 if(activeTab==='staff-duties')return <StaffDutiesPage onNavigate={onNavigate}/>;
 if(activeTab==='dashboard')return <SchoolDashboard role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='teacher-requests')return <TeacherRequestsPage onNavigate={onNavigate}/>;
 if(activeTab==='operations')return <ExplorePage role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='profile')return <ProfilePage role="ADMIN" onNavigate={onNavigate}/>;
 if(activeTab==='content-review')return <ContentReviewPage onNavigate={onNavigate}/>;
 if(activeTab==='classrooms')return <LiveClassesPage onNavigate={onNavigate}/>;
 if(['audit','logs','nhat-ky'].includes(activeTab))return <LiveAdminPage view="audit" onNavigate={onNavigate}/>;
 if(['guardrails','an-toan','safety'].includes(activeTab))return <LiveAdminPage view="guardrails" onNavigate={onNavigate}/>;
 if(['monitor','system','giam-sat','health'].includes(activeTab))return <LiveAdminPage view="monitor" onNavigate={onNavigate}/>;
 return <LiveAdminPage view="users" onNavigate={onNavigate}/>;
}

export default function AdminApp(props:Partial<RemoteAppProps>){return <HistoryRouteContext.Provider value={props.activeTab||'dashboard'}><div data-active-tab={props.activeTab||'dashboard'}><Suspense fallback={<WorkflowFrame role={props.role||'ADMIN'} title="Đang tải nội dung" onNavigate={props.onNavigate}><p role="status">Đang tải nội dung…</p></WorkflowFrame>}><AdminRoutes {...props}/></Suspense></div></HistoryRouteContext.Provider>;}
