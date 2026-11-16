import {useState} from 'react';
import NavigationDropdown from '../../shell/src/components/NavigationDropdown';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import TimedAssignments from './TimedAssignments';

type Tab='assignments'|'room';
export default function StudentClassHub({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const school=useSchoolClasses();
 const [tab,setTab]=useState<Tab>('assignments');
 return <WorkflowFrame role="STUDENT" title="Lớp của tôi" onNavigate={onNavigate}>
  <p>{school.activeClass?`${school.activeClass.name} · ${school.activeClass.school_year}`:'Bạn chưa chọn lớp học.'}</p>
  <button onClick={()=>onNavigate?.('class-join')}>Xem lớp và yêu cầu tham gia</button>
  <NavigationDropdown label="Nội dung lớp" activeKey={tab} items={[{key:'assignments',label:'Bài của lớp'},{key:'room',label:'Phòng tương tác'}]} onSelect={key=>setTab(key as Tab)}/>
  {tab==='assignments'&&<TimedAssignments/>}
  {tab==='room'&&<p>Trang này chưa có dữ liệu phòng đang mở. Sử dụng mã hoặc liên kết phòng do giáo viên cung cấp.</p>}
 </WorkflowFrame>;
}
