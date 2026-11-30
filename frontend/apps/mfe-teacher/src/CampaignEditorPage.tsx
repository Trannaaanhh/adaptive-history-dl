import {useState} from 'react';
import {apiFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load,useAction,Feedback} from '../../shell/src/components/WorkflowUI';
import {bookLabel} from '../../shell/src/components/SchoolContext';
import {BookField} from '../../shell/src/components/CatalogFields';

type Event={id:string;title:string;date:string;status:string;source_url:string;geometry?:{curriculum?:{grade:number;textbook:string;chapter:string;lesson:string}}};
export default function CampaignEditorPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const graph=useData<{nodes:{id:string;title:string}[]}>('/api/v1/topics/graph');
 const events=useData<Event[]>('/api/v1/learning/campaign-events'),action=useAction();
 const [textbook,setTextbook]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,f=new FormData(form);
  await action.run(async()=>{
   let points=[];const raw=String(f.get('points')||'').trim();
   if(raw){try{points=JSON.parse(raw);}catch{throw Error('Tọa độ phải là mảng các cặp [kinh độ, vĩ độ].');}}
   await apiFetch('/api/v1/teacher/campaign-events',{method:'POST',body:JSON.stringify({
    topic_id:f.get('topic_id'),title:f.get('title'),date:f.get('date'),description:f.get('description'),source_url:f.get('source_url'),points,
    curriculum:{grade:Number(f.get('grade')),textbook,chapter:f.get('chapter'),lesson:f.get('lesson')},
   })});form.reset();setTextbook('');events.refresh();action.setMessage('Đã gửi mốc sự kiện chờ quản trị viên duyệt.');
  });
 }
 return <WorkflowFrame role="TEACHER" title="Biên soạn niên biểu lịch sử" onNavigate={onNavigate}>
  <p>Tạo các mốc sự kiện theo bộ sách, chương và bài học. Sau khi quản trị viên duyệt, học sinh chọn đúng bài tại Khám phá → Niên biểu lịch sử để xem. Diễn biến chiến dịch là một loại nội dung có thể biên soạn ở đây, không phải một chức năng chiến đấu.</p>
  <Feedback {...action}/><form onSubmit={submit}><fieldset disabled={action.busy}><legend>Phạm vi bài học</legend>
   <div className="workflow-row"><label>Khối<select name="grade" defaultValue="12">{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Bộ sách<BookField value={textbook} onChange={setTextbook}/></label></div>
   <label>Chương<input name="chapter" required maxLength={200} placeholder="Tên chương đúng trong bộ sách"/></label>
   <label>Bài học<input name="lesson" required maxLength={200} placeholder="Tên bài học đúng trong chương"/></label>
   <label>Chủ đề liên quan<select name="topic_id" required><option value="">Chọn chủ đề</option>{graph.data?.nodes.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label><Load {...graph}/>
   <label>Tên mốc sự kiện<input name="title" required maxLength={200}/></label><label>Ngày diễn ra<input type="date" name="date" required/></label>
   <label>Diễn biến<textarea name="description" required minLength={10} maxLength={10000}/></label><label>URL tư liệu nguồn<input type="url" name="source_url" required/></label>
   <details><summary>Tọa độ chiến dịch — tùy chọn</summary><label>Mảng tọa độ [kinh độ, vĩ độ]<textarea name="points" placeholder="Chỉ nhập khi có tư liệu bản đồ đối chiếu"/></label></details>
   <button>Gửi mốc sự kiện để duyệt</button></fieldset></form>
  <h3>Các mốc bạn được phép xem</h3><Load {...events}/>{events.data?.length===0&&<p>Chưa có mốc sự kiện.</p>}
  {events.data?.map(e=><article key={e.id}><strong>{e.date} · {e.title}</strong><p>{e.geometry?.curriculum?`${bookLabel(e.geometry.curriculum.textbook)} · ${e.geometry.curriculum.chapter} · ${e.geometry.curriculum.lesson}`:'Chưa phân loại bộ sách/chương/bài'}</p><p>{{PENDING:'Chờ duyệt',PUBLISHED:'Đã xuất bản',REJECTED:'Bị từ chối'}[e.status]||e.status} · <a href={e.source_url} target="_blank" rel="noreferrer">Nguồn</a></p><ClassificationEditor event={e} refresh={events.refresh}/></article>)}
 </WorkflowFrame>;
}

function ClassificationEditor({event,refresh}:{event:Event;refresh:()=>void}){
 const scope=event.geometry?.curriculum;
 const [book,setBook]=useState(scope?.textbook||'');
 const action=useAction();
 return <details><summary>Phân loại bộ sách/chương/bài</summary><p>Đổi phân loại sẽ gửi mốc sự kiện về trạng thái chờ duyệt. Nội dung và tọa độ được giữ nguyên.</p><Feedback {...action}/>
  <form onSubmit={e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);
   if(!window.confirm('Lưu phân loại và gửi mốc sự kiện chờ duyệt lại?'))return;
   void action.run(async()=>{await apiFetch('/api/v1/teacher/campaign-events/'+event.id+'/curriculum',{method:'PATCH',body:JSON.stringify({grade:Number(f.get('grade')),textbook:book,chapter:f.get('chapter'),lesson:f.get('lesson')})});refresh();action.setMessage('Đã lưu phân loại. Quản trị viên cần duyệt trước khi học sinh xem.');});
  }}><fieldset disabled={action.busy}><label>Khối<select name="grade" defaultValue={scope?.grade||12}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Bộ sách<BookField value={book} onChange={setBook}/></label><label>Chương<input name="chapter" required maxLength={200} defaultValue={scope?.chapter||''}/></label><label>Bài học<input name="lesson" required maxLength={200} defaultValue={scope?.lesson||''}/></label><button>Lưu phân loại</button></fieldset></form>
 </details>;
}
