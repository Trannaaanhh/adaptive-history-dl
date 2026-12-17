import './css/TeacherStudio.css';
import {useEffect,useState} from 'react';

type Props={id:string;path:any;activities:any[];pages?:any[];pageKind?:string;onChange:(path:any,activities:any[])=>void;readonly:boolean;onValidityChange?:(valid:boolean)=>void};
const reorder=(items:any[],index:number,offset:number)=>{const next=[...items];[next[index],next[index+offset]]=[next[index+offset],next[index]];return next;};
const quizCount=(a:any)=>(a.question_ids||[]).length+(a.custom_questions||[]).length;
const customQuestionValid=(q:any)=>{const options=(q.options||[]).map((o:string)=>o.trim());return !!q.content?.trim()&&options.length===4&&options.every((o:string)=>o)&&new Set(options.map((o:string)=>o.toLowerCase())).size===4&&Number.isInteger(q.correct_index)&&q.correct_index>=0&&q.correct_index<4;};
const emptyQuestion=()=>({id:crypto.randomUUID(),content:'',options:['','','',''],correct_index:0,explanation:''});

function QuizAuthoring({a,onChange}:{a:any;onChange:(key:string,value:any)=>void}){
  const custom:any[]=a.custom_questions||[],legacy:string[]=a.question_ids||[],total=quizCount(a);
  const setQuestion=(id:string,patch:any)=>onChange('custom_questions',custom.map(q=>q.id===id?{...q,...patch}:q));
  return <div className="path-quiz-author">
    <div className="path-quiz-selection"><strong>Đã có {total}/40 câu</strong><span>Tối thiểu 5 câu · mỗi câu có đúng một đáp án đúng</span></div>
    {legacy.length>0&&<p className="path-quiz-legacy">Bài này còn {legacy.length} câu cũ chọn từ ngân hàng câu hỏi. <button type="button" onClick={()=>{if(confirm('Bỏ '+legacy.length+' câu cũ chọn từ ngân hàng khỏi bài ôn tập này?'))onChange('question_ids',[]);}}>Bỏ các câu cũ</button></p>}
    {custom.length===0&&<p>Chưa có câu hỏi. Bấm “Thêm câu hỏi” để nhập câu ôn tập đầu tiên.</p>}
    {custom.map((q,index)=><details key={q.id} open={!customQuestionValid(q)} className="path-quiz-question">
      <summary>Câu {legacy.length+index+1}: {q.content.trim()||'Chưa nhập nội dung'}{!customQuestionValid(q)&&<em> — cần bổ sung</em>}</summary>
      <label>Nội dung câu hỏi<textarea required maxLength={1000} rows={3} value={q.content} onChange={e=>setQuestion(q.id,{content:e.target.value})}/></label>
      <fieldset><legend>Bốn phương án — chọn nút tròn ở đáp án đúng</legend>
        {q.options.map((option:string,i:number)=><div className="path-quiz-option" key={i}>
          <input type="radio" name={'correct-'+q.id} aria-label={'Đáp án đúng là phương án '+'ABCD'[i]} checked={q.correct_index===i} onChange={()=>setQuestion(q.id,{correct_index:i})}/>
          <label>Phương án {'ABCD'[i]}<input required maxLength={500} value={option} onChange={e=>setQuestion(q.id,{options:q.options.map((o:string,j:number)=>j===i?e.target.value:o)})}/></label>
        </div>)}
      </fieldset>
      <label>Giải thích đáp án (tùy chọn)<textarea maxLength={1000} rows={2} value={q.explanation||''} onChange={e=>setQuestion(q.id,{explanation:e.target.value})}/></label>
      <button type="button" onClick={()=>{if(confirm('Xóa câu hỏi này khỏi bài ôn tập?'))onChange('custom_questions',custom.filter(x=>x.id!==q.id));}}>Xóa câu này</button>
    </details>)}
    <button type="button" disabled={total>=40} onClick={()=>onChange('custom_questions',[...custom,emptyQuestion()])}>Thêm câu hỏi</button>
    {total<5&&<small role="status">Cần thêm {5-total} câu nữa để đủ điều kiện lưu.</small>}
  </div>;
}
export default function LearningPathEditor({id,path,activities,pages=[],pageKind='READER',onChange,readonly,onValidityChange}:Props){
 const value=path||{enabled:false,description:'',objectives:'',groups:[]};
  const [links,setLinks]=useState<Record<string,string>>({}),[selectedGroup,setSelectedGroup]=useState(''),[selectedLesson,setSelectedLesson]=useState(''),[tab,setTab]=useState('outline');

 const activeGroup=value.groups.find((g:any)=>g.id===selectedGroup)||value.groups[0];
 const activeLesson=activeGroup?.lessons?.find((l:any)=>l.id===selectedLesson);
 function select(gid:string,lid=''){setSelectedGroup(gid);setSelectedLesson(lid);}
 const pageMissing=value.groups.flatMap((g:any)=>[...(!g.title.trim()?[{gid:g.id,lid:'',text:'Chủ đề chưa có tên'}]:[]),...(g.lessons||[]).flatMap((l:any)=>!l.title.trim()||!l.page_from||!l.page_to||l.page_from>l.page_to||l.page_to>pages.length?[{gid:g.id,lid:l.id,text:(l.title||'Bài chưa có tên')+' — cần tên và phạm vi trang hợp lệ'}]:[])]);
 const activityMissing=value.enabled?value.groups.flatMap((g:any)=>(g.lessons||[]).flatMap((l:any)=>l.steps.flatMap((sid:string)=>{const a=activities.find(x=>x.id===sid);const invalid=!a||!a.title.trim()||(a.kind==='video'?!(/^[A-Za-z0-9_-]{11}$/.test(a.youtube_id||'')&&a.channel?.trim()&&Number.isInteger(a.duration_seconds)&&a.duration_seconds>0&&a.duration_seconds<=21600):(quizCount(a)<5||quizCount(a)>40||new Set(a.question_ids||[]).size!==(a.question_ids||[]).length||!(a.custom_questions||[]).every(customQuestionValid)));return invalid?[{gid:g.id,lid:l.id,tab:'activities',text:(l.title||'Bài học')+' — bổ sung '+(a?.kind==='quiz'?'ít nhất 5 câu ôn tập':'thông tin video')}]:[]}))):[];
 const missing=[...pageMissing,...activityMissing];
 const valid=missing.length===0&&(!value.enabled||pages.length>0&&value.groups.length>0&&value.groups.every((g:any)=>g.lessons?.length>0));
 useEffect(()=>{onValidityChange?.(valid);},[valid,onValidityChange]);
 const update=(p:any=value,a:any[]=activities)=>onChange(p,a);
 const groupChange=(gid:string,patch:any)=>update({...value,groups:value.groups.map((g:any)=>g.id===gid?{...g,...patch}:g)});
 const lessonChange=(g:any,lid:string,patch:any)=>groupChange(g.id,{lessons:g.lessons.map((l:any)=>l.id===lid?{...l,...patch}:l)});
 const changeStep=(sid:string,key:string,v:any)=>update(value,activities.map(a=>a.id===sid?{...a,[key]:v}:a));
 function removeSteps(ids:string[]){return activities.filter(a=>!ids.includes(a.id));}
 function addPair(g:any,l:any){const video=crypto.randomUUID(),quiz=crypto.randomUUID();const next={...value,groups:value.groups.map((x:any)=>x.id===g.id?{...x,lessons:x.lessons.map((y:any)=>y.id===l.id?{...y,steps:[...y.steps,video,quiz]}:y)}:x)};update(next,[...activities,{id:video,kind:'video',title:'',page:l.page_from||1,required:false,youtube_id:'',channel:'',duration_seconds:0},{id:quiz,kind:'quiz',title:'Câu hỏi ôn tập',page:l.page_from||1,required:false,question_ids:[],custom_questions:[]}]);}
 function stepFields(sid:string){const a=activities.find(x=>x.id===sid);if(!a)return <p key={sid} role="alert">Không tìm thấy bước học {sid}</p>;
  return <fieldset key={sid}><legend>{a.kind==='video'?'Video YouTube':'Ôn tập · tối thiểu 80%'}</legend><label>Tên bước<input required maxLength={200} value={a.title} onChange={e=>changeStep(sid,'title',e.target.value)}/></label>{a.kind==='video'?<>
   <label>Đường dẫn YouTube<input required type="url" value={links[sid]??(a.youtube_id?'https://www.youtube.com/watch?v='+a.youtube_id:'')} onChange={e=>{setLinks({...links,[sid]:e.target.value});try{const url=new URL(e.target.value);const allowed=['youtube.com','www.youtube.com','m.youtube.com','youtu.be'];const video=url.protocol==='https:'&&allowed.includes(url.hostname)?url.hostname==='youtu.be'?url.pathname.slice(1):url.searchParams.get('v')||url.pathname.split('/').pop():'';changeStep(sid,'youtube_id',video||'');}catch{changeStep(sid,'youtube_id','');}}}/></label>
   <label>Tên kênh<input required maxLength={200} value={a.channel||''} onChange={e=>changeStep(sid,'channel',e.target.value)}/></label><label>Thời lượng đã kiểm tra (giây)<input required type="number" min={1} max={21600} value={a.duration_seconds||''} onChange={e=>changeStep(sid,'duration_seconds',Number(e.target.value))}/></label>{a.youtube_id&&<a href={'https://www.youtube.com/watch?v='+a.youtube_id} target="_blank" rel="noreferrer">Mở kiểm tra video trên YouTube</a>}
  </>:<QuizAuthoring a={a} onChange={(key,v)=>changeStep(sid,key,v)}/>}</fieldset>;
 }
 return <fieldset disabled={readonly} className="learning-path-editor"><legend>Chủ đề, bài học và phạm vi trang</legend>
  {!pages.length&&<p role="alert">Tài liệu chưa có trang đọc. Chờ nhận dạng hoàn tất trước khi nhập phạm vi trang.</p>}<p className="path-intro">Thêm chủ đề, thêm bài học rồi nhập trang của từng bài. Video và câu hỏi có thể bổ sung sau.</p><nav className="path-tabs" aria-label="Các bước thiết kế"><button type="button" aria-pressed={tab==='outline'} onClick={()=>setTab('outline')}>1. Lập mục lục</button><button type="button" aria-pressed={tab==='activities'} onClick={()=>setTab('activities')}>2. Video và ôn tập</button><button type="button" aria-pressed={tab==='preview'} onClick={()=>setTab('preview')}>3. Xem trước</button></nav>{missing.length>0&&<details className="path-missing"><summary>Còn {missing.length} mục cần bổ sung trước khi lưu</summary>{missing.map((item:any,i:number)=><button key={i} type="button" onClick={()=>{select(item.gid,item.lid);setTab(item.tab||'outline');}}>{item.text}</button>)}</details>}
  <details className="path-settings"><summary>Cài đặt hiển thị và giới thiệu</summary>  <p>{pageKind==='SOURCE_PDF'?`Phạm vi dùng số thứ tự trang PDF (1–${pages.length}), tính cả bìa. Số trang in trong sách là nhãn tham khảo riêng.`:`Phạm vi dùng trang đọc của hệ thống (1–${pages.length}), không phải số trang Word khi in.`}</p>
  
  <div className="workflow-row"><label>Giới thiệu<textarea maxLength={4000} value={value.description} onChange={e=>update({...value,description:e.target.value})}/></label><label>Mục tiêu học<textarea maxLength={4000} value={value.objectives} onChange={e=>update({...value,objectives:e.target.value})}/></label></div>
</details>
  {tab==='preview'&&<section aria-label="Xem trước mục lục"><label><input type="checkbox" checked={value.enabled} onChange={e=>update({...value,enabled:e.target.checked})}/> Hiển thị mục lục và lộ trình cho học sinh</label>{value.groups.map((g:any)=><details key={g.id} open><summary>Chủ đề: {g.title}</summary>{(g.lessons||[]).map((l:any)=><p key={l.id}>{l.title} · Trang {l.page_from||'?'}–{l.page_to||'?'}{l.printed_from?` · Trang in ${l.printed_from}–${l.printed_to||l.printed_from}`:''} · {l.steps.length?'Có video/ôn tập':'Chưa có video/ôn tập'}</p>)}{g.steps?.length>0&&<p>Nội dung cũ chưa được chia bài học.</p>}</details>)}</section>}
  {tab==='activities'&&activeLesson&&value.enabled&&<details><summary>Câu hỏi ôn tập được soạn ở đâu?</summary><p>Giáo viên nhập trực tiếp từng câu ôn tập (một đáp án đúng, bốn phương án) ngay trong bước Ôn tập, không cần lấy từ ngân hàng câu hỏi hay chờ duyệt đề. Câu ôn tập chỉ dùng trong bài học này và không tính vào ngân hàng câu hỏi chung.</p></details>}
  {tab!=='preview'&&<div className="path-workbench"><nav className="path-outline" aria-label="Mục lục đang biên soạn"><h3>Mục lục tài liệu</h3>{!value.groups.length&&<p>Chưa có chủ đề. Bắt đầu bằng nút bên dưới.</p>}{value.groups.map((g:any,i:number)=><div key={g.id}><button type="button" aria-current={g.id===activeGroup?.id&&!activeLesson?'true':undefined} onClick={()=>select(g.id)}><strong>{i+1}. {g.title||'Chủ đề chưa đặt tên'}</strong><small>{g.lessons?.length?g.lessons.length+' bài học':g.steps?.length?'Cần chia thành bài':'Chưa có bài học'}</small></button>{(g.lessons||[]).map((l:any,j:number)=><button className="path-lesson-link" type="button" key={l.id} aria-current={l.id===activeLesson?.id?'true':undefined} onClick={()=>select(g.id,l.id)}>{j+1}. {l.title||'Bài chưa đặt tên'}<small>{l.page_from&&l.page_to?`Trang ${l.page_from}–${l.page_to}`:'Chưa chọn trang'}</small></button>)}</div>)}<button type="button" disabled={readonly||value.groups.length>=25} onClick={()=>{const gid=crypto.randomUUID();update({...value,groups:[...value.groups,{id:gid,title:'',steps:[],lessons:[]}]});select(gid);setTab('outline');}}>Thêm chủ đề</button></nav><div className="path-detail">{!activeGroup&&<div className="path-empty"><h3>Lập mục lục theo sách</h3><p>Tạo chủ đề trước. Sau đó thêm bài và chọn trang bắt đầu, kết thúc cho từng bài.</p></div>}
  {value.groups.map((g:any,index:number)=>g.id!==activeGroup?.id?null:<fieldset key={g.id}><legend>{activeLesson?activeLesson.title||'Bài học mới':'Chủ đề '+(index+1)}</legend><div hidden={!!activeLesson}><label>Tên chủ đề<input required={!activeLesson} maxLength={200} value={g.title} onChange={e=>groupChange(g.id,{title:e.target.value})}/></label>
   <button type="button" disabled={!index} onClick={()=>update({...value,groups:reorder(value.groups,index,-1)})}>Đưa chủ đề lên</button><button type="button" disabled={index===value.groups.length-1} onClick={()=>update({...value,groups:reorder(value.groups,index,1)})}>Đưa chủ đề xuống</button>
   <button type="button" onClick={()=>{if(confirm('Bỏ chủ đề cùng các bài và hoạt động bên trong khỏi bản thiết kế?'))update({...value,groups:value.groups.filter((x:any)=>x.id!==g.id)},removeSteps([...(g.steps||[]),...(g.lessons||[]).flatMap((l:any)=>l.steps)]));}}>Bỏ chủ đề</button>
   </div>{!!g.steps?.length&&<div><p>Nội dung này chưa được chia thành bài học. Tạo bài và nhập trang tương ứng trong tài liệu.</p><button type="button" onClick={()=>{const lid=crypto.randomUUID();groupChange(g.id,{steps:[],lessons:[{id:lid,title:g.title,page_from:null,page_to:null,printed_from:'',printed_to:'',steps:g.steps}]});select(g.id,lid);setTab('outline');}}>Tạo bài học từ nội dung này</button>{tab==='activities'&&g.steps.map(stepFields)}</div>}
   {(g.lessons||[]).map((l:any,li:number)=>l.id!==activeLesson?.id?null:<div className="path-lesson-fields" key={l.id}>{tab==='outline'&&<><label>Tên bài học<input required maxLength={200} value={l.title} onChange={e=>lessonChange(g,l.id,{title:e.target.value})}/></label>
    <div className="workflow-row"><label>Từ trang {pageKind==='SOURCE_PDF'?'PDF':'đọc'}<input required type="number" min={1} max={pages.length} value={l.page_from??''} onChange={e=>lessonChange(g,l.id,{page_from:e.target.value?Number(e.target.value):null})}/></label><label>Đến trang {pageKind==='SOURCE_PDF'?'PDF':'đọc'}<input required type="number" min={l.page_from||1} max={pages.length} value={l.page_to??''} onChange={e=>lessonChange(g,l.id,{page_to:e.target.value?Number(e.target.value):null})}/></label></div><details><summary>Ghi thêm số trang in trong sách (tùy chọn)</summary><div className="workflow-row"><label>Trang in bắt đầu (tùy chọn)<input maxLength={20} value={l.printed_from||''} onChange={e=>lessonChange(g,l.id,{printed_from:e.target.value})}/></label><label>Trang in kết thúc (tùy chọn)<input maxLength={20} value={l.printed_to||''} onChange={e=>lessonChange(g,l.id,{printed_to:e.target.value})}/></label></div></details>
    <details><summary>Sắp xếp, chuyển hoặc bỏ bài</summary><button type="button" disabled={!li} onClick={()=>groupChange(g.id,{lessons:reorder(g.lessons,li,-1)})}>Đưa bài lên</button><button type="button" disabled={li===g.lessons.length-1} onClick={()=>groupChange(g.id,{lessons:reorder(g.lessons,li,1)})}>Đưa bài xuống</button>
    <label>Chuyển bài sang chủ đề<select aria-label="Chuyển bài sang chủ đề" value={g.id} onChange={e=>{const target=e.target.value;update({...value,groups:value.groups.map((x:any)=>x.id===g.id?{...x,lessons:x.lessons.filter((y:any)=>y.id!==l.id)}:x.id===target?{...x,lessons:[...(x.lessons||[]),l]}:x)});select(target,l.id);}}>{value.groups.filter((x:any)=>!x.steps?.length).map((x:any)=><option key={x.id} value={x.id}>{x.title||'Chủ đề chưa đặt tên'}</option>)}</select></label>
    <button type="button" onClick={()=>{if(confirm('Bỏ bài cùng video và ôn tập gắn vào bài khỏi bản thiết kế?'))update({...value,groups:value.groups.map((x:any)=>x.id===g.id?{...x,lessons:x.lessons.filter((y:any)=>y.id!==l.id)}:x)},removeSteps(l.steps));}}>Bỏ bài học</button>
    </details></>}{tab==='activities'&&<>{!l.steps.length&&<p>Bài chưa có video/ôn tập; học sinh vẫn có thể đọc phần tài liệu này.</p>}{l.steps.map(stepFields)}
    <button type="button" disabled={activities.length>48||l.steps.length>=50} onClick={()=>addPair(g,l)}>Thêm video và ôn tập cho bài</button>
    {l.steps.length>0&&<button type="button" onClick={()=>{if(confirm('Bỏ cặp video–ôn tập cuối khỏi bài?')){const ids=l.steps.slice(-2);update({...value,groups:value.groups.map((x:any)=>x.id===g.id?{...x,lessons:x.lessons.map((y:any)=>y.id===l.id?{...y,steps:y.steps.slice(0,-2)}:y)}:x)},removeSteps(ids));}}}>Bỏ cặp hoạt động cuối</button>}
   </>}</div>)}
   <button type="button" disabled={!!g.steps?.length||!g.title.trim()||(g.lessons||[]).length>=100} onClick={()=>{const lid=crypto.randomUUID();groupChange(g.id,{lessons:[...(g.lessons||[]),{id:lid,title:'',page_from:null,page_to:null,printed_from:'',printed_to:'',steps:[]}]});select(g.id,lid);setTab('outline');}}>Thêm bài học</button>
  </fieldset>)}
  </div></div>}
  {tab==='activities'&&!activeLesson&&<p className="path-hint">Chọn một bài học trong mục lục để thêm video và câu ôn tập.</p>}

 </fieldset>;
}
