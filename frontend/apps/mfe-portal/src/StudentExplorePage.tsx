import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import ResourceLibrary from './ResourceLibrary';

export default function StudentExplorePage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 return <WorkflowFrame role="STUDENT" title="Khám phá" onNavigate={onNavigate}>
  <p>Tìm học liệu đã xuất bản theo chủ đề, giai đoạn lịch sử và khối lớp.</p>
  <div className="student-explore-links">
   <button onClick={()=>onNavigate?.('map')}>Mở bản đồ tri thức</button>
   <button onClick={()=>onNavigate?.('campaign')}>Xem timeline lịch sử</button>
  </div>
  <ResourceLibrary/>
 </WorkflowFrame>;
}
