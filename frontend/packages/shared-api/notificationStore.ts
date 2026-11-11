import {tokenStorage} from '../shared-types/apiClient';
import {notificationsApi} from './notifications';
import type {NavigationBadges,NotificationSummary} from '../shared-types/notifications';

type Snapshot={count:number;unseen:number;pendingTasks:number;badges:NavigationBadges;error:boolean;revision:number};
interface Entry {getSnapshot:()=>Snapshot;subscribe:(listener:()=>void)=>()=>void;setCount:(count:number)=>void;}
const key=Symbol.for('adaptive-history.notification-counts');
const host=globalThis as typeof globalThis & {[key]?:Map<string,Entry>};
const entries=host[key]||(host[key]=new Map());
const empty:Snapshot={count:0,unseen:0,pendingTasks:0,badges:{},error:false,revision:0};
const delays=[4000,8000,16000,30000,60000];
export function activeNotificationWorkspace(userId?:string):string {
 const user=tokenStorage.getUser<{id:string;role?:string}>();
 return localStorage.getItem('ah_workspace:'+(userId||user?.id))||(user?.role==='TEACHER'?'SUBJECT_TEACHER':user?.role)||'STUDENT';
}
function createEntry(userId:string,workspace:string):Entry {
 let snapshot=empty,signature='',failures=0,pending=false,again=false,epoch=0,active=false,lastStarted=0;
 let controller:AbortController|undefined,timer:ReturnType<typeof setTimeout>|undefined,stopTimer:ReturnType<typeof setTimeout>|undefined;
 const listeners=new Set<()=>void>();
 const current=()=>active&&!document.hidden&&tokenStorage.getUser<{id:string}>()?.id===userId&&activeNotificationWorkspace(userId)===workspace;
 const emit=(next:Snapshot)=>{snapshot=next;listeners.forEach(listener=>listener());};
 const schedule=()=>{clearTimeout(timer);if(current())timer=setTimeout(()=>void poll(),failures?delays[Math.min(failures,4)]:Math.max(500,4000-(Date.now()-lastStarted)));};
 const accept=(r:NotificationSummary)=>{
   const next={count:r.unread_count,unseen:r.unseen_count??r.unread_count,pendingTasks:r.pending_task_count??0,badges:r.badges||{}};
   const version=r.revision||JSON.stringify(next);
   if(version!==signature){signature=version;emit({...next,error:false,revision:snapshot.revision+1});}
   else if(snapshot.error)emit({...snapshot,error:false});
 };
 const poll=async(force=false)=>{
   if(!current())return;
   if(pending){if(force)again=true;return;}
   clearTimeout(timer);pending=true;lastStarted=Date.now();controller=new AbortController();const request=controller,version=epoch;
   try{const r=await notificationsApi.count(request.signal,workspace);if(current()&&!request.signal.aborted&&version===epoch){failures=0;accept(r);}}
   catch{if(current()&&!request.signal.aborted&&version===epoch){failures++;if(!snapshot.error)emit({...snapshot,error:true});}}
   finally{if(version===epoch){pending=false;controller=undefined;if(again){again=false;void poll();}else schedule();}}
 };
 const wake=()=>{if(document.hidden){clearTimeout(timer);epoch++;controller?.abort();controller=undefined;pending=false;again=false;}else void poll(true);};
 const changed=()=>void poll(true);
 const stop=()=>{active=false;epoch++;clearTimeout(timer);controller?.abort();controller=undefined;pending=false;again=false;removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake);removeEventListener('ah-notifications-changed',changed);removeEventListener('ah-work-items-changed',changed);};
 return {getSnapshot:()=>snapshot,subscribe:listener=>{
   clearTimeout(stopTimer);listeners.add(listener);
   if(!active){active=true;addEventListener('focus',wake);document.addEventListener('visibilitychange',wake);addEventListener('ah-notifications-changed',changed);addEventListener('ah-work-items-changed',changed);void poll();}
   return()=>{listeners.delete(listener);if(!listeners.size)stopTimer=setTimeout(stop,250);};
 },setCount:count=>{if(count!==snapshot.count)emit({...snapshot,count,revision:snapshot.revision+1});}};
}
const anonymous:Entry={getSnapshot:()=>empty,subscribe:()=>()=>{},setCount:()=>{}};
export function notificationCountStore(userId?:string):Entry {
 if(!userId)return anonymous;const workspace=activeNotificationWorkspace(userId),entryKey=userId+':'+workspace;let entry=entries.get(entryKey);if(!entry){entry=createEntry(userId,workspace);entries.set(entryKey,entry);}return entry;
}
