import {useMemo} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {useSchoolClasses} from '../../shell/src/components/SchoolContext';
import {WorkflowFrame,Load,useData} from '../../shell/src/components/WorkflowUI';
import './StudentTodayPage.css';

type Resource={id:string;title:string;progress:{state:string;percent:number}};
type Assignment={id:string;title:string;classroom_id:string;status:string;due_date:string|null};
type Card={id:string;due_at:string};

export default function StudentTodayPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const school=useSchoolClasses();
 const grade=school.activeClass?.grade||12;
 const resources=useData<{items:Resource[]}>('/api/v1/library/resources?grade='+grade+'&sort=continue&page=1');
 const assignments=useData<Assignment[]>('/api/v1/student/assignments');
 const cards=useData<Card[]>('/api/v1/student/flashcards');
 const continueResource=resources.data?.items.find(item=>item.progress.state==='IN_PROGRESS')||resources.data?.items[0];
 const dueCards=useMemo(()=>cards.data?.filter(card=>Date.parse(card.due_at)<=Date.now()).length??0,[cards.data]);
 const pending=assignments.data?.filter(item=>item.status!=='COMPLETED'&&(!school.activeClassId||item.classroom_id===school.activeClassId))??[];
 function openResource(id:string){const url=new URL(location.href);url.searchParams.set('document',id);history.replaceState(null,'',url);onNavigate?.('library');}
 return <WorkflowFrame role="STUDENT" title="Hôm nay" onNavigate={onNavigate}>
  <div className="student-today">
   <section className="student-today__focus"><h3>Học tiếp từ chỗ đã dừng</h3><Load {...resources}/>{continueResource?<><h4>{continueResource.title}</h4><p>{continueResource.progress.state==='IN_PROGRESS'?`Đã học ${continueResource.progress.percent}%`:'Bài học có thể bắt đầu ngay'}</p><button onClick={()=>openResource(continueResource.id)}>Tiếp tục học</button></>:!resources.loading&&!resources.error&&<><p>Chưa có học liệu đã xuất bản cho khối {grade}.</p><button onClick={()=>onNavigate?.('explore')}>Khám phá học liệu</button></>}</section>
   <div className="student-today__grid">
    <section><h3>Thẻ cần ôn</h3><Load {...cards}/><p>{dueCards} thẻ đến hạn hôm nay.</p><button onClick={()=>onNavigate?.('review')}>Ôn thẻ</button></section>
    <section><h3>Bài của lớp</h3><Load {...assignments}/><p>{pending.length} bài chưa nộp{school.activeClass?' trong '+school.activeClass.name:''}.</p>{pending.slice(0,2).map(item=><p key={item.id}>{item.title}{item.due_date?' · Hạn '+new Date(item.due_date).toLocaleDateString('vi-VN'):''}</p>)}<button onClick={()=>onNavigate?.('my-classes')}>Vào lớp của tôi</button></section>
    <section><h3>Tiết học sắp tới</h3><p>Chưa có thời khóa biểu được công bố trong hệ thống.</p><button onClick={()=>onNavigate?.('my-classes')}>Xem lớp</button></section>
   </div>
   <button className="student-today__progress" onClick={()=>onNavigate?.('map')}>Xem tiến độ và gợi ý học tiếp</button>
  </div>
 </WorkflowFrame>;
}
