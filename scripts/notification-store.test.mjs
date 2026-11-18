import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../frontend/apps/shell/package.json',import.meta.url));
const {build}=require('esbuild');
const compiled=await build({entryPoints:['frontend/packages/shared-api/notificationStore.ts'],bundle:true,write:false,format:'iife',globalName:'N',plugins:[{name:'mock-boundaries',setup(b){b.onResolve({filter:/apiClient$|^\.\/notifications$/},()=>({path:'mock',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const tokenStorage={getUser:()=>globalThis.authUser}; export const notificationsApi={count:(signal)=>globalThis.fetchCount(signal)};'}));}}]});
const result=(revision='v1')=>({revision,unread_count:1,unseen_count:1,pending_task_count:1,badges:{STUDENT:{assignments:{tasks:1,unread:0,total:1}}}});
async function harness(handler=async()=>result()){
 let now=0,id=0,calls=0;const timers=new Map(),events=new EventTarget(),document=new EventTarget();document.hidden=false;
 const g={Date:class extends Date{static now(){return now;}},console,AbortController,Event,authUser:{id:'a'},document,localStorage:{getItem:()=>g.workspace||null},addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),setTimeout:(f,ms)=>{timers.set(++id,{at:now+ms,f});return id;},clearTimeout:i=>timers.delete(i),fetchCount:signal=>{calls++;return handler(signal);}};
 vm.runInNewContext(compiled.outputFiles[0].text,g);const store=g.N.notificationCountStore('a');
 const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 const tick=async ms=>{const end=now+ms;await flush();for(;;){const next=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].f();await flush();}now=end;await flush();};
 return {g,store,tick,flush,calls:()=>calls,emit:()=>events.dispatchEvent(new Event('ah-notifications-changed')),visibility:hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));}};
}
test('shared subscribers poll once every 4s and unchanged revision does not re-render',async()=>{const h=await harness();let updates=0;h.store.subscribe(()=>updates++);h.store.subscribe(()=>{});await h.flush();assert.equal(h.calls(),1);assert.equal(updates,1);await h.tick(12000);assert.equal(h.calls(),4);assert.equal(updates,1);});
test('failure backoff is 8,16,30,60 seconds and success resets to 4 seconds',async()=>{let fail=true;const h=await harness(async()=>{if(fail)throw Error('offline');return result();});h.store.subscribe(()=>{});await h.flush();for(const delay of [8000,16000,30000,60000]){const n=h.calls();await h.tick(delay-1);assert.equal(h.calls(),n);await h.tick(1);assert.equal(h.calls(),n+1);}fail=false;h.emit();await h.flush();assert.equal(h.store.getSnapshot().error,false);const n=h.calls();await h.tick(4000);assert.equal(h.calls(),n+1);});
test('hidden tab aborts old request and resumes immediately without accepting stale response',async()=>{const pending=[];const h=await harness(signal=>new Promise(resolve=>pending.push({signal,resolve})));h.store.subscribe(()=>{});assert.equal(h.calls(),1);h.visibility(true);assert.equal(pending[0].signal.aborted,true);await h.tick(20000);assert.equal(h.calls(),1);h.visibility(false);assert.equal(h.calls(),2);pending[0].resolve(result('stale'));await h.flush();assert.equal(h.store.getSnapshot().revision,0);pending[1].resolve(result('new'));await h.flush();assert.equal(h.store.getSnapshot().revision,1);});
test('business changes coalesce while one request is in flight',async()=>{const pending=[];const h=await harness(()=>new Promise(resolve=>pending.push(resolve)));h.store.subscribe(()=>{});for(let i=0;i<20;i++)h.emit();assert.equal(h.calls(),1);pending.shift()(result());await h.flush();assert.equal(h.calls(),2);pending.shift()(result());await h.flush();assert.equal(h.calls(),2);});
test('response from prior account never updates snapshot',async()=>{let resolve;const h=await harness(()=>new Promise(r=>resolve=r));const stop=h.store.subscribe(()=>{});h.g.authUser={id:'b'};resolve(result());await h.flush();assert.equal(h.store.getSnapshot().revision,0);stop();await h.tick(10000);assert.equal(h.calls(),1);});
test('changed server revision reloads even when unread count stays equal',async()=>{let value='v1';const h=await harness(async()=>result(value));h.store.subscribe(()=>{});await h.flush();const old=h.store.getSnapshot().revision;value='v2';await h.tick(4000);assert.equal(h.store.getSnapshot().revision,old+1);});

test('successful request latency does not add drift to the 4s cadence',async()=>{const pending=[];const h=await harness(()=>new Promise(resolve=>pending.push(resolve)));h.store.subscribe(()=>{});await h.tick(1500);pending.shift()(result());await h.flush();await h.tick(2499);assert.equal(h.calls(),1);await h.tick(1);assert.equal(h.calls(),2);});

test('workspace switch isolates cache and ignores prior workspace response',async()=>{
 const pending=[];const h=await harness(()=>new Promise(resolve=>pending.push(resolve)));
 h.store.subscribe(()=>{});h.g.workspace='PARENT';const other=h.g.N.notificationCountStore('a');other.subscribe(()=>{});
 pending[0](result('old'));await h.flush();assert.equal(h.store.getSnapshot().revision,0);
 pending[1](result('parent'));await h.flush();assert.equal(other.getSnapshot().revision,1);
 assert.notEqual(h.store,other);
});
