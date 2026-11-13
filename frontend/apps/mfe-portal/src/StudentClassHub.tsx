import {useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import TimedAssignments from './TimedAssignments';

type Tab='assignments'|'schedule'|'room';
export default function StudentClassHub({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const school=useSchoolClasses();
 const [tab,setTab]=useState<Tab>('assignments');
 return <WorkflowFrame role="STUDENT" title="Lớp của tôi" onNavigate={onNavigate}>
  <p>{school.activeClass?`${school.activeClass.name} · ${school.activeClass.school_year}`:'Bạn chưa chọn lớp học.'}</p>
  <button onClick={()=>onNavigate?.('class-join')}>Xem lớp và yêu cầu tham gia</button>
  <div className="student-review-nav" role="tablist" aria-label="Nội dung lớp học">
   <button role="tab" aria-selected={tab==='assignments'} onClick={()=>setTab('assignments')}>Bài của lớp</button>
   <button role="tab" aria-selected={tab==='schedule'} onClick={()=>setTab('schedule')}>Lịch học</button>
   <button role="tab" aria-selected={tab==='room'} onClick={()=>setTab('room')}>Phòng tương tác</button>
  </div>
  {tab==='assignments'&&<TimedAssignments/>}
  {tab==='schedule'&&<p>Trang này chưa có dữ liệu thời khóa biểu để xác nhận lịch học. Hãy liên hệ giáo viên của lớp.</p>}
  {tab==='room'&&<p>Trang này chưa có dữ liệu phòng đang mở. Sử dụng mã hoặc liên kết phòng do giáo viên cung cấp.</p>}
 </WorkflowFrame>;
}
