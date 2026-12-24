import {useEffect,useRef,useState} from 'react';
import {apiFetch,API_BASE_URL} from '@adaptive-history/shared-types';

type Options={
 ensureSession:()=>Promise<string>;
 reader?:{document_id:string;version:string;start:number;end:number;quote:string};
 setError:(message:string)=>void;
 onTranscript:(speaker:string,text:string)=>void;
 onResult?:(result:any)=>void;
 onProgress?:(stage:string)=>void;
 onTurn?:()=>void;
};
export function useAssistantVoice({ensureSession,reader,setError,onTranscript,onResult,onProgress,onTurn}:Options){
 const [live,setLive]=useState(false),[status,setStatus]=useState('Chưa bật mic');
 const mounted=useRef(true);
 const socket=useRef<WebSocket|null>(null),stream=useRef<MediaStream|null>(null),audio=useRef<AudioContext|null>(null),processor=useRef<ScriptProcessorNode|null>(null),source=useRef<MediaStreamAudioSourceNode|null>(null),playing=useRef<AudioBufferSourceNode[]>([]),nextPlay=useRef(0),generation=useRef(0);
 function stopPlayback(){playing.current.forEach(n=>{try{n.stop();}catch{}});playing.current=[];nextPlay.current=0;}
 function stop(){generation.current++;processor.current?.disconnect();source.current?.disconnect();processor.current=null;source.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;stopPlayback();if(socket.current){if(socket.current.readyState===1)socket.current.send(JSON.stringify({type:'stop'}));socket.current.close();socket.current=null;}void audio.current?.close();audio.current=null;if(mounted.current){setLive(false);setStatus('Đã tắt mic');}}
 async function start(){stop();const version=generation.current;setLive(true);setError('');setStatus('Đang mở mic…');try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Micrô chỉ hoạt động khi dùng kết nối HTTPS hoặc chạy trang trên máy này.');const sid=await ensureSession();if(version!==generation.current)return;const ticket=await apiFetch<any>('/api/v1/assistant/sessions/'+sid+'/ticket',{method:'POST'});if(version!==generation.current)return;const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(version!==generation.current){mic.getTracks().forEach(t=>t.stop());return;}stream.current=mic;const ctx=new AudioContext();audio.current=ctx;await ctx.resume();if(version!==generation.current)return;const url=new URL('/api/v1/assistant/live',API_BASE_URL);url.protocol=url.protocol==='https:'?'wss:':'ws:';const ws=new WebSocket(url);socket.current=ws;setLive(true);setStatus('Đang kết nối…');ws.onopen=()=>ws.send(JSON.stringify({ticket:ticket.live_ticket,reader}));ws.onmessage=e=>{if(version!==generation.current)return;const p=JSON.parse(e.data);if(p.type==='ready'){setStatus('Đang nghe…');const src=ctx.createMediaStreamSource(mic);source.current=src;const proc=ctx.createScriptProcessor(4096,1,1);processor.current=proc;const mute=ctx.createGain();mute.gain.value=0;src.connect(proc);proc.connect(mute);mute.connect(ctx.destination);proc.onaudioprocess=event=>{if(ws.readyState!==1)return;const input=event.inputBuffer.getChannelData(0),ratio=ctx.sampleRate/16000;const pcm=new Int16Array(Math.floor(input.length/ratio));for(let i=0;i<pcm.length;i++){const at=i*ratio,lo=Math.floor(at),hi=Math.min(lo+1,input.length-1);const sample=input[lo]+(input[hi]-input[lo])*(at-lo);pcm[i]=Math.max(-1,Math.min(1,sample))*32767;}const bytes=new Uint8Array(pcm.buffer);let binary='';bytes.forEach(b=>binary+=String.fromCharCode(b));ws.send(JSON.stringify({type:'audio',data:btoa(binary)}));};}else if(p.type==='audio'){const bytes=Uint8Array.from(atob(p.data),(c:string)=>c.charCodeAt(0));const samples=new Int16Array(bytes.buffer);const match=/rate=(\d+)/.exec(p.mime_type||'');const buffer=ctx.createBuffer(1,samples.length,match?Number(match[1]):24000);const channel=buffer.getChannelData(0);samples.forEach((v,i)=>channel[i]=v/32768);const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);const time=Math.max(ctx.currentTime,nextPlay.current);nextPlay.current=time+buffer.duration;playing.current.push(node);node.onended=()=>{playing.current=playing.current.filter(n=>n!==node);};node.start(time);}else if(p.type==='interrupted'){stopPlayback();setStatus('Đang nghe bạn…');}else if(p.type==='transcript'){onTranscript(p.speaker,p.text);}else if(p.type==='result')onResult?.(p.result);else if(p.type==='progress')onProgress?.(p.stage);else if(p.type==='error'){setError(p.message);stop();}else if(p.type==='turn_complete')onTurn?.();else if(p.type==='notice')setStatus(p.message);};ws.onerror=()=>{if(version!==generation.current)return;setError('Kết nối realtime không thành công; bạn vẫn có thể chat chữ.');stop();};ws.onclose=()=>{if(version===generation.current)stop();};}catch(e){if(version!==generation.current)return;setError((e as Error).message);stop();}}

 useEffect(()=>{
   mounted.current=true;
   const hide=()=>{if(document.hidden)stop();};
   document.addEventListener('visibilitychange',hide);
   window.addEventListener('ah-session-expired',stop);
   return ()=>{mounted.current=false;stop();document.removeEventListener('visibilitychange',hide);window.removeEventListener('ah-session-expired',stop);};
 },[]);
 return {live,status,start,stop,socket,ready:live&&!!processor.current};
}
