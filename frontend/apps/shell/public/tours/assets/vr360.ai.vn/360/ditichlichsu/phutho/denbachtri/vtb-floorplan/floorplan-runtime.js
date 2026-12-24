(function(){'use strict';
const DATA={
  "version": 1,
  "floorRotation": 0,
  "runtimeConfig": {
    "enabled": true,
    "openOnStart": false,
    "rememberState": true,
    "buttonPosition": "bottom-right",
    "panelPosition": "bottom-right",
    "defaultZoom": 0,
    "showMarkerName": true,
    "showRadar": true,
    "enableMarkerNavigation": true
  },
  "plans": [],
  "sceneIndex": {},
  "sceneGroups": {
    "version": 1,
    "groups": [
      {
        "id": "scene_group_1",
        "name": "Scene Group 1",
        "description": "",
        "icon": "",
        "color": "",
        "order": 0,
        "sceneIds": [
          "scene_pano1",
          "scene_pano2",
          "scene_pano3",
          "scene_pano4",
          "scene_pano5",
          "scene_pano6",
          "scene_pano7",
          "scene_pano8",
          "scene_pano9",
          "scene_pano10",
          "scene_pano11",
          "scene_pano12",
          "scene_pano13",
          "scene_pano14",
          "scene_pano15",
          "scene_pano16",
          "scene_pano17",
          "scene_pano18",
          "scene_pano19",
          "scene_pano20",
          "scene_pano21",
          "scene_pano22",
          "scene_pano23",
          "scene_pano24",
          "scene_pano25",
          "scene_pano26",
          "scene_pano27",
          "scene_pano28",
          "scene_pano29",
          "scene_pano30",
          "scene_pano31"
        ]
      }
    ],
    "sceneToGroup": {
      "scene_pano1": "scene_group_1",
      "scene_pano2": "scene_group_1",
      "scene_pano3": "scene_group_1",
      "scene_pano4": "scene_group_1",
      "scene_pano5": "scene_group_1",
      "scene_pano6": "scene_group_1",
      "scene_pano7": "scene_group_1",
      "scene_pano8": "scene_group_1",
      "scene_pano9": "scene_group_1",
      "scene_pano10": "scene_group_1",
      "scene_pano11": "scene_group_1",
      "scene_pano12": "scene_group_1",
      "scene_pano13": "scene_group_1",
      "scene_pano14": "scene_group_1",
      "scene_pano15": "scene_group_1",
      "scene_pano16": "scene_group_1",
      "scene_pano17": "scene_group_1",
      "scene_pano18": "scene_group_1",
      "scene_pano19": "scene_group_1",
      "scene_pano20": "scene_group_1",
      "scene_pano21": "scene_group_1",
      "scene_pano22": "scene_group_1",
      "scene_pano23": "scene_group_1",
      "scene_pano24": "scene_group_1",
      "scene_pano25": "scene_group_1",
      "scene_pano26": "scene_group_1",
      "scene_pano27": "scene_group_1",
      "scene_pano28": "scene_group_1",
      "scene_pano29": "scene_group_1",
      "scene_pano30": "scene_group_1",
      "scene_pano31": "scene_group_1"
    }
  },
  "scopeIndex": {
    "global": [],
    "sceneGroups": {}
  },
  "hotspotBindings": [],
  "hotspotBindingIndex": {}
};
const CONFIG=Object.assign({enabled:true,openOnStart:false,rememberState:true,buttonPosition:'bottom-right',panelPosition:'bottom-right',defaultZoom:0,showMarkerName:true,showRadar:true,enableMarkerNavigation:true},DATA.runtimeConfig||{});
const state={planId:'',floorId:'',activeMarkerId:'',sceneId:'',open:false,ready:false,hlookat:0,hfov:90};
const viewStates=new Map();
const runtimeText={moduleTitle:'Floor Plan',floor:'Floor',close:'Close',zoomIn:'Zoom In',zoomOut:'Zoom Out',fit:'Fit',imageUnavailable:'Floor Plan image unavailable'};
const sourceText={plans:Object.create(null),floors:Object.create(null),markers:Object.create(null)};
for(var spi=0;spi<(DATA.plans||[]).length;spi++){var sp=DATA.plans[spi];sourceText.plans[String(sp.id||'')]=String(sp.name||'');for(var sfi=0;sfi<(sp.floors||[]).length;sfi++){var sf=sp.floors[sfi],fk=String(sp.id||'')+'|'+String(sf.id||'');sourceText.floors[fk]=String(sf.name||'');for(var smi=0;smi<(sf.markers||[]).length;smi++){var sm=sf.markers[smi],mk=fk+'|'+String(sm.id||'');sourceText.markers[mk]=String(sm.title||'')}}}
const listeners=new Map(),unsubs=[];
let hookInstalled=false,resizeBound=false;
const ui={root:null,button:null,panel:null,title:null,floorSelect:null,view:null,world:null,rot:null,image:null,tip:null,zoom:1,panX:0,panY:0,naturalW:0,naturalH:0,dragging:false,dragX:0,dragY:0,startPanX:0,startPanY:0,renderKey:'',lastFocus:null};
function player(){return window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.getElementById('krpanoPlayer')||window.krpano||null}
function get(path,fallback){try{var k=player(),v=k&&typeof k.get==='function'?k.get(path):null;return v===null||v===undefined||v===''?fallback:v}catch(_){return fallback}}
function norm(v){v=Number(v)||0;return((v%360)+360)%360}
function esc(v){return String(v===null||v===undefined?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function plan(id){return(DATA.plans||[]).find(function(p){return p.id===String(id||'')})||null}
function floor(planId,floorId){var p=plan(planId);return p&&(p.floors||[]).find(function(f){return f.id===String(floorId||'')})||null}
function marker(planId,floorId,markerId){var f=floor(planId,floorId);return f&&(f.markers||[]).find(function(m){return m.id===String(markerId||'')})||null}
function currentScene(){return String(get('xml.scene','')||'')}
function sceneLocations(sceneId){return(DATA.sceneIndex[String(sceneId||currentScene())]||[]).slice()}
function sceneGroupId(sceneId){var sid=String(sceneId||currentScene()||'');if(!sid)return '';var mapped=String((DATA.sceneGroups&&DATA.sceneGroups.sceneToGroup||{})[sid]||'');if(mapped)return mapped;try{var sg=window.vtbSceneGroup||window.SceneGroup;if(sg&&typeof sg.ofScene==='function'){var hit=sg.ofScene(sid);if(hit&&hit.id)return String(hit.id)}}catch(_){}var attr=String(get('scene['+sid+'].group','')||get('scene['+sid+'].scene_group','')||'');return attr}
function scopedPlanId(sceneId){var sid=String(sceneId||currentScene()||''),gid=sceneGroupId(sid),groups=DATA.scopeIndex&&DATA.scopeIndex.sceneGroups||{},globals=DATA.scopeIndex&&DATA.scopeIndex.global||[];var ids=gid&&(groups[gid]||[]);if(ids&&ids[0])return String(ids[0]);return String(globals[0]||'')}
function sceneLocation(sceneId){var list=sceneLocations(sceneId),preferred=scopedPlanId(sceneId);return list.find(function(x){return x.planId===preferred&&x.floorId===state.floorId})||list.find(function(x){return x.planId===preferred})||list.find(function(x){return x.planId===state.planId&&x.floorId===state.floorId})||list.find(function(x){return x.planId===state.planId})||list[0]||null}
function emit(name,detail){var payload=Object.assign({current:current()},detail||{});window.dispatchEvent(new CustomEvent('vtb-floorplan-'+name,{detail:payload}));var set=listeners.get(name);if(set)for(var fn of Array.from(set))try{fn(payload)}catch(e){console.warn('[VTB FloorPlan listener]',name,e)}return payload}
function on(name,fn){if(typeof fn!=='function')return function(){};if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);return function(){var set=listeners.get(name);if(set)set.delete(fn)}}
function off(name,fn){var set=listeners.get(name);if(set)set.delete(fn)}
function viewKey(){return state.planId+'|'+state.floorId}
function saveViewState(){if(!CONFIG.rememberState||!state.planId||!state.floorId)return;viewStates.set(viewKey(),{zoom:ui.zoom,panX:ui.panX,panY:ui.panY})}
function restoreViewState(){if(!CONFIG.rememberState)return false;var saved=viewStates.get(viewKey());if(!saved)return false;ui.zoom=Number(saved.zoom)||1;ui.panX=Number(saved.panX)||0;ui.panY=Number(saved.panY)||0;applyWorld();return true}
function updateRuntimeText(){if(!ui.root)return;ui.button.setAttribute('aria-label',runtimeText.moduleTitle);ui.title.textContent=(plan(state.planId)||{}).name||runtimeText.moduleTitle;ui.floorSelect.setAttribute('aria-label',runtimeText.floor);var c=ui.root.querySelector('.vtb-fp-close');if(c)c.setAttribute('aria-label',runtimeText.close);var out=ui.root.querySelector('[data-z="out"]'),fit=ui.root.querySelector('[data-z="fit"]'),inn=ui.root.querySelector('[data-z="in"]');if(out)out.setAttribute('aria-label',runtimeText.zoomOut);if(fit)fit.setAttribute('aria-label',runtimeText.fit);if(inn)inn.setAttribute('aria-label',runtimeText.zoomIn)}
function configure(next){if(!next||typeof next!=='object')return Object.assign({},CONFIG);Object.assign(CONFIG,next);if(ui.root){ui.root.dataset.buttonPosition=CONFIG.buttonPosition;ui.root.dataset.panelPosition=CONFIG.panelPosition;ui.root.style.display=CONFIG.enabled===false?'none':'';renderRuntime(true);updateRuntimeText()}emit('config-change',{config:Object.assign({},CONFIG)});return Object.assign({},CONFIG)}
function selectDefault(){var preferred=scopedPlanId(currentScene());if(!preferred){state.planId='';state.floorId='';state.activeMarkerId='';return false}if(state.planId===preferred&&floor(state.planId,state.floorId))return true;var p=plan(preferred);if(!p){state.planId='';state.floorId='';state.activeMarkerId='';return false}var fs=(p.floors||[]).filter(function(f){return f.visible!==false}).sort(function(a,b){return(a.order||0)-(b.order||0)});state.planId=p.id;state.floorId=(fs[0]||p.floors&&p.floors[0]||{}).id||'';return !!state.floorId}
function sync(sceneId,allowSwitch){if(allowSwitch===undefined)allowSwitch=true;var s=String(sceneId||currentScene()||'');state.sceneId=s;var list=sceneLocations(s),preferred=scopedPlanId(s);if(allowSwitch&&!preferred){saveViewState();state.planId='';state.floorId='';state.activeMarkerId='';renderRuntime(true);setRuntimeAvailability(false);emit('scene-sync',{sceneId:s,location:null,sceneGroupId:sceneGroupId(s),scopedPlanId:''});return null}if(allowSwitch&&preferred&&state.planId!==preferred){saveViewState();var pp=plan(preferred),fs=pp&&(pp.floors||[]).filter(function(f){return f.visible!==false}).sort(function(a,b){return(a.order||0)-(b.order||0)});state.planId=preferred;state.floorId=((fs&&fs[0])||pp&&pp.floors&&pp.floors[0]||{}).id||''}if(preferred)setRuntimeAvailability(true);var hit=list.find(function(x){return x.planId===state.planId&&x.floorId===state.floorId})||list.find(function(x){return x.planId===state.planId})||null;if(hit&&allowSwitch&&hit.floorId!==state.floorId){saveViewState();state.floorId=hit.floorId}state.activeMarkerId=(hit&&hit.planId===state.planId&&hit.floorId===state.floorId)?hit.markerId:'';renderRuntime(false);emit('scene-sync',{sceneId:s,location:hit,sceneGroupId:sceneGroupId(s),scopedPlanId:preferred});return hit}
function syncView(){var h=Number(get('view.hlookat',0))||0,f=Number(get('view.hfov',get('view.fov',90)))||90;var changed=h!==state.hlookat||f!==state.hfov;state.hlookat=h;state.hfov=f;if(changed){updateRadar();emit('view-sync',{hlookat:h,hfov:f})}return{hlookat:h,hfov:f}}
function setFloor(planId,floorId){if(!floor(planId,floorId))return false;saveViewState();state.planId=String(planId);state.floorId=String(floorId);sync(state.sceneId||currentScene(),false);renderRuntime(true);emit('floor-change',{planId:state.planId,floorId:state.floorId});return true}
function open(planId){if(CONFIG.enabled===false)return false;if(planId){saveViewState();var p=plan(planId);if(!p)return false;state.planId=p.id;var fs=(p.floors||[]).filter(function(f){return f.visible!==false}).sort(function(a,b){return(a.order||0)-(b.order||0)});state.floorId=(fs[0]||p.floors&&p.floors[0]||{}).id||''}else selectDefault();state.open=true;ensureUi();sync(state.sceneId||currentScene(),true);renderRuntime(true);setOpenUi(true);emit('open');return true}
function close(){saveViewState();if(!state.open){setOpenUi(false);return true}state.open=false;setOpenUi(false);emit('close');return true}
function gotoScene(sceneId){var target=String(sceneId||'');if(!target)return false;var k=player();if(!k||typeof k.call!=='function')return false;try{k.call('loadscene('+target+',null,MERGE,BLEND(0.5));');return true}catch(e){console.warn('[VTB FloorPlan gotoScene]',e);return false}}
function fit(){fitRuntime(true);saveViewState();return current()}
function resetView(){viewStates.delete(viewKey());fitRuntime(true);return current()}
function toggle(){return state.open?close():open()}
function refresh(){selectDefault();var location=sync(currentScene(),true);var view=syncView();renderRuntime(true);emit('refresh',{location:location,view:view});return current()}
function current(){return{planId:state.planId,floorId:state.floorId,activeMarkerId:state.activeMarkerId,sceneId:state.sceneId,open:state.open,ready:state.ready,hlookat:state.hlookat,hfov:state.hfov,floorRotation:norm(DATA.floorRotation||0),config:Object.assign({},CONFIG)}}
function installKrpanoHook(){if(hookInstalled)return true;var k=player();if(!k||typeof k.set!=='function')return false;try{k.set('events[vtb_floorplan_runtime_events].keep',true);k.set('events[vtb_floorplan_runtime_events].onnewscene','js(window.vtbFloorPlan && window.vtbFloorPlan.bridge && window.vtbFloorPlan.bridge.sceneChanged());');k.set('events[vtb_floorplan_runtime_events].onloadcomplete','js(window.vtbFloorPlan && window.vtbFloorPlan.bridge && window.vtbFloorPlan.bridge.sceneChanged());');k.set('events[vtb_floorplan_runtime_events].onviewchange','js(window.vtbFloorPlan && window.vtbFloorPlan.bridge && window.vtbFloorPlan.bridge.viewChanged());');hookInstalled=true;return true}catch(e){console.warn('[VTB FloorPlan] krpano hook failed',e);return false}}
const bridge={getPlayer:player,getCurrentScene:currentScene,getView:function(){return{hlookat:Number(get('view.hlookat',0))||0,hfov:Number(get('view.hfov',get('view.fov',90)))||90}},sceneChanged:function(){var hit=sync(currentScene(),true);emit('scene-change',{location:hit})},viewChanged:function(){var v=syncView();emit('view-change',v)},resize:function(){layoutRuntime();emit('resize',{width:window.innerWidth||0,height:window.innerHeight||0})},install:installKrpanoHook};
function installEvents(){if(window.vtbRuntime&&typeof window.vtbRuntime.on==='function'){unsubs.push(window.vtbRuntime.on('first-scene-ready',function(e){sync(e&&e.scene,true);emit('scene-change',{location:sceneLocation(e&&e.scene)})}));unsubs.push(window.vtbRuntime.on('scene-ready',function(e){sync(e&&e.scene,true);emit('scene-change',{location:sceneLocation(e&&e.scene)})}));}installKrpanoHook();if(!resizeBound){window.addEventListener('resize',bridge.resize,{passive:true});resizeBound=true}}
function registerI18n(){var manifest={id:'floorplan',displayName:'Floor Plan',version:3,capabilities:{translatable:true,searchable:true},translatableFields:['name','title'].concat(["moduleTitle","workspaceSubtitle","workspaceClosedSubtitle","editMode","livePreview","saveProject","close","openWorkspace","addFloorPlan","planFloor","noFloorPlan","displayScope","globalScope","sceneGroupScope","sceneGroup","selectSceneGroup","appliesTo","sceneUnit","scopeGlobalHint","scopeGroupHint","scopeDuplicate","delete","floors","addFloor","noFloor","floorUnit","markerUnit","hideFloor","showFloor","unlock","lock","noImageSelected","noSceneAssigned","x","y","breadcrumbLabel","currentPlan","currentFloor","orientation","orientationMode","apply","cancel","editCalibration","startCalibration","startCalibrationHint","floorOrientation","floorOrientationHint","liveModeStatus","createFirstPlan","createFirstFloor","floorCanvas","zoomOut","fit","fitToViewport","actualSize","zoomIn","addMarker","imageLoadError","selectFloorImage","dividerHint","previewProperties","duplicate","floorName","floorImage","startScene","noneSelected","width","height","selectMarkerProperties","selectFloorProperties","workspaceClosedHint","marker","deleteMarker","name","heading","scene","appearance","assetLibrary","markerIcon","defaultDot","size","opacity","appearanceHint","mode","currentView","radar","fov","calibratingStatus","projectNotSaved","liveReadOnly","readyCalibrate","assignedScene","markerNoScene","openScene","headingHint","liveScenePreview","sceneNotAssigned","openingScene","assignSceneForPreview","orientationOverlay","projectSaved","headingAppliedNotSaved","alertFinishCalibration","alertFinishOrientation","alertOrientationBeforeCalibration","alertCalibrationBeforeOrientation","alertPreviewHeadingInvalid","alertOrientationAngleInvalid","deletePlanConfirm","deleteFloorConfirm","deleteFloorNote","deleteMarkerConfirm","floorLocked","planNameAria","floorPlanDefaultName","floorDefaultName","markerDefaultName"])};var adapter={applyAll:function(ctx){if(!ctx||!ctx.translate)return;var tr=ctx.translate;runtimeText.moduleTitle=tr('floorplan.ui.moduleTitle',runtimeText.moduleTitle);runtimeText.floor=tr('floorplan.ui.floors',runtimeText.floor);runtimeText.close=tr('floorplan.ui.close',runtimeText.close);runtimeText.zoomIn=tr('floorplan.ui.zoomIn',runtimeText.zoomIn);runtimeText.zoomOut=tr('floorplan.ui.zoomOut',runtimeText.zoomOut);runtimeText.fit=tr('floorplan.ui.fit',runtimeText.fit);for(var pi=0;pi<DATA.plans.length;pi++){var p=DATA.plans[pi],pk=String(p.id||'');p.name=tr('floorplan.'+p.id+'.name',sourceText.plans[pk]||p.name);for(var fi=0;fi<(p.floors||[]).length;fi++){var f=p.floors[fi],fk=pk+'|'+String(f.id||'');f.name=tr('floorplan.'+p.id+'.floor.'+f.id+'.name',sourceText.floors[fk]||f.name);for(var mi=0;mi<(f.markers||[]).length;mi++){var m=f.markers[mi],mk=fk+'|'+String(m.id||'');m.title=tr('floorplan.'+p.id+'.floor.'+f.id+'.marker.'+m.id+'.title',sourceText.markers[mk]||m.title)}}}renderRuntime(true);updateRuntimeText();emit('language-refresh')},refresh:function(ctx){this.applyAll(ctx)}};if(window.vtbLanguage&&window.vtbLanguage.registerModule)window.vtbLanguage.registerModule(manifest,adapter);else window.addEventListener('vtb-language-ready',function(){if(window.vtbLanguage&&window.vtbLanguage.registerModule)window.vtbLanguage.registerModule(manifest,adapter)},{once:true})}
function fullscreenHost(){return document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement||null}
function mountUiHost(){if(!ui.root)return;var host=fullscreenHost()||document.body;if(host&&ui.root.parentNode!==host)host.appendChild(ui.root)}
function bindFullscreenUi(){if(ui.fullscreenBound)return;ui.fullscreenBound=true;var sync=function(){mountUiHost();if(state.open)bridge.resize()};document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);document.addEventListener('MSFullscreenChange',sync)}
function ensureUi(){if(ui.root&&document.documentElement&&document.documentElement.contains(ui.root)){mountUiHost();return ui.root;}var root=document.createElement('div');root.id='vtb-floorplan-runtime';root.innerHTML='<button class="vtb-fp-btn" type="button" aria-label="Floor Plan" aria-expanded="false" aria-controls="vtb-floorplan-panel">🗺</button><section id="vtb-floorplan-panel" class="vtb-fp-panel" role="dialog" aria-modal="false" aria-hidden="true" tabindex="-1"><header class="vtb-fp-head"><strong class="vtb-fp-title">Floor Plan</strong><select class="vtb-fp-floor" aria-label="Floor"></select><button class="vtb-fp-close" type="button" aria-label="Close">×</button></header><div class="vtb-fp-view"><div class="vtb-fp-empty">Floor Plan</div><div class="vtb-fp-world"><div class="vtb-fp-rot"></div></div><div class="vtb-fp-tip"></div><div class="vtb-fp-zoom"><button type="button" data-z="out">−</button><button type="button" data-z="fit">⌂</button><button type="button" data-z="in">+</button></div></div></section>';
root.dataset.buttonPosition=CONFIG.buttonPosition;root.dataset.panelPosition=CONFIG.panelPosition;document.body.appendChild(root);ui.root=root;bindFullscreenUi();mountUiHost();ui.button=root.querySelector('.vtb-fp-btn');ui.panel=root.querySelector('.vtb-fp-panel');ui.title=root.querySelector('.vtb-fp-title');ui.floorSelect=root.querySelector('.vtb-fp-floor');ui.view=root.querySelector('.vtb-fp-view');ui.world=root.querySelector('.vtb-fp-world');ui.rot=root.querySelector('.vtb-fp-rot');ui.tip=root.querySelector('.vtb-fp-tip');ui.image=null;
ui.button.addEventListener('click',toggle);root.querySelector('.vtb-fp-close').addEventListener('click',close);ui.floorSelect.addEventListener('change',function(){setFloor(state.planId,this.value)});ui.view.addEventListener('wheel',function(e){e.preventDefault();zoomBy(e.deltaY<0?1.12:1/1.12,e.clientX,e.clientY)},{passive:false});ui.view.addEventListener('pointerdown',startPan);window.addEventListener('pointermove',movePan,{passive:false});window.addEventListener('pointerup',endPan,{passive:true});root.querySelector('.vtb-fp-zoom').addEventListener('click',function(e){var b=e.target.closest('button[data-z]');if(!b)return;var z=b.getAttribute('data-z');if(z==='fit')fitRuntime();else zoomBy(z==='in'?1.2:1/1.2)});root.addEventListener('keydown',function(e){if(e.key==='Escape'&&state.open){e.preventDefault();close()}});return root}
function setRuntimeAvailability(value){if(!ui.root)return;ui.button.style.display=value?'grid':'none';if(!value){state.open=false;ui.panel.classList.remove('is-open');ui.panel.setAttribute('aria-hidden','true');ui.button.setAttribute('aria-expanded','false')}}
function setOpenUi(value){ensureUi();var opening=!!value;if(opening)ui.lastFocus=document.activeElement;ui.panel.classList.toggle('is-open',opening);ui.panel.setAttribute('aria-hidden',opening?'false':'true');ui.button.setAttribute('aria-expanded',opening?'true':'false');if(opening){renderRuntime(true);updateRuntimeText();window.setTimeout(function(){try{ui.panel.focus({preventScroll:true})}catch(_){try{ui.panel.focus()}catch(__){}}},0)}else if(ui.lastFocus&&typeof ui.lastFocus.focus==='function'){try{ui.lastFocus.focus({preventScroll:true})}catch(_){try{ui.lastFocus.focus()}catch(__){}}}}
function visibleFloors(){var p=plan(state.planId);return p?(p.floors||[]).filter(function(f){return f.visible!==false}).sort(function(a,b){return(a.order||0)-(b.order||0)}):[]}
function updateFloorOptions(){if(!ui.floorSelect)return;var fs=visibleFloors();ui.floorSelect.innerHTML=fs.map(function(f){return'<option value="'+esc(f.id)+'"'+(f.id===state.floorId?' selected':'')+'>'+esc(f.name||f.id)+'</option>'}).join('');ui.floorSelect.style.display=fs.length>1?'block':'none'}
function renderRuntime(force){if(!ui.root)return;var p=plan(state.planId),f=floor(state.planId,state.floorId);if(!p||!f){ui.title.textContent='Floor Plan';ui.rot.innerHTML='';var em=ui.view.querySelector('.vtb-fp-empty');if(em)em.style.display='grid';return}var key=state.planId+'|'+state.floorId+'|'+String(f.imageUrl||'')+'|'+String(DATA.floorRotation||0);if(!force&&ui.renderKey===key){updateActive();updateRadar();return}ui.renderKey=key;ui.title.textContent=p.name||'Floor Plan';updateFloorOptions();var empty=ui.view.querySelector('.vtb-fp-empty');if(empty)empty.style.display=f.imageUrl?'none':'grid';ui.rot.innerHTML='';ui.image=null;if(!f.imageUrl){ui.rot.style.width='1px';ui.rot.style.height='1px';return}var img=document.createElement('img');img.className='vtb-fp-img';img.alt=f.name||'';ui.rot.appendChild(img);ui.image=img;img.addEventListener('load',function(){ui.naturalW=img.naturalWidth||Number(f.width)||1000;ui.naturalH=img.naturalHeight||Number(f.height)||700;img.style.width=ui.naturalW+'px';img.style.height=ui.naturalH+'px';ui.rot.style.width=ui.naturalW+'px';ui.rot.style.height=ui.naturalH+'px';ui.rot.style.transform='rotate('+norm(DATA.floorRotation||0)+'deg)';renderMarkers(f);if(!restoreViewState()){fitRuntime();if(Number(CONFIG.defaultZoom)>0){ui.zoom=Math.max(.05,Math.min(6,Number(CONFIG.defaultZoom)));applyWorld()}}},{once:true});img.addEventListener('error',function(){if(empty){empty.textContent='Floor Plan image unavailable';empty.style.display='grid'}},{once:true});img.src=f.imageUrl}
function renderMarkers(f){if(!ui.rot)return;ui.rot.querySelectorAll('.vtb-fp-marker').forEach(function(x){x.remove()});for(var i=0;i<(f.markers||[]).length;i++){var m=f.markers[i];if(m.visible===false)continue;var el=document.createElement('div');el.className='vtb-fp-marker'+(m.id===state.activeMarkerId?' is-active':'');el.setAttribute('data-marker-id',m.id);el.style.left=(Number(m.x||0)*100)+'%';el.style.top=(Number(m.y||0)*100)+'%';el.style.opacity=String(m.opacity===undefined?1:m.opacity);var scale=Math.max(.5,Math.min(3,Number(m.scale)||1));var visual=m.iconUrl?'<img class="vtb-fp-marker-icon" src="'+esc(m.iconUrl)+'" alt="">':'<span class="vtb-fp-marker-dot"></span>';el.innerHTML='<span class="vtb-fp-radar"><span class="vtb-fp-radar-cone"></span></span><span class="vtb-fp-visual" style="transform:scale('+scale+')">'+visual+'</span>';var icon=el.querySelector('.vtb-fp-marker-icon');if(icon)icon.onerror=function(){var dot=document.createElement('span');dot.className='vtb-fp-marker-dot';this.replaceWith(dot)};el.addEventListener('pointerenter',markerEnter);el.addEventListener('pointerleave',markerLeave);el.addEventListener('pointerdown',function(e){e.stopPropagation()});el.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();markerLeave();var id=e.currentTarget.getAttribute('data-marker-id'),target=marker(state.planId,state.floorId,id);navigateMarker(target)});ui.rot.appendChild(el)}updateRadar()}
function updateActive(){if(!ui.rot)return;ui.rot.querySelectorAll('.vtb-fp-marker').forEach(function(el){el.classList.toggle('is-active',el.getAttribute('data-marker-id')===state.activeMarkerId)})}
function updateRadar(){if(!ui.rot)return;if(CONFIG.showRadar===false){ui.rot.querySelectorAll('.vtb-fp-radar').forEach(function(r){r.style.display='none'});return;}var f=floor(state.planId,state.floorId),m=f&&marker(state.planId,state.floorId,state.activeMarkerId);ui.rot.querySelectorAll('.vtb-fp-radar').forEach(function(r){r.style.display='none'});if(!m)return;var el=ui.rot.querySelector('.vtb-fp-marker[data-marker-id="'+String(m.id).replace(/"/g,'\"')+'"]');if(!el)return;var radar=el.querySelector('.vtb-fp-radar'),cone=el.querySelector('.vtb-fp-radar-cone');if(!radar||!cone)return;radar.style.display='block';var angle=norm((Number(m.heading)||0)+state.hlookat);radar.style.transform='rotate('+(angle-90)+'deg)';var hf=Math.max(20,Math.min(140,Number(state.hfov)||90));var w=Math.max(36,Math.min(120,hf*.9));radar.style.width=w+'px';cone.style.width=w+'px'}

function navigateMarker(m){if(CONFIG.enableMarkerNavigation===false||!m)return false;var k=player();if(!k||typeof k.call!=='function')return false;var source=String(state.sceneId||currentScene()||'');var hs=DATA.hotspotBindingIndex&&DATA.hotspotBindingIndex[source+'::'+String(m.id||'')];if(hs){try{var action=typeof k.get==='function'?k.get('hotspot['+hs+'].onclick'):'';if(action){k.call(String(action));emit('marker-hotspot-navigate',{markerId:m.id,hotspotName:hs,sourceScene:source,sceneId:m.sceneId||''});return true}}catch(e){console.warn('[VTB FloorPlan hotspot binding]',e)}}if(!m.sceneId||String(m.sceneId)===source)return false;try{k.call('loadscene('+String(m.sceneId)+',null,MERGE,BLEND(0.5));');emit('marker-navigate',{markerId:m.id,sceneId:m.sceneId});return true}catch(e){console.warn('[VTB FloorPlan marker navigate]',e);return false}}
function markerEnter(e){var id=e.currentTarget.getAttribute('data-marker-id'),m=marker(state.planId,state.floorId,id);if(!m||!ui.tip||CONFIG.showMarkerName===false)return;ui.tip.textContent=m.title||m.sceneId||m.id||'';if(!ui.tip.textContent)return;var vr=ui.view.getBoundingClientRect(),r=e.currentTarget.getBoundingClientRect();ui.tip.style.left=(r.left-vr.left+r.width/2)+'px';ui.tip.style.top=(r.top-vr.top)+'px';ui.tip.classList.add('is-visible')}
function markerLeave(){if(ui.tip)ui.tip.classList.remove('is-visible')}
function layoutRuntime(){if(!state.open||!ui.view)return;if(ui.naturalW&&ui.naturalH)applyWorld()}
function fitRuntime(resetPan){if(resetPan===undefined)resetPan=true;if(!ui.view||!ui.naturalW||!ui.naturalH)return;var r=ui.view.getBoundingClientRect(),rot=norm(DATA.floorRotation||0)*Math.PI/180,c=Math.abs(Math.cos(rot)),s=Math.abs(Math.sin(rot)),bw=ui.naturalW*c+ui.naturalH*s,bh=ui.naturalW*s+ui.naturalH*c;ui.zoom=Math.max(.05,Math.min(4,Math.min((r.width-28)/Math.max(1,bw),(r.height-28)/Math.max(1,bh))));if(resetPan){ui.panX=0;ui.panY=0}applyWorld()}
function zoomBy(factor,cx,cy){if(!ui.view)return;var old=ui.zoom,next=Math.max(.05,Math.min(6,old*factor));if(next===old)return;var r=ui.view.getBoundingClientRect(),x=(Number.isFinite(cx)?cx-r.left:r.width/2)-r.width/2,y=(Number.isFinite(cy)?cy-r.top:r.height/2)-r.height/2;ui.panX=x-(x-ui.panX)*(next/old);ui.panY=y-(y-ui.panY)*(next/old);ui.zoom=next;applyWorld();saveViewState()}
function applyWorld(){if(!ui.world||!ui.view)return;var r=ui.view.getBoundingClientRect();ui.world.style.transform='translate('+(r.width/2+ui.panX)+'px,'+(r.height/2+ui.panY)+'px) scale('+ui.zoom+') translate('+(-ui.naturalW/2)+'px,'+(-ui.naturalH/2)+'px)'}
function startPan(e){if(e.button!==0||e.target.closest('.vtb-fp-zoom'))return;ui.dragging=true;ui.dragX=e.clientX;ui.dragY=e.clientY;ui.startPanX=ui.panX;ui.startPanY=ui.panY;ui.view.classList.add('is-panning');try{ui.view.setPointerCapture(e.pointerId)}catch(_){}}
function movePan(e){if(!ui.dragging)return;e.preventDefault();ui.panX=ui.startPanX+(e.clientX-ui.dragX);ui.panY=ui.startPanY+(e.clientY-ui.dragY);applyWorld()}
function endPan(){if(!ui.dragging)return;ui.dragging=false;if(ui.view)ui.view.classList.remove('is-panning');saveViewState()}
function widgetRegistry(){if(window.vtbWidgetRegistry)return window.vtbWidgetRegistry;var items=new Map();window.vtbWidgetRegistry={register:function(def){if(def&&def.id)items.set(def.id,def);return def},get:function(id){return items.get(id)||null},list:function(){return Array.from(items.values())}};return window.vtbWidgetRegistry}
function boot(){selectDefault();installEvents();registerI18n();sync(currentScene(),true);syncView();state.ready=true;if((DATA.plans||[]).length&&CONFIG.enabled!==false){ensureUi();setRuntimeAvailability(!!state.planId);renderRuntime(true);setOpenUi(false);updateRuntimeText();if(CONFIG.openOnStart&&state.planId)open()}widgetRegistry().register({id:'floorplan',name:'Floor Plan',type:'panel',api:window.vtbFloorPlan,config:CONFIG});emit('ready',{plans:(DATA.plans||[]).length});window.dispatchEvent(new CustomEvent('vtb-floorplan-ready',{detail:{plans:(DATA.plans||[]).length,version:3}}))}
window.vtbFloorPlan={version:3,phase:'fc4-runtime-polish',data:DATA,config:CONFIG,state:state,bridge:bridge,on:on,off:off,open:open,close:close,toggle:toggle,setFloor:setFloor,sync:sync,refresh:refresh,current:current,configure:configure,gotoScene:gotoScene,fit:fit,resetView:resetView,plan:plan,floor:floor,marker:marker,sceneLocation:sceneLocation,sceneLocations:sceneLocations,sceneGroupId:sceneGroupId,scopedPlanId:scopedPlanId,ui:ui};
window.open_floorplan=open;window.open_floorplan_floor=setFloor;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();