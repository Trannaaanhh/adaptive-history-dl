(function(){'use strict';
const S={state:'BOOT',player:null,scene:'',ready:false,hooked:false,listeners:new Map(),timer:0};
const log=(...a)=>console.info('[VTB Runtime]',...a);
function player(){return window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.getElementById('krpanoPlayer')||window.krpano||null}
function getScene(){try{const k=S.player||player();return String(k&&typeof k.get==='function'?(k.get('xml.scene')||''):'')}catch(_){return''}}
function emit(name,detail={}){const payload={...detail,state:S.state,scene:detail.scene||S.scene||getScene()};window.dispatchEvent(new CustomEvent('vtb-'+name,{detail:payload}));const set=S.listeners.get(name);if(set)for(const fn of [...set])try{fn(payload)}catch(e){console.error('[VTB Runtime] listener',name,e)}}
function on(name,fn){if(typeof fn!=='function')return()=>{};if(!S.listeners.has(name))S.listeners.set(name,new Set());S.listeners.get(name).add(fn);return()=>S.listeners.get(name)?.delete(fn)}
function setState(next,detail={}){if(S.state===next)return;S.state=next;emit('runtime-state',{...detail,next});log(next,detail)}
function sceneChanged(){const name=getScene();if(!name)return;const first=!S.ready;S.scene=name;if(first){S.ready=true;setState('FIRST_SCENE_READY',{scene:name});emit('first-scene-ready',{scene:name});setState('TOUR_READY',{scene:name});emit('tour-ready',{scene:name});setState('RUNNING',{scene:name})}else emit('scene-ready',{scene:name})}
function installHook(){if(S.hooked||!S.player||typeof S.player.call!=='function')return false;try{S.player.call("add(events[vtb_runtime_events]);set(events[vtb_runtime_events].keep,true);set(events[vtb_runtime_events].onnewscene,js(window.vtbRuntime && window.vtbRuntime.sceneChanged()));set(events[vtb_runtime_events].onloadcomplete,js(window.vtbRuntime && window.vtbRuntime.sceneChanged()));");S.hooked=true;return true}catch(e){console.warn('[VTB Runtime] hook failed',e);return false}}
function probe(attempt=0){S.player=player();if(S.player&&typeof S.player.get==='function'){if(S.state==='BOOT')setState('WAIT_KRPANO');installHook();const name=getScene();if(name){sceneChanged();return}}if(attempt<240)S.timer=setTimeout(()=>probe(attempt+1),100);else console.error('[VTB Runtime] KRPano/first scene not ready')}
function start(){if(S.timer)clearTimeout(S.timer);probe(0)}
window.vtbRuntime={start,on,emit,getState:()=>S.state,getCurrentScene:()=>S.scene||getScene(),isReady:()=>S.ready,sceneChanged,state:S};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();