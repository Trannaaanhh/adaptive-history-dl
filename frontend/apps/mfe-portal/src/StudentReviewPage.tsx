import {useState} from 'react';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,Load,useData} from '../../shell/src/components/WorkflowUI';
import NotebookWorkspace from './NotebookWorkspace';
import LiveReviewPage from './LiveReviewPage';
import './StudentReviewPage.css';

type View='cards'|'questions'|'mistakes'|'progress';
export default function StudentReviewPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const [view,setView]=useState<View>('cards');
 return <WorkflowFrame role="STUDENT" title="Ôn tập" onNavigate={onNavigate}>
  <div className="student-review-nav" role="tablist" aria-label="Cách ôn tập">
   <button role="tab" aria-selected={view==='cards'} onClick={()=>setView('cards')}>Thẻ nhớ</button>
   <button role="tab" aria-selected={view==='questions'} onClick={()=>setView('questions')}>Kiểm tra kiến thức</button>
   <button role="tab" aria-selected={view==='mistakes'} onClick={()=>setView('mistakes')}>Câu cần ôn lại</button>
   <button role="tab" aria-selected={view==='progress'} onClick={()=>setView('progress')}>Tiến độ và gợi ý</button>
  </div>
  {view==='cards'&&<NotebookWorkspace initialTab="cards" cardsOnly/>}
  {view==='questions'&&<><LiveReviewPage embedded onNavigate={onNavigate}/><button onClick={()=>onNavigate?.('cat')}>Bắt đầu kiểm tra thích ứng</button></>}
  {view==='mistakes'&&<Mistakes/>}
  {view==='progress'&&<><p>Xem chủ đề cần ôn, kết quả kiểm tra và gợi ý học tiếp.</p><button onClick={()=>onNavigate?.('map')}>Mở bản đồ tiến độ</button></>}
 </WorkflowFrame>;
}

function Mistakes(){
 const notes=useData<{id:string;title:string;content:string}[]>('/api/v1/student/notes');
 const rows=notes.data?.filter(note=>note.title.startsWith('[Ôn lại] '))??[];
 return <div className="student-review-mistakes"><p>Các ghi chú ôn lại được tạo sau khi em trả lời sai trong phần ôn tập nhanh. Đây không phải danh sách mọi câu sai trong bài tập hoặc CAT.</p><Load {...notes}/>{!notes.loading&&!notes.error&&rows.length===0&&<p>Chưa có câu hỏi ôn tập nhanh nào trả lời sai.</p>}{rows.map(note=><article key={note.id}><h3>{note.title.replace('[Ôn lại] ','')}</h3><p>{note.content}</p></article>)}</div>;
}
