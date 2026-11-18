import {lazy,Suspense,useMemo,useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import {normalizeMapTopics,type MapTopicInput,type MapEdgeInput} from './knowledgeGraph';
import './css/KnowledgeMapPage.css';
import './css/LiveKnowledgeMap.css';
const LiveRecommendation=lazy(()=>import('./LiveRecommendation'));
type Assignment={id:string;classroom_id:string;title:string;status:string;score:number|null;score_max:number;has_quiz:boolean;submitted_at:string|null;due_date:string|null};
const submitted=new Set(['COMPLETED','SUBMITTED','GRADED']);
const stopped=new Set(['CANCELLED','REVOKED']);
export default function LiveKnowledgeMapPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const school=useSchoolClasses();
 const assignments=useData<Assignment[]>('/api/v1/student/assignments');
 const graph=useData<{nodes:MapTopicInput[];edges:MapEdgeInput[]}>('/api/v1/topics/graph-with-mastery');
 const [recommendationsOpen,setRecommendationsOpen]=useState(false);
 const topics=useMemo(()=>normalizeMapTopics(graph.data?.nodes||[]),[graph.data]);
 const assessed=topics.filter(t=>t.mastery!==null);
 const needsReview=assessed.filter(t=>t.mastery!<80).sort((a,b)=>a.mastery!-b.mastery!);
 const classKnown=!school.loading&&!school.error;
 const rows=classKnown?assignments.data?.filter(a=>!school.activeClassId||a.classroom_id===school.activeClassId)||[]:[];
 const known=classKnown&&!assignments.loading&&!assignments.error&&assignments.data!==null;
 const results=rows.filter(a=>submitted.has(a.status)).sort((a,b)=>Date.parse(b.submitted_at||'1970-01-01')-Date.parse(a.submitted_at||'1970-01-01'));
 const pending=rows.filter(a=>!submitted.has(a.status)&&!stopped.has(a.status)).sort((a,b)=>(a.due_date?Date.parse(a.due_date):Infinity)-(b.due_date?Date.parse(b.due_date):Infinity));
 function openAssignment(a:Assignment){school.selectClass(a.classroom_id);const url=new URL(location.href);url.searchParams.delete('catView');url.searchParams.delete('catSession');url.searchParams.set('assignmentId',a.id);url.searchParams.set('classroomId',a.classroom_id);history.replaceState(history.state,'',url);onNavigate?.('assignments');}
 function openTopic(id:string,tab:string){localStorage.setItem('ah_selected_topic_id',id);const url=new URL(location.href);url.searchParams.set('topicId',id);url.searchParams.delete('catView');url.searchParams.delete('catSession');history.replaceState(history.state,'',url);onNavigate?.(tab);}
 return <WorkflowFrame role="STUDENT" title="Kết quả học tập" onNavigate={onNavigate}><div className="student-results">
 <section aria-labelledby="results-recent"><h3 id="results-recent">Kết quả bài đã làm</h3><p>{school.activeClass?'Lớp đang xem: '+school.activeClass.name:'Các bài được giao cho em'}. Điểm bài tập được giữ nguyên theo thang điểm của từng bài.</p><Load {...school}/><Load {...assignments}/>
 {known&&(results.length?<><p>Đã nộp {results.length} bài · {results.filter(a=>a.score===null).length} bài chưa có điểm.</p><div className="workflow-scroll"><table><thead><tr><th scope="col">Bài đã làm</th><th scope="col">Nộp lúc</th><th scope="col">Kết quả</th><th scope="col">Xem lại</th></tr></thead><tbody>{results.slice(0,5).map(a=><tr key={a.id}><td>{a.title}</td><td>{a.submitted_at?new Date(a.submitted_at).toLocaleString('vi-VN'):'Chưa có thời gian nộp'}</td><td>{a.score===null?'Đã nộp · Chưa có điểm':a.score.toFixed(1)+(a.score_max===10?'/10':'%')}</td><td>{a.has_quiz?<WorkspaceAction tab="assignments" onClick={()=>openAssignment(a)}>Xem bài đã nộp</WorkspaceAction>:<span>Bài này chưa hỗ trợ xem lại tại đây</span>}</td></tr>)}</tbody></table></div><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Xem tất cả bài được giao</WorkspaceAction></>:<><h4>Em chưa có kết quả bài được giao{school.activeClass?' trong lớp này':''}.</h4><p>Hoàn thành và nộp một bài giáo viên giao để xem kết quả tại đây.</p><WorkspaceAction tab="assignments" onNavigate={onNavigate}>Xem bài được giao</WorkspaceAction></>)}
 </section>
 <section aria-labelledby="results-next"><h3 id="results-next">Em nên làm gì tiếp theo?</h3>{!known?<p>Đợi kết quả bài được giao tải xong để chọn việc tiếp theo.</p>:pending.length?<><h4>{pending[0].title}</h4><p>Bài chưa hoàn thành{pending[0].due_date?' · Hạn nộp '+new Date(pending[0].due_date).toLocaleString('vi-VN'):''}.</p><WorkspaceAction tab="assignments" onClick={()=>openAssignment(pending[0])}>Làm bài được giao</WorkspaceAction></>:needsReview.length?<><p>Em có thể bắt đầu từ chủ đề cần củng cố: <strong>{needsReview[0].title}</strong>.</p><WorkspaceAction tab="review-3min" onClick={()=>openTopic(needsReview[0].id,'review-3min')}>Bắt đầu ôn chủ đề</WorkspaceAction></>:<><p>Em có thể chọn tài liệu đã được duyệt để học thêm.</p><WorkspaceAction tab="library" onNavigate={onNavigate}>Chọn tài liệu tự học</WorkspaceAction></>}</section>
 <details onToggle={e=>setRecommendationsOpen(e.currentTarget.open)}><summary>Gợi ý học tập bổ sung</summary>{recommendationsOpen&&<Suspense fallback={<p role="status">Đang mở gợi ý…</p>}><LiveRecommendation onNavigate={onNavigate} onReady={graph.refresh}/></Suspense>}</details>
 </div></WorkflowFrame>;
}
