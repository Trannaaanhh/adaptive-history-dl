import {useEffect,useRef,useState} from 'react';
import {tokenStorage} from '@adaptive-history/shared-types';
import './LearningJourney.css';

const stages=['Bắt đầu học','Bối cảnh','Diễn biến','Kết quả và ý nghĩa','Luyện tập'];

function section(text:string,heading:RegExp){
 const lines=text.replace(/\r\n/g,'\n').split('\n');
 const start=lines.findIndex(line=>heading.test(line.trim()));
 if(start<0)return '';
 const body:string[]=[];
 for(const line of lines.slice(start+1)){
  if(/^(?:#{1,3}\s*)?(?:Dẫn nhập|Bối cảnh|Diễn biến|Kết quả|Ý nghĩa|Luyện tập)\b/i.test(line.trim()))break;
  body.push(line);
 }
 return body.join('\n').trim().slice(0,2600);
}

function JourneyProse({text}:{text:string}){
 return <div className="learning-journey__prose">{text.split(/\n\s*\n/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph.trim()}</p>)}</div>;
}

export default function LearningJourney({workspace,onSource,onPage,onTool}:{workspace:any;onSource:()=>void;onPage:(page:number)=>void;onTool:(tool:string,activityId?:string)=>void}){
 const key=`ah_journey:${tokenStorage.getUser()?.id}:${workspace.document.id}:${workspace.version}`;
 const [selectedStage,setStage]=useState(()=>Math.max(0,Math.min(4,Number(localStorage.getItem(key))||0)));
 const [menuOpen,setMenuOpen]=useState(false);
 const content=useRef<HTMLDivElement>(null);
 const curated=workspace.metadata?.journey_sections;
 const text=workspace.document.text||workspace.pages.map((page:any)=>page.text).join('\n');
 const context=curated?.context?.trim()||section(text,/^(?:#{1,3}\s*)?Bối cảnh\b/i);
 const development=curated?.development?.trim()||section(text,/^(?:#{1,3}\s*)?Diễn biến\b/i);
 const outcome=curated?.outcome?.trim()||section(text,/^(?:#{1,3}\s*)?(?:Kết quả|Ý nghĩa)\b/i);
 const availableStages=[0,...(context?[1]:[]),...(development?[2]:[]),...(outcome?[3]:[]),4];
 const stage=availableStages.includes(selectedStage)?selectedStage:0;
 const position=availableStages.indexOf(stage),nextStage=availableStages[position+1];
 const completed=workspace.progress.state==='COMPLETED'||workspace.progress.percent===100;
 const continuing=!completed&&(workspace.progress.state==='IN_PROGRESS'||workspace.progress.percent>0);
 const readPage=continuing?workspace.progress.last_page||1:1;
 const readLabel=completed?'Đọc lại tài liệu':continuing?'Đọc tiếp từ trang '+readPage:'Bắt đầu đọc từ trang 1';

 useEffect(()=>{localStorage.setItem(key,String(stage));const panel=content.current;if(panel)panel.scrollTop=Number(localStorage.getItem(key+':scroll:'+stage))||0;},[key,stage]);
 function go(next:number){setStage(next);setMenuOpen(false);}
 return <div className="learning-journey">
  <button className="learning-journey__mobile-toggle" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Bước {position+1}/{availableStages.length}: {stages[stage]} </button>
  <nav className={menuOpen?'is-open':''} aria-label="Các chặng học">
   <div className="learning-journey__nav-heading"><span className="learning-journey__kicker">TỰ HỌC</span><h2>Các bước học tài liệu</h2><p>Đang xem bước {position+1}/{availableStages.length}</p></div>{availableStages.map((index)=><button key={index} aria-current={stage===index?'step':undefined} onClick={()=>go(index)}><span className="learning-journey__step-number">{availableStages.indexOf(index)+1}</span><span>{stages[index]}</span></button>)}
   <button className="learning-journey__source" onClick={onSource}>Đọc tài liệu</button>
  </nav>
  <div className="learning-journey__content" ref={content} onScroll={event=>localStorage.setItem(key+':scroll:'+stage,String(event.currentTarget.scrollTop))}>
   <div className="learning-journey__reading">
   <small>Bước {position+1}/{availableStages.length} · {workspace.document.title}</small>
   <h2>{stages[stage]}</h2>
   {stage===0&&<>
    <p>Đọc tài liệu trước, ghi lại ý chính, sau đó làm bài luyện tập nếu tài liệu có hoạt động.</p>
    <button className="learning-journey__read-start" onClick={()=>onPage(readPage)}>{readLabel}</button>
    <ol className="learning-journey__howto">
     <li><strong>Đọc tài liệu</strong><span>Cuộn để đọc, nhập số trang để chuyển nhanh. Hệ thống lưu tiến độ khi em đọc.</span></li>
     <li><strong>Ghi lại điều cần nhớ</strong><span>Mở Công cụ học → Sổ tay để ghi ý chính hoặc câu hỏi.</span></li>
     <li><strong>Luyện tập</strong><span>Chọn bước Luyện tập để xem các bài đã có cho tài liệu này.</span></li>
    </ol>
    {availableStages.length===2&&<p className="learning-journey__hint">Tài liệu này chưa chia thành các phần học riêng. Em bắt đầu bằng nút đọc tài liệu phía trên.</p>}
    {workspace.pages[0]?.text&&<details className="learning-journey__excerpt"><summary>Xem trích đoạn đầu tài liệu</summary><blockquote>{workspace.pages[0].text.slice(0,1400)}</blockquote></details>}
   </>}
   {stage===1&&<JourneyProse text={context}/>}
   {stage===2&&<JourneyProse text={development}/>}
   {stage===3&&<JourneyProse text={outcome}/>}
   {[1,2,3].includes(stage)&&workspace.document.source_url&&<p><a href={workspace.document.source_url} target="_blank" rel="noreferrer">Đối chiếu nguồn tư liệu </a></p>}
   {stage===4&&<>
    {workspace.activities.length?<><p>Chọn một bài luyện tập bên dưới. Đọc lại nguồn khi cần đối chiếu.</p>{workspace.activities.map((activity:any)=><button className="learning-journey__activity" key={activity.id} onClick={()=>onTool(activity.kind==='flashcard'||activity.kind==='timeline'?'cards':activity.kind,activity.id)}>{activity.title}</button>)}</>:<><p>Tài liệu này chưa có bài luyện tập. Em có thể ghi lại ý chính hoặc câu hỏi trong Sổ tay.</p><button onClick={()=>onTool('notes')}>Viết ghi chú</button></>}
   </>}
   <div className="learning-journey__footer"><button onClick={onSource}>Đọc tài liệu</button>{nextStage!==undefined&&<button onClick={()=>go(nextStage)}>Tiếp theo: {stages[nextStage]}</button>}</div>
   </div>
  </div>
 </div>;
}
