import {tokenStorage} from '../shared-types/apiClient';
import {notificationsApi} from './notifications';
import type {NavigationBadges} from '../shared-types/notifications';

type Snapshot = {count:number; unseen:number; pendingTasks:number; badges:NavigationBadges; error:boolean; revision:number};
interface Entry {getSnapshot:()=>Snapshot;subscribe:(listener:()=>void)=>()=>void;setCount:(count:number)=>void;}
const key = Symbol.for('adaptive-history.notification-counts');
const host = globalThis as typeof globalThis & {[key]?:Map<string,Entry>};
const entries = host[key] || (host[key] = new Map());
const empty:Snapshot = {count:0,unseen:0,pendingTasks:0,badges:{},error:false,revision:0};

function createEntry(userId:string):Entry {
  let snapshot = empty, fetched = 0, pending = false, again = false;
  let controller:AbortController | undefined;
  let timer:ReturnType<typeof setInterval> | undefined, stopTimer:ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<()=>void>();
  const publish = (count:number,error:boolean,badges=snapshot.badges,unseen=snapshot.unseen,pendingTasks=snapshot.pendingTasks) => {
    snapshot = {count,unseen,pendingTasks,badges,error,revision:snapshot.revision+1}; listeners.forEach(listener=>listener());
  };
  const poll = async (force=false) => {
    if (!controller || controller.signal.aborted || document.hidden || tokenStorage.getUser<{id:string}>()?.id!==userId) return;
    if (pending) {if(force) again=true; return;}
    if (!force && Date.now()-fetched<29000) return;
    pending=true; const signal=controller.signal;
    try {const result=await notificationsApi.count(signal); if(!signal.aborted && tokenStorage.getUser<{id:string}>()?.id===userId) {fetched=Date.now(); publish(result.unread_count,false,result.badges||{},result.unseen_count??result.unread_count,result.pending_task_count??0);}}
    catch {if(!signal.aborted) publish(snapshot.count,true);}
    finally {pending=false;if(again){again=false;void poll(true);}}
  };
  const wake = () => {if(Date.now()-fetched>1000) void poll(true);};
  const changed = () => void poll(true);
  const stop = () => {
    controller?.abort();controller=undefined;clearInterval(timer);timer=undefined;
    removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake);removeEventListener('ah-notifications-changed',changed);removeEventListener('ah-work-items-changed',changed);
  };
  return {
    getSnapshot:()=>snapshot,
    subscribe:(listener:()=>void) => {
      clearTimeout(stopTimer);listeners.add(listener);
      if(!timer){controller=new AbortController();void poll();timer=setInterval(()=>void poll(),30000);
        addEventListener('focus',wake);document.addEventListener('visibilitychange',wake);addEventListener('ah-notifications-changed',changed);addEventListener('ah-work-items-changed',changed);}
      return ()=>{listeners.delete(listener);if(!listeners.size)stopTimer=setTimeout(stop,250);};
    },
    setCount:(count:number)=>{if(count!==snapshot.count || snapshot.error)publish(count,false);},
  };
}

const anonymous = {getSnapshot:()=>empty,subscribe:(_listener:()=>void)=>()=>{},setCount:(_count:number)=>{}};
export function notificationCountStore(userId?:string):Entry {
  if(!userId) return anonymous;
  let entry=entries.get(userId);if(!entry){entry=createEntry(userId);entries.set(userId,entry);}return entry;
}
