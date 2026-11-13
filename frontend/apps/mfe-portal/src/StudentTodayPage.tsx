import {useMemo} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import {WorkflowFrame,Load,useData,GettingStarted,TaskOverview,WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import './StudentTodayPage.css';
type Resource={id:string;title:string;progress:{state:string;percent:number}};
type Assignment={id:string;title:string;classroom_id:string;status:string;due_date:string|null};
type Card={id:string;due_at:string};
const finished=new Set(['COMPLETED','SUBMITTED','GRADED','CANCELLED','REVOKED']);
export default function StudentTodayPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const school=useSchoolClasses(),grade=school.activeClass?.grade||12;
 const query=new URLSearchParams({grade:String(grade),sort:'continue',page:'1'});if(school.activeClass?.textbook)query.set('textbook',school.activeClass.textbook);
 const resources=useData<{items:Resource[]}>('/api/v1/library/resources?'+query);
 const assignments=useData<Assignment[]>('/api/v1/student/assignments'),cards=useData<Card[]>('/api/v1/student/flashcards');
 const continueResource=resources.data?.items.find(r=>r.progress.state==='IN_PROGRESS')||resources.data?.items[0];
 const dueCards=useMemo(()=>cards.data?.filter(c=>Date.parse(c.due_at)<=Date.now()).length??null,[cards.data]);
 const pending=assignments.data?.filter(a=>!finished.has(a.status)&&(!school.activeClassId||a.classroom_id===school.activeClassId))??[];
 function openResource(id:string){const url=new URL(location.href);url.searchParams.set('document',id);history.replaceState(history.state,'',url);onNavigate?.('library');}
 function openAssignment(a:Assignment){school.selectClass(a.classroom_id);const url=new URL(location.href);url.searchParams.set('assignmentId',a.id);url.searchParams.set('classroomId',a.classroom_id);history.replaceState(history.state,'',url);onNavigate?.('assignments');}
 const classKnown=!school.loading&&!school.error,workKnown=!assignments.loading&&!assignments.error&&!!assignments.data;
 return <WorkflowFrame role="STUDENT" title="Việc cần làm" onNavigate={onNavigate}><div className="student-today">
 <TaskOverview priority={<><Load {...school}/><Load {...assignments}/>{classKnown&&school.classes.length===0?<><h3>Tham gia lớp để nhận bài</h3><p>Nhập mã giáo viên cung cấp, rồi chờ được chấp nhận. Em vẫn có thể tự học từ học liệu đã xuất bản.</p><WorkspaceAction tab="my-classes" onNavigate={onNavigate}>Nhập mã lớp</WorkspaceAction></>:workKnown?pending.length?<><h3>{pending[0].title}</h3><p>Bài được giao{school.activeClass?' · '+school.activeClass.name:''}{pending[0].due_date?' · Hạn '+new Date(pending[0].due_date).toLocaleString('vi-VN'):''}</p><p>Còn {pending.length} bài cần hoàn thành trong phạm vi đang xem.</p><WorkspaceAction tab="assignments" onNavigate={onNavigate} onClick={()=>openAssignment(pending[0])}>Mở bài được giao</WorkspaceAction></>:<><h3>Không còn bài cần nộp</h3><p>Em có thể xem kết quả bài đã nộp hoặc chọn nội dung tự học.</p><WorkspaceAction tab="library" onNavigate={onNavigate}>Chọn bài để tự học</WorkspaceAction></>:<h3>Đang cập nhật việc cần làm</h3>}</>}
 ongoing={<><h3>Học tiếp từ chỗ đã dừng</h3><Load {...resources}/>{continueResource?<><h4>{continueResource.title}</h4><p>{continueResource.progress.state==='IN_PROGRESS'?`Tiến độ hoạt động học: ${continueResource.progress.percent}%`:'Bài học chưa bắt đầu'}</p><WorkspaceAction tab="library" onNavigate={onNavigate} onClick={()=>openResource(continueResource.id)}>{continueResource.progress.state==='IN_PROGRESS'?'Tiếp tục học':'Bắt đầu học'}</WorkspaceAction></>:!resources.loading&&!resources.error&&<><p>Chưa có học liệu phù hợp được xuất bản. Thử bộ lọc khác trong thư viện hoặc hỏi giáo viên.</p><WorkspaceAction tab="library" onNavigate={onNavigate}>Xem thư viện tự học</WorkspaceAction></>}</>}
 other={<><Load {...cards}/>{!cards.loading&&!cards.error&&dueCards!==null&&<p>{dueCards} thẻ đến hạn ôn. Đây là hoạt động ôn tập, không phải điểm bài tập.</p>}<WorkspaceAction tab="review" onNavigate={onNavigate}>Ôn thẻ nhớ</WorkspaceAction><WorkspaceAction tab="map" onNavigate={onNavigate}>Xem kết quả và gợi ý học tiếp</WorkspaceAction><WorkspaceAction tab="chat" onNavigate={onNavigate}>Hỏi trợ lý học tập</WorkspaceAction></>}/>
 <GettingStarted onNavigate={onNavigate} steps={[{label:'Tham gia lớp học',done:classKnown?school.classes.length>0:null,tab:'my-classes'},{label:'Mở bài giáo viên giao',done:workKnown?assignments.data!.length>0:null,tab:'assignments'},{label:'Học và nộp bài',done:workKnown?assignments.data!.some(a=>['COMPLETED','SUBMITTED','GRADED'].includes(a.status)):null,tab:'assignments'}]}/>
 </div></WorkflowFrame>;
}
