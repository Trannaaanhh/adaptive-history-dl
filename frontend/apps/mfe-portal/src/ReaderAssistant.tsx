import {useEffect,useRef,useState} from 'react';
import {useAssistantVoice} from './useAssistantVoice';
import ReactMarkdown from 'react-markdown';
import {apiFetch} from '@adaptive-history/shared-types';

type Props={visible:boolean;id:string;title:string;version:string;page:number;count:number;selection:{start:number;end:number;text:string};selectionRequest:number};
type Turn={question:string;answer:string;scope:string;voice?:boolean};
export default function ReaderAssistant({visible,id,title,version,page,count,selection,selectionRequest}:Props){
 const [mode,setMode]=useState('page'),[first,setFirst]=useState(String(page)),[last,setLast]=useState(String(page));
 const [question,setQuestion]=useState(''),[turns,setTurns]=useState<Turn[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const transcript=useRef<HTMLDivElement>(null);
 const follow=useRef(true);
 useEffect(()=>{const el=transcript.current;if(el&&follow.current)el.scrollTop=el.scrollHeight;},[turns,busy]);
 const session=useRef(''),pending=useRef(false),input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{
   if(selectionRequest){setMode('quote');setQuestion('Giải thích đoạn này giúp em.');input.current?.focus();}
 },[selectionRequest]);
 const start=mode==='quote'?selection.start:mode==='range'?Number(first):page;
 const end=mode==='quote'?selection.end:mode==='range'?Number(last):page;
 const scope=mode==='general'?'Kiến thức chung':title+' · '+(start===end?'Trang '+start:'Trang '+start+'–'+end);
     const reader=mode==='general'?undefined:{document_id:id,version,start,end,quote:mode==='quote'?selection.text:''};
 async function ensureSession(){
     if(!session.current){
       const result=await apiFetch<{session_id:string}>('/api/v1/assistant/sessions',{method:'POST',body:JSON.stringify({workspace:'STUDENT'})});
       session.current=result.session_id;
     }
   return session.current;
 }
 const activeTurn=useRef(false);
 const [audioAvailable,setAudioAvailable]=useState(false);
 useEffect(()=>{let current=true;apiFetch<{audio:{configured:boolean}}>('/api/v1/assistant/capabilities').then(x=>{if(current)setAudioAvailable(x.audio.configured);}).catch(()=>{});return()=>{current=false;};},[]);
 const {live,status,ready,start:startVoice,stop}=useAssistantVoice({ensureSession,reader,setError,onTurn:()=>{activeTurn.current=false;},onTranscript:(speaker,text)=>{
   const fresh=!activeTurn.current;activeTurn.current=true;
   setTurns(old=>{
     const turn=fresh?{question:'',answer:'',scope,voice:true}:old[old.length-1];
     const field=speaker==='user'?'question':'answer';
     return [...(fresh?old:old.slice(0,-1)),{...turn,[field]:turn[field]+text}];
   });
 }});
 useEffect(()=>{stop();activeTurn.current=false;},[visible,mode,start,end,version,reader?.quote]);
 async function ask(){
   if(live||pending.current||!question.trim())return;
   if(mode!=='general'&&(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end>count||end<start||end-start>=5)){setError('Chọn từ một đến năm trang liên tiếp trong tài liệu.');return;}
   if(mode==='quote'&&(!selection.text.trim()||selection.text.length>6000)){setError('Chọn một đoạn từ 1 đến 6.000 ký tự.');return;}
   follow.current=true;pending.current=true;setBusy(true);setError('');
   try{
     await ensureSession();
     const reply=await apiFetch<{message:string}>('/api/v1/assistant/sessions/'+session.current+'/messages',{method:'POST',body:JSON.stringify({message:question.trim(),request_id:crypto.randomUUID(),reader})});
     setTurns(old=>[...old,{question:question.trim(),answer:reply.message,scope}]);setQuestion('');
   }catch(e){
     const detail=(e as Error).message;setError(detail);
     if(detail.includes('Hội thoại hết hạn'))session.current='';
   }finally{pending.current=false;setBusy(false);}
 }
 return <div className="reader-assistant">
   <div className="reader-assistant-context"><label>Phạm vi câu hỏi<select disabled={busy||live} value={mode} onChange={e=>{setMode(e.target.value);setError('');if(e.target.value==='range'){setFirst(String(page));setLast(String(page));}}}>
     <option value="page">Trang đang đọc</option><option value="range">Một phạm vi trang</option>
     {selection.text&&<option value="quote">Đoạn đã chọn</option>}<option value="general">Kiến thức chung</option>
   </select></label>
   {mode==='range'&&<div className="reader-assistant-range">{[['Từ trang',first,setFirst],['Đến trang',last,setLast]].map(([label,value,change])=><label key={String(label)}>{String(label)}<input type="number" min={1} max={count} value={String(value)} disabled={busy||live} onChange={e=>(change as (v:string)=>void)(e.target.value)}/></label>)}</div>}
   {mode!=='general'&&<small title={scope}>{scope}</small>}
   {mode==='quote'&&<blockquote>{selection.text}</blockquote>}</div>
   <div className="reader-assistant-log" role="log" aria-label="Hội thoại với trợ lý học tập" ref={transcript}
     onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.clientHeight-el.scrollTop<32;}}>
     {turns.map((turn,i)=><div key={i} className="reader-assistant-turn">
       {turn.question&&<div className="reader-assistant-question"><strong>{turn.voice?'Bản chép lời từ mic':'Em'}</strong><p>{turn.question}</p></div>}
       <div className="reader-assistant-answer"><strong>Trợ lý học tập</strong>
         <div className="reader-assistant-prose"><ReactMarkdown skipHtml disallowedElements={['img']} components={{a:({children})=><span>{children}</span>}}>{turn.answer}</ReactMarkdown></div>
         <small title={turn.scope}>{turn.scope}</small>
       </div>
     </div>)}
     {busy&&<div className="reader-assistant-question"><strong>Em</strong><p>{question}</p></div>}
   </div>
   <form onSubmit={e=>{e.preventDefault();void ask();}}>
     <textarea ref={input} aria-label="Câu hỏi của em" rows={2} maxLength={6000} value={question} disabled={busy||live}
       onChange={e=>setQuestion(e.target.value)} placeholder={turns.length?'Hỏi tiếp trợ lý…':'Em muốn tìm hiểu điều gì?'}/>
     {error&&<p role="alert">{error}</p>}
     <div className="reader-assistant-actions"><button type="button" disabled={!live&&(busy||!audioAvailable)} aria-pressed={ready} onClick={()=>{if(live)stop();else{activeTurn.current=false;void startVoice();}}}>{live?'Tắt mic':'Bật mic'}</button>
     {live&&<small role="status">{status}</small>}<button disabled={live||busy||!question.trim()}>{busy?'Đang trả lời…':'Gửi câu hỏi'}</button></div>
   </form>
 </div>;
}
