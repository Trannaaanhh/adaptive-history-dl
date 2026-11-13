import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {createPortal} from 'react-dom';
import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import {bookLabel} from '../../shell/src/components/SchoolContext';
import './LearningJourney.css';

type PreviewImage={url:string;source_url:string;credit:string};
type Event={id:string;title:string;date:string;description:string;source_url:string;preview_image?:PreviewImage|null};
type Curriculum={grade:number;textbook:string;chapter:string;lesson:string};
type Popup={id:string;x:number;y:number;pinned:boolean};

function EventImage({event}:{event:Event}){
 const [failed,setFailed]=useState(false);
 if(!event.preview_image?.url||failed)return <span className="student-era-timeline__image-fallback">Chưa có ảnh tư liệu</span>;
 return <img src={event.preview_image.url} alt={`Ảnh tư liệu minh họa ${event.title}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>;
}

export default function LiveCampaignPage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const options=useData<Curriculum[]>('/api/v1/learning/campaign-curriculum');
 const [selection,setSelection]=useState({grade:'',textbook:'',chapter:'',lesson:''});
 const hasCurriculum=Boolean(options.data?.length);
 const emptyCurriculum=!options.loading&&!options.error&&options.data?.length===0;
 const ready=Object.values(selection).every(Boolean);
 const events=useData<Event[]>(ready?'/api/v1/learning/campaign-events?'+new URLSearchParams(selection):null);
 function choose(field:keyof typeof selection,value:string){
  const order=['grade','textbook','chapter','lesson'] as const;
  setSelection(current=>Object.fromEntries(order.map((key,i)=>[key,key===field?value:i>order.indexOf(field)?'':current[key]])) as typeof selection);
  setIndex(0);currentIndex.current=0;setHoverId(null);setPopup(null);
  viewport.current?.scrollTo({left:0});
 }
 function choices(field:keyof typeof selection){
  const order=['grade','textbook','chapter','lesson'] as const;
  return [...new Set((options.data||[]).filter(row=>order.slice(0,order.indexOf(field)).every(key=>String(row[key])===selection[key])).map(row=>String(row[field])))];
 }
 const milestones=ready?events.data||[]:[];
 const [index,setIndex]=useState(0);
 const [hoverId,setHoverId]=useState<string|null>(null);
 const [popup,setPopup]=useState<Popup|null>(null);
 const viewport=useRef<HTMLDivElement>(null);
 const years=useRef<HTMLElement>(null);
 const stops=useRef<Array<HTMLDivElement|null>>([]);
 const drag=useRef<{x:number;left:number;id:number}|null>(null);
 const currentIndex=useRef(0);
 const hoverTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const scrollTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const popupRef=useRef<HTMLDivElement>(null);
 const detail=milestones.find(event=>event.id===popup?.id);
 const currentEvent=milestones[index];

 function cancelHoverClose(){if(hoverTimer.current){clearTimeout(hoverTimer.current);hoverTimer.current=null;}}
 function hideHoverSoon(){cancelHoverClose();hoverTimer.current=setTimeout(()=>setHoverId(null),260);}
 function showHover(position:number){cancelHoverClose();currentIndex.current=position;setIndex(position);setHoverId(milestones[position].id);}
 function go(next:number){
  if(!milestones.length)return;
  const target=Math.max(0,Math.min(milestones.length-1,next));
  showHover(target);setPopup(null);
  const el=viewport.current,stop=stops.current[target];
  if(el&&stop)el.scrollTo({left:stop.offsetLeft-el.clientWidth/2+stop.clientWidth/2,behavior:'smooth'});
 }
 function cancelClose(){if(closeTimer.current){clearTimeout(closeTimer.current);closeTimer.current=null;}}
 function closeSoon(){cancelClose();closeTimer.current=setTimeout(()=>setPopup(current=>current?.pinned?current:null),300);}
 function open(id:string,x:number,y:number,pinned:boolean){
  cancelClose();
  const width=Math.min(360,window.innerWidth-24);
  const left=x+18+width<=window.innerWidth-12?x+18:Math.max(12,x-width-18);
  const top=Math.max(12,Math.min(y-24,window.innerHeight-260));
  setPopup({id,x:left,y:top,pinned});
 }

 useEffect(()=>()=>{if(hoverTimer.current)clearTimeout(hoverTimer.current);if(closeTimer.current)clearTimeout(closeTimer.current);if(scrollTimer.current)clearTimeout(scrollTimer.current);},[]);
 useEffect(()=>{if(popup?.pinned)popupRef.current?.focus();},[popup?.pinned,popup?.id]);
 useEffect(()=>{if(!popup)return;function onEscape(event:KeyboardEvent){if(event.key==='Escape')setPopup(null);}document.addEventListener('keydown',onEscape);return()=>document.removeEventListener('keydown',onEscape);},[!!popup]);
 useEffect(()=>{
  const rail=years.current,active=rail?.querySelector<HTMLElement>('[aria-current="step"]');
  if(!rail||!active)return;
  if(window.matchMedia('(max-width: 760px)').matches)rail.scrollTo({left:active.offsetLeft-rail.clientWidth/2+active.clientWidth/2,behavior:'smooth'});
  else rail.scrollTo({top:active.offsetTop-rail.clientHeight/2+active.clientHeight/2,behavior:'smooth'});
 },[index]);
 useEffect(()=>{
  const el=viewport.current;if(!el||!milestones.length)return;
  let wheelLock:ReturnType<typeof setTimeout>|null=null;
  function onWheel(event:WheelEvent){
   if(wheelLock||Math.abs(event.deltaY)<Math.abs(event.deltaX)||Math.abs(event.deltaY)<8)return;
   const next=currentIndex.current+Math.sign(event.deltaY);
   if(next<0||next>=milestones.length)return;
   event.preventDefault();go(next);wheelLock=setTimeout(()=>{wheelLock=null;},420);
  }
  el.addEventListener('wheel',onWheel,{passive:false});
  return()=>{el.removeEventListener('wheel',onWheel);if(wheelLock)clearTimeout(wheelLock);};
 },[milestones.length]);

 function beginDrag(event:PointerEvent<HTMLDivElement>){
  if(event.pointerType!=='mouse'||event.button!==0||(event.target as HTMLElement).closest('button,a'))return;
  drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,id:event.pointerId};
  event.currentTarget.setPointerCapture(event.pointerId);
 }
 function moveDrag(event:PointerEvent<HTMLDivElement>){
  if(drag.current?.id===event.pointerId)event.currentTarget.scrollLeft=drag.current.left+drag.current.x-event.clientX;
 }
 function selectNearest(element:HTMLDivElement){
  const center=element.scrollLeft+element.clientWidth/2;
  let next=0,distance=Infinity;
  stops.current.forEach((stop,position)=>{if(!stop)return;const gap=Math.abs(stop.offsetLeft+stop.clientWidth/2-center);if(gap<distance){distance=gap;next=position;}});
  currentIndex.current=next;setIndex(next);
 }
 function endDrag(event:PointerEvent<HTMLDivElement>){
  if(drag.current?.id!==event.pointerId)return;
  const moved=Math.abs(event.clientX-drag.current.x)>8;
  drag.current=null;
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  if(moved){
   cancelHoverClose();setHoverId(null);
   selectNearest(event.currentTarget);
  }
 }

 return <WorkflowFrame role="STUDENT" title="Timeline lịch sử" onNavigate={onNavigate}>
  <p>Rê chuột lên chấm để xem ảnh đại diện; bấm ảnh để đọc tư liệu. Kéo hoặc vuốt trục thời gian, hoặc dùng nút Trước/Tiếp để chuyển mốc.</p>
  <Load {...options}/><div className="workflow-row" aria-label="Chọn phạm vi timeline">
   {([['grade','Khối lớp'],['textbook','Bộ sách'],['chapter','Chương'],['lesson','Bài học']] as const).map(([field,label],i)=><label key={field}>{label}<select aria-label={label} value={selection[field]} disabled={options.loading||Boolean(options.error)||!hasCurriculum||(i>0&&!selection[(['grade','textbook','chapter'] as const)[i-1]])} aria-describedby={emptyCurriculum?'timeline-empty-curriculum':undefined} onChange={e=>choose(field,e.target.value)}><option value="">{i===0&&emptyCurriculum?'Chưa có timeline để chọn':'Chọn '+label.toLocaleLowerCase('vi')}</option>{choices(field).map(value=><option key={value} value={value}>{field==='textbook'?bookLabel(value):value}</option>)}</select></label>)}
  </div>
  {hasCurriculum&&!ready&&<p>Chọn khối, bộ sách, chương và bài học để xem timeline tương ứng. Danh sách chỉ gồm bài đã có mốc sự kiện được xuất bản.</p>}
  {emptyCurriculum&&<p id="timeline-empty-curriculum" role="status">Chưa có timeline đã xuất bản và được phân loại. Giáo viên cần vào Chuẩn bị bài → Timeline lịch sử, biên soạn mốc và chọn khối, bộ sách, chương, bài học; sau đó gửi quản trị viên duyệt. Khi được xuất bản, các lựa chọn sẽ xuất hiện tại đây.</p>}
  <Load {...events}/>
  {ready&&!events.loading&&!events.error&&milestones.length===0&&<p>Bài đang chọn chưa có mốc lịch sử được xuất bản.</p>}
  {milestones.length>0&&<div className="student-era-timeline">
   <nav className="student-era-timeline__years" ref={years} aria-label="Các mốc thời gian">
    {milestones.map((event,position)=><button key={event.id} type="button" aria-current={position===index?'step':undefined} onClick={()=>go(position)}>
     <time>{event.date}</time><small>{event.title}</small>
    </button>)}
   </nav>
   <section className="student-era-timeline__stage" aria-label="Trục thời gian lịch sử">
    <div key={currentEvent?.id||'timeline-empty'} className="student-era-timeline__background" aria-hidden="true" style={currentEvent?.preview_image?.url?{backgroundImage:`url("${currentEvent.preview_image.url}")`}:undefined}/>
    <div className="student-era-timeline__stage-top"><span>HÀNH TRÌNH LỊCH SỬ</span><span aria-live="polite">{index+1} / {milestones.length}</span></div>
    <div className="student-era-timeline__viewport" ref={viewport} tabIndex={0} aria-label="Kéo hoặc vuốt để xem các mốc lịch sử"
     onScroll={event=>{const element=event.currentTarget;if(scrollTimer.current)clearTimeout(scrollTimer.current);scrollTimer.current=setTimeout(()=>selectNearest(element),170);}}
     onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
     onKeyDown={event=>{if(event.key==='ArrowRight'){event.preventDefault();go(index+1);}if(event.key==='ArrowLeft'){event.preventDefault();go(index-1);}}}>
     <div className="student-era-timeline__track" role="list">
      {milestones.map((event,position)=><div className="student-era-timeline__stop" key={event.id} ref={element=>{stops.current[position]=element;}} role="listitem"
       onPointerEnter={eventPointer=>{if(eventPointer.pointerType==='mouse'){cancelHoverClose();}}} onPointerLeave={hideHoverSoon}>
       <button type="button" className={'student-era-timeline__dot'+(hoverId===event.id?' is-active':'')}
        aria-label={`Mốc ${event.date}: ${event.title}`} aria-expanded={hoverId===event.id}
        onPointerEnter={eventPointer=>{if(eventPointer.pointerType==='mouse')showHover(position);}}
        onFocus={()=>showHover(position)} onClick={()=>showHover(position)}/>
       <time className="student-era-timeline__date" aria-hidden="true">{event.date}</time>
       {hoverId===event.id&&<button type="button" className="student-era-timeline__photo" aria-label={`Xem tư liệu về ${event.title}`}
        onPointerEnter={cancelHoverClose} onPointerLeave={hideHoverSoon}
        onClick={pointer=>{const bounds=pointer.currentTarget.getBoundingClientRect();open(event.id,pointer.clientX||bounds.right,pointer.clientY||bounds.top,true);}}>
        <EventImage event={event}/><span className="student-era-timeline__photo-caption"><strong>{event.title}</strong><small>Ảnh: {event.preview_image?.credit||'Nguồn tư liệu'} · Xem tư liệu ↗</small></span>
       </button>}
      </div>)}
     </div>
    </div>
    <div className="student-era-timeline__controls">
     <button type="button" onClick={()=>go(index-1)} disabled={index===0} aria-label="Mốc trước">← Trước</button>
     <span>{milestones[index]?.date}</span>
     <button type="button" onClick={()=>go(index+1)} disabled={index===milestones.length-1} aria-label="Mốc tiếp theo">Tiếp →</button>
    </div>
   </section>
  </div>}
  {detail&&<section key={detail.id} className="student-era-timeline__detail" aria-live="polite">
   <div className="student-era-timeline__detail-copy"><span className="student-era-timeline__detail-kicker">MỐC ĐANG XEM</span><time>{detail.date}</time><h2>{detail.title}</h2><p>{detail.description}</p><div className="student-era-timeline__detail-links">{detail.source_url&&<a href={detail.source_url} target="_blank" rel="noreferrer">Đọc tư liệu gốc ↗</a>}{detail.preview_image?.source_url&&<a href={detail.preview_image.source_url} target="_blank" rel="noreferrer">Nguồn hình ảnh ↗</a>}</div></div>
   <div className="student-era-timeline__detail-media"><EventImage event={detail}/><small>{detail.preview_image?.credit||'Tư liệu lịch sử đã được duyệt'}</small></div>
  </section>}
  {detail&&popup&&createPortal(<div key={detail.id} ref={popupRef} className="student-timeline__popup" role="dialog" aria-label={`Tư liệu về ${detail.title}`} tabIndex={-1}
   style={{left:popup.x,top:popup.y}} onPointerEnter={cancelClose} onPointerLeave={()=>{if(!popup.pinned)closeSoon();}}>
   <button className="student-timeline__popup-close" type="button" aria-label="Đóng thông tin chi tiết" onClick={()=>setPopup(null)}>×</button>
   <time>{detail.date}</time><h3>{detail.title}</h3><p>{detail.description}</p>
   {detail.preview_image?.source_url&&<a href={detail.preview_image.source_url} target="_blank" rel="noreferrer">Nguồn ảnh ↗</a>}
   {detail.source_url&&<a href={detail.source_url} target="_blank" rel="noreferrer">Mở tài liệu nguồn ↗</a>}
  </div>,document.body)}
 </WorkflowFrame>;
}
