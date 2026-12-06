import {useState} from 'react';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,WorkspaceAction} from '../../shell/src/components/WorkflowUI';
import './SchoolReports.css';
import {selectedWorkspace} from '../../shell/src/components/RoleContextSwitcher';

type Student={id:string;name:string;topic_scores:Record<string,number|null>};
type Support={id:string;name:string;diagnosis:string;recommendation:string;gap_topics?:string[];review_topics?:string[]};
type Overview={class_id:string|null;classes:{id:string;name:string}[];topics:{id:string;title:string}[];heatmap:Student[];support_students:Support[]};
const studentName=(name:string)=>name.replace(/\s*\(Học sinh\)\s*$/u,'');
const level=(score:number|null|undefined)=>score==null?'unmeasured':score<60?'low':score<80?'review':'strong';

export default function SchoolReportsPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>) {
  const school=useSchoolClasses();const classId=school.activeClassId;const setClassId=school.selectClass;const[supportOnly,setSupportOnly]=useState(false);
  const overview=useData<Overview>('/api/v1/teacher/overview'+(classId?'?class_id='+classId:''));
  const data=overview.data;
  const rows=data?.heatmap.filter(student=>!supportOnly||data.support_students.some(s=>s.id===student.id))||[];
  const topicsInRange=(id:string,min:number,max:number)=>{
    const student=data?.heatmap.find(s=>s.id===id);
    return data?.topics.filter(topic=>{const score=student?.topic_scores[topic.id];return score!=null&&score>=min&&score<max;}).map(topic=>topic.title)||[];
  };
  const support=data?.support_students.map(student=>({
    ...student,gaps:student.gap_topics??topicsInRange(student.id,0,60),reviews:student.review_topics??topicsInRange(student.id,60,80),
  }))||[];
  function csv() {
    if(!data)return;
    const cell=(value:unknown)=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
    const text=[['Học sinh',...data.topics.map(topic=>topic.title)],...rows.map(student=>[
      studentName(student.name),...data.topics.map(topic=>student.topic_scores[topic.id]??''),
    ])].map(row=>row.map(cell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download='muc-do-nam-bai-theo-chu-de.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <WorkflowFrame role="TEACHER" title="Báo cáo học tập của lớp" onNavigate={onNavigate}>
    <Load {...overview}/>
    {data&&<label>Lớp được phép xem báo cáo<select value={classId||data.class_id||''} onChange={e=>setClassId(e.target.value)}>{!data.classes.length&&<option value="">Chưa có lớp trong phạm vi</option>}{data.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <p>Ưu tiên học sinh cần hỗ trợ bên dưới. Mức độ nắm bài từ mô hình khác với điểm bài tập và tiến độ đọc; chưa đánh giá không phải điểm 0.</p>
    <section className="report-support"><h3>Nhận xét và gợi ý</h3>
      {!!support.length?<div className="workflow-scroll report-support-table" role="region" aria-label="Nhận xét học sinh" tabIndex={0}>
        <table><thead><tr><th scope="col">Học sinh</th><th scope="col">Cần hỗ trợ<br/><small>&lt; 60%</small></th><th scope="col">Cần củng cố<br/><small>60–79%</small></th><th scope="col">Gợi ý ôn tập</th></tr></thead>
          <tbody>{support.map(student=><tr key={student.id}>
            <th scope="row">{studentName(student.name)}</th>
            <td><span className="report-count is-low">{student.gaps.length}</span></td>
            <td><span className="report-count is-review">{student.reviews.length}</span></td>
            <td><ul>{[...student.gaps,...student.reviews].slice(0,3).map((topic,index)=><li key={index}>{topic}</li>)}</ul></td>
          </tr>)}</tbody>
        </table>
      </div>:!overview.loading&&!overview.error&&<p>Chưa có học sinh cần hỗ trợ.</p>}
      {selectedWorkspace()==='SUBJECT_TEACHER'&&<WorkspaceAction tab="assignments" disabled={!support.length} onNavigate={onNavigate}>Giao bài ôn tập</WorkspaceAction>}
    </section>
    <details><summary>Xem bảng mức độ nắm bài theo chủ đề</summary>
    <section className="class-report"><h3>Mức độ nắm bài theo chủ đề</h3>
      <div className="report-legend" aria-label="Mức đánh giá">
        <span><i className="is-strong"/>Vững ≥ 80%</span><span><i className="is-review"/>Củng cố 60–79%</span>
        <span><i className="is-low"/>Hỗ trợ &lt; 60%</span><span><i className="is-unmeasured"/>Chưa đánh giá</span>
      </div>
      <div className="report-toolbar"><label><input type="checkbox" checked={supportOnly} onChange={event=>setSupportOnly(event.target.checked)}/>Cần hỗ trợ hoặc củng cố</label>
        <button disabled={!rows.length} onClick={csv}>Xuất CSV</button>
      </div>
      <div className="workflow-scroll report-heatmap" role="region" aria-label="Bảng mức độ nắm bài" tabIndex={0}>
        <table><thead><tr><th scope="col">Học sinh</th>{data?.topics.map(topic=><th scope="col" key={topic.id}>{topic.title}</th>)}</tr></thead>
          <tbody>{rows.map(student=><tr key={student.id}><th scope="row">{studentName(student.name)}</th>{data?.topics.map(topic=>{
            const score=student.topic_scores[topic.id];return <td key={topic.id} className={`report-score is-${level(score)}`}>{score==null?'—':score+'%'}</td>;
          })}</tr>)}</tbody>
        </table>
      </div>
      {!overview.loading&&!overview.error&&!rows.length&&<p>Chưa có kết quả đánh giá.</p>}
    </section>
    </details>

  </WorkflowFrame>;
}
