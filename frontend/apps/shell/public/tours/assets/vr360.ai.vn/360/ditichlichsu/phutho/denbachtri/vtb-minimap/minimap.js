(function(){
'use strict';

var MINIMAP_VERSION = '10.3.2';

var cfg = window.MINIMAP_CONFIG || { scenes: [] };
cfg.scenes = Array.isArray(cfg.scenes) ? cfg.scenes : [];
var configuredScenes = cfg.scenes.slice();
var runtimeScenesLoaded = false;
var connectionState = 'searching';
var viewerCache = null;
var viewerRetryCount = 0;
var DEFAULT_CENTER = cfg.defaultCenter || { lat: 21.028511, lng: 105.804817 }; // used only when the tour has no coordinates
var northOffset = Number(cfg.northOffset != null ? cfg.northOffset : 180); // panorama North calibration
var map = null;
var viewerMarker = null;
var arrowEl = null;
var explicitMarkers = [];
var tileLayers = {};
var activeTile = null;
var lastScene = '';
var lastHeading = null;
var currentScene = null;
var mapBusy = false;
var syncTimer = null;
var resizeObserver = null;
var lastMapWidth = 0;
var lastMapHeight = 0;
var routeLine = null;
var routeDestinationMarker = null;
var routeOriginMarker = null;
var userLocation = null;
var pendingRouteTarget = null;
var pendingRouteMatch = null;
var destinationScene = null;
var indoorRouteStartScene = null;
var projectMarkers = [];
var indoorRoute = [];
var indoorIndex = 0;
var autoWalkTimer = null;
var routeRequestId = 0;

function languageApi(){
  try { return (parent && parent.vtbLanguage) || window.vtbLanguage || null; }
  catch(e){ return window.vtbLanguage || null; }
}
function tr(key,fallback){
  var api=languageApi();
  try { return api && api.translate ? api.translate(key,fallback) : fallback; }
  catch(e){ return fallback; }
}
function sceneText(scene){
  if(!scene) return '';
  return tr('scene.'+scene.name+'.title', scene.title || scene.name);
}
function hotspotText(scene,h){
  if(!h) return '';
  var kind=(h.vtb_kind==='callout_pro'||h.style==='pit_hs_inf')?'calloutpro':(h.vtb_kind==='callout'?'callout':'hotspot');
  return tr(kind+'.'+String(scene&&scene.name||'')+'::'+String(h.name||'')+'.title', h.title || h.name);
}
function refreshLanguage(){
  for(var i=0;i<cfg.scenes.length;i++) cfg.scenes[i].title=sceneText(cfg.scenes[i]);
  initDestinationSelector();
  if(map){renderProjectMarkers();renderExplicitMarkers();}
  lastScene='';
  sync();
  applyStaticLabels();
}
function applyStaticLabels(){var labels={'route-to-scene':['minimap.ui.routeToScene','Route'],'clear-route':['minimap.ui.clearRoute','Clear route'],'build-indoor-route':['minimap.ui.buildIndoorRoute','Build tour route'],'auto-walk':['minimap.ui.autoWalk','Auto Walk'],'stop-walk':['minimap.ui.stopWalk','Stop'],'center':['minimap.ui.center','Center on panorama'],'route-title':['minimap.ui.routeTitle','Directions']};Object.keys(labels).forEach(function(id){var el=document.getElementById(id);if(el)el.textContent=tr(labels[id][0],labels[id][1]);});var type=document.getElementById('map-type');if(type&&type.options.length){if(type.options[0])type.options[0].textContent=tr('minimap.ui.streetMap','Street map');if(type.options[1])type.options[1].textContent=tr('minimap.ui.topographicMap','Topographic map');}var dest=document.getElementById('destination-scene');if(dest)dest.setAttribute('aria-label',tr('minimap.ui.destinationSelector','Select a project location'));if(type)type.setAttribute('aria-label',tr('minimap.ui.mapType','Map type'));var close=document.getElementById('close');if(close)close.setAttribute('aria-label',tr('minimap.ui.close','Close'));var indoor=document.querySelector('.indoor-head strong');if(indoor)indoor.textContent=tr('minimap.ui.indoorRoute','Scene route');var loading=mapEl&&mapEl.querySelector('.loading');if(loading)loading.textContent=tr('minimap.ui.loadingMap','Loading OpenStreetMap…');}

var sceneTitle = document.getElementById('scene-title');
var directionEl = document.getElementById('direction');
var positionEl = document.getElementById('position');
var selectedEl = document.getElementById('selected');
var mapEl = document.getElementById('map');
var routeSummaryEl = document.getElementById('route-summary');
var routeMetaEl = document.getElementById('route-meta');
var routeStepsEl = document.getElementById('route-steps');

function isKrpanoObject(obj){
  return !!(obj && typeof obj.get === 'function' && typeof obj.call === 'function');
}

function viewer(){
  if (isKrpanoObject(viewerCache)) return viewerCache;
  var candidates = [];
  try {
    if (parent && parent !== window) {
      candidates.push(parent.krpano, parent.krpanoObject, parent.pano, parent.viewer);
      var doc = parent.document;
      var ids = ['krpanoSWFObject','krpanoObject','krpano','pano','viewer'];
      for (var i=0;i<ids.length;i++) candidates.push(doc.getElementById(ids[i]));
      var nodes = doc.querySelectorAll('embed,object,[data-krpano],[id]');
      for (var n=0;n<nodes.length;n++) {
        var node = nodes[n];
        if (isKrpanoObject(node)) candidates.push(node);
      }
      for (var key in parent) {
        if (!Object.prototype.hasOwnProperty.call(parent,key)) continue;
        var value;
        try { value = parent[key]; } catch(ignore) { continue; }
        if (isKrpanoObject(value)) candidates.push(value);
      }
    }
  } catch (e) {}
  try { candidates.push(window.krpano, window.krpanoObject); } catch(e2) {}
  for (var c=0;c<candidates.length;c++) {
    if (isKrpanoObject(candidates[c])) { viewerCache = candidates[c]; return viewerCache; }
  }
  return null;
}

function kget(path){
  var k = viewer();
  try { return k && k.get ? k.get(path) : null; }
  catch (e) { return null; }
}

function kcall(code){
  var k = viewer();
  try {
    if (k && k.call) {
      k.call(code);
      return true;
    }
  } catch (e) {
    console.error(e);
  }
  return false;
}

function esc(s){
  return String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function norm360(v){
  v = Number(v) || 0;
  return (v % 360 + 360) % 360;
}

function angleDiff(a,b){
  var d = Math.abs(norm360(a) - norm360(b));
  return Math.min(d, 360 - d);
}

function findScene(name){
  for (var i = 0; i < cfg.scenes.length; i++) {
    if (cfg.scenes[i].name === name) return cfg.scenes[i];
  }
  return null;
}

function numberOrNull(value){
  if (value === null || value === undefined || value === '') return null;
  var n = Number(value);
  return isFinite(n) ? n : null;
}

function hasCoordinates(scene){
  return !!scene && numberOrNull(scene.lat) !== null && numberOrNull(scene.lng) !== null;
}

function readRuntimeScenes(k){
  if (!k || !k.get) return [];
  var count = Number(k.get('scene.count') || 0);
  var result = [];
  for (var i=0;i<count;i++) {
    var base='scene['+i+']';
    var name=String(k.get(base+'.name') || '');
    if (!name) continue;
    var title=String(k.get(base+'.title') || k.get(base+'.name') || name);
    var configured=null;
    for (var j=0;j<configuredScenes.length;j++) if (configuredScenes[j].name===name) { configured=configuredScenes[j]; break; }
    var lat=numberOrNull(k.get(base+'.lat'));
    var lng=numberOrNull(k.get(base+'.lng'));
    var heading=numberOrNull(k.get(base+'.heading'));
    result.push({
      name:name, title:tr('scene.'+name+'.title',(configured && configured.title) || title),
      lat: lat !== null ? lat : (configured ? numberOrNull(configured.lat) : null),
      lng: lng !== null ? lng : (configured ? numberOrNull(configured.lng) : null),
      heading: heading !== null ? heading : Number(configured && configured.heading || 0),
      hotspots:(configured && configured.hotspots) || [],
      configured:!!configured
    });
  }
  return result;
}

function mergeRuntimeScenes(){
  var k=viewer();
  if (!k) return false;
  var runtime=readRuntimeScenes(k);
  if (!runtime.length) return false;
  cfg.scenes=runtime;
  runtimeScenesLoaded=true;
  initDestinationSelector();
  if (map) renderProjectMarkers();
  return true;
}

function firstMappedScene(){
  for (var i=0;i<cfg.scenes.length;i++) if (hasCoordinates(cfg.scenes[i])) return cfg.scenes[i];
  return null;
}

function bearing(a,b){
  var p1 = a.lat * Math.PI / 180;
  var p2 = b.lat * Math.PI / 180;
  var dl = (b.lng - a.lng) * Math.PI / 180;
  var y = Math.sin(dl) * Math.cos(p2);
  var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return norm360(Math.atan2(y,x) * 180 / Math.PI);
}

function nearestHotspot(scene,b){
  if (!scene || !scene.hotspots || !scene.hotspots.length) return null;
  var best = null;
  var score = 999;
  for (var i = 0; i < scene.hotspots.length; i++) {
    var h = scene.hotspots[i];
    var hb = norm360((Number(scene.heading) || 0) + northOffset + Number(h.ath));
    var d = angleDiff(hb,b);
    if (d < score) {
      score = d;
      best = h;
    }
  }
  return best ? { hotspot: best, diff: score } : null;
}

function gotoHotspot(scene,h){
  selectedEl.hidden = false;
  selectedEl.textContent = tr('minimap.status.movingTo','Moving to:') + ' ' + hotspotText(scene,h);
  kcall("minimap_goto_hotspot('" + esc(scene.name) + "'," + Number(h.ath) + "," + Number(h.atv) + ",'" + esc(h.name) + "');");
}


function formatDistance(m){
  m = Number(m) || 0;
  return m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' km' : Math.round(m) + ' m';
}

function formatDuration(sec){
  sec = Number(sec) || 0;
  var min = Math.max(1, Math.round(sec / 60));
  if (min < 60) return min + ' ' + tr('minimap.ui.minutes','min');
  var h = Math.floor(min / 60);
  var r = min % 60;
  return h + ' ' + tr('minimap.ui.hours','hr') + (r ? ' ' + r + ' ' + tr('minimap.ui.minutes','min') : '');
}

function maneuverText(step){
  var m = step.maneuver || {};
  var type = m.type || '';
  var mod = m.modifier || '';
  var road = step.name ? tr('minimap.route.onto',' onto ') + step.name : '';
  var mapText = {
    'depart':tr('minimap.route.depart','Start'),'arrive':tr('minimap.route.arrive','Arrive at destination'),'turn':tr('minimap.route.turn','Turn'),
    'continue':tr('minimap.route.continue','Continue'),'new name':tr('minimap.route.continue','Continue'),'merge':tr('minimap.route.merge','Merge'),
    'on ramp':tr('minimap.route.onRamp','Take the ramp'),'off ramp':tr('minimap.route.offRamp','Exit the ramp'),'fork':tr('minimap.route.fork','Take the fork'),
    'end of road':tr('minimap.route.endOfRoad','At the end of the road, turn'),'roundabout':tr('minimap.route.roundabout','Enter the roundabout'),'rotary':tr('minimap.route.roundabout','Enter the roundabout'),'notification':tr('minimap.route.continue','Continue')
  };
  var dir = {'left':tr('minimap.route.left',' left'),'right':tr('minimap.route.right',' right'),'slight left':tr('minimap.route.slightLeft',' slight left'),'slight right':tr('minimap.route.slightRight',' slight right'),'sharp left':tr('minimap.route.sharpLeft',' sharp left'),'sharp right':tr('minimap.route.sharpRight',' sharp right'),'straight':tr('minimap.route.straight',' straight'),'uturn':tr('minimap.route.uturn',' U-turn')};
  var text = mapText[type] || tr('minimap.route.continue','Continue');
  if (type !== 'depart' && type !== 'arrive' && dir[mod]) text += dir[mod];
  return text + road + ' · ' + formatDistance(step.distance);
}

function clearRoute(){
  routeRequestId++;
  if (routeLine && map) map.removeLayer(routeLine);
  if (routeDestinationMarker && map) map.removeLayer(routeDestinationMarker);
  if (routeOriginMarker && map) map.removeLayer(routeOriginMarker);
  routeLine = null;
  routeDestinationMarker = null;
  routeOriginMarker = null;
  pendingRouteTarget = null;
  pendingRouteMatch = null;
  routeSummaryEl.hidden = true;
  routeStepsEl.innerHTML = '';
  routeMetaEl.textContent = '';
}

function showRouteDestination(latlng){
  if (!map || !window.L) return false;
  if (routeDestinationMarker) map.removeLayer(routeDestinationMarker);
  var icon = L.divIcon({
    className:'route-destination-icon',
    html:'<div class="route-pin"></div>',
    iconSize:[24,30],
    iconAnchor:[12,28]
  });
  routeDestinationMarker = L.marker(latlng,{icon:icon,zIndexOffset:900}).addTo(map);
  routeDestinationMarker.bindTooltip(tr('minimap.ui.destination','Destination'),{direction:'top',offset:[0,-20]});
  return true;
}

function showRouteOrigin(latlng){
  if (!map || !window.L) return false;
  if (routeOriginMarker) map.removeLayer(routeOriginMarker);
  var icon = L.divIcon({
    className:'route-origin-icon',
    html:'<div class="route-origin-dot"></div>',
    iconSize:[24,24],
    iconAnchor:[12,12]
  });
  routeOriginMarker = L.marker(latlng,{icon:icon,zIndexOffset:950}).addTo(map);
  routeOriginMarker.bindTooltip(tr('minimap.ui.currentLocation','Your current location'),{direction:'top',offset:[0,-12]});
  return true;
}

function renderRoute(route){
  if (!map || !window.L || !route) return false;
  if (routeLine) map.removeLayer(routeLine);
  var coords = route.geometry.coordinates.map(function(c){ return [c[1],c[0]]; });
  routeLine = L.polyline(coords,{color:'#1677ff',weight:5,opacity:0.85}).addTo(map);
  map.fitBounds(routeLine.getBounds(),{padding:[28,28],animate:true});
  routeMetaEl.textContent = formatDistance(route.distance) + ' · ' + tr('minimap.ui.approx','about') + ' ' + formatDuration(route.duration);
  routeStepsEl.innerHTML = '';
  var steps = route.legs && route.legs[0] ? route.legs[0].steps || [] : [];
  for (var i=0;i<Math.min(steps.length,8);i++){
    var li=document.createElement('li');
    li.textContent=maneuverText(steps[i]);
    routeStepsEl.appendChild(li);
  }
  if (steps.length > 8){
    var more=document.createElement('li');
    more.textContent=tr('minimap.route.moreSteps','… and {count} more steps').replace('{count}',steps.length-8);
    routeStepsEl.appendChild(more);
  }
  routeSummaryEl.hidden = false;
  return true;
}

function requestRouteFromUser(){
  var routeScene = destinationScene || currentScene;
  if (!routeScene) return;
  if (!hasCoordinates(routeScene)) { selectedEl.hidden=false; selectedEl.textContent=tr('minimap.route.sceneNoCoordinates','The selected Scene has no lat/lng coordinates for routing.'); return; }
  if (!navigator.geolocation) {
    selectedEl.hidden = false;
    selectedEl.textContent = tr('minimap.gps.notSupported','This browser does not support GPS geolocation.');
    return;
  }

  selectedEl.hidden = false;
  selectedEl.textContent = tr('minimap.gps.locating','Getting your current location…');

  navigator.geolocation.getCurrentPosition(function(pos){
    var origin = {lat:Number(pos.coords.latitude), lng:Number(pos.coords.longitude)};
    var target = {lat:Number(routeScene.lat), lng:Number(routeScene.lng)};
    userLocation = origin;
    pendingRouteTarget = target;
    pendingRouteMatch = null;
    showRouteOrigin([origin.lat,origin.lng]);
    showRouteDestination([target.lat,target.lng]);
    selectedEl.textContent = tr('minimap.route.finding','Finding a route to {name}…').replace('{name}',routeScene.title || routeScene.name);

    var id = ++routeRequestId;
    var base = (cfg.routeService || 'https://router.project-osrm.org').replace(/\/$/,'');
    var url = base + '/route/v1/driving/' + origin.lng + ',' + origin.lat + ';' + target.lng + ',' + target.lat + '?overview=full&geometries=geojson&steps=true&alternatives=false';

    fetch(url).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(data){
      if (id !== routeRequestId) return;
      if (!data || data.code !== 'Ok' || !data.routes || !data.routes.length) throw new Error(tr('minimap.route.notFound','No route found'));
      renderRoute(data.routes[0]);
      selectedEl.textContent = tr('minimap.route.createdTo','Route created from your location to {name}.').replace('{name}',routeScene.title || routeScene.name);
    }).catch(function(err){
      if (id !== routeRequestId) return;
      console.error(err);
      if (routeLine) map.removeLayer(routeLine);
      routeLine = L.polyline([[origin.lat,origin.lng],[target.lat,target.lng]],{color:'#1677ff',weight:4,dashArray:'8,8',opacity:.75}).addTo(map);
      map.fitBounds(routeLine.getBounds(),{padding:[28,28]});
      routeMetaEl.textContent=tr('minimap.route.fallbackLine','Road route unavailable; showing a reference straight line.');
      routeStepsEl.innerHTML='<li>'+tr('minimap.route.checkConnection','Check your network connection or routing service.')+'</li>';
      routeSummaryEl.hidden=false;
      selectedEl.textContent=tr('minimap.route.detailsUnavailable','Detailed directions could not be loaded.');
    });
  }, function(err){
    var msg = tr('minimap.gps.unavailable','Current location unavailable.');
    if (err && err.code === 1) msg = tr('minimap.ui.gpsDenied','Location permission was not granted.');
    else if (err && err.code === 2) msg = tr('minimap.ui.gpsUnavailable','Current location could not be determined.');
    else if (err && err.code === 3) msg = tr('minimap.ui.gpsTimeout','Location request timed out.');
    selectedEl.hidden = false;
    selectedEl.textContent = msg + ' ' + tr('minimap.gps.hint','Enable GPS and open the tour over HTTPS or localhost.');
  }, {
    enableHighAccuracy:true,
    timeout:12000,
    maximumAge:30000
  });
}


function loadProjectScene(sc, preserveStart){
  if (!sc) return;
  if (!preserveStart && currentScene && currentScene.name !== sc.name) indoorRouteStartScene = currentScene;
  destinationScene = sc;
  var select = document.getElementById('destination-scene');
  if (select) select.value = sc.name;
  selectedEl.hidden = false;
  selectedEl.textContent = tr('minimap.status.opening','Opening:') + ' ' + sceneText(sc);
  kcall("minimap_load_scene('" + esc(sc.name) + "');");
}

function initDestinationSelector(){
  var select = document.getElementById('destination-scene');
  if (!select) return;
  select.innerHTML = '';
  for (var i=0;i<cfg.scenes.length;i++){
    var sc=cfg.scenes[i];
    var opt=document.createElement('option');
    opt.value=sc.name; opt.textContent=sceneText(sc);
    select.appendChild(opt);
  }
  if (!destinationScene || !findScene(destinationScene.name)) destinationScene=cfg.scenes[0] || null;
  if (destinationScene) select.value=destinationScene.name;
  select.onchange=function(){
    destinationScene=findScene(this.value);
    if (!destinationScene) return;
    if (map && hasCoordinates(destinationScene)) map.panTo([Number(destinationScene.lat),Number(destinationScene.lng)]);
    else { selectedEl.hidden=false; selectedEl.textContent=tr('minimap.ui.sceneNoCoordinatesOpenable','This Scene has no map coordinates, but it can still be opened in the tour.'); }
    loadProjectScene(destinationScene, true);
  };
}

function renderProjectMarkers(){
  if (!map || !window.L) return false;
  for(var i=0;i<projectMarkers.length;i++) {
    if (projectMarkers[i] && map.hasLayer(projectMarkers[i])) map.removeLayer(projectMarkers[i]);
  }
  projectMarkers=[];
  var groups={};
  for(var j=0;j<cfg.scenes.length;j++){
    var sc=cfg.scenes[j];
    if (!hasCoordinates(sc)) continue;
    var key=Number(sc.lat).toFixed(7)+','+Number(sc.lng).toFixed(7);
    (groups[key]||(groups[key]=[])).push(sc);
  }
  Object.keys(groups).forEach(function(key){
    var scenes=groups[key], sc=scenes[0];
    var icon=L.divIcon({className:'project-place-icon',html:'<div class="project-place-pin">'+scenes.length+'</div>',iconSize:[34,34],iconAnchor:[17,17]});
    var marker=L.marker([sc.lat,sc.lng],{icon:icon,zIndexOffset:700}).addTo(map);
    var box=document.createElement('div'); box.className='project-popup';
    var title=document.createElement('strong'); title.textContent=scenes.length>1?tr('minimap.group.multiple','Locations at this position'):tr('minimap.group.single','Project location'); box.appendChild(title);
    scenes.forEach(function(item){
      var row=document.createElement('button'); row.type='button'; row.textContent=sceneText(item);
      row.addEventListener('click',function(){
        if (currentScene && currentScene.name !== item.name) indoorRouteStartScene = currentScene;
        destinationScene=item; loadProjectScene(item, true); map.closePopup();
      });
      box.appendChild(row);
    });
    marker.bindPopup(box,{maxWidth:240});
    projectMarkers.push(marker);
  });
  return true;
}


function sceneIndex(name){
  for(var i=0;i<cfg.scenes.length;i++) if(cfg.scenes[i].name===name) return i;
  return -1;
}

function buildIndoorRoute(){
  var to=destinationScene || currentScene || cfg.scenes[0];
  var from=indoorRouteStartScene || currentScene || cfg.scenes[0];
  if (from && to && from.name === to.name && indoorRoute.length > 1) from = indoorRoute[0];
  var a=sceneIndex(from.name), b=sceneIndex(to.name);
  if(a<0 || b<0) return;
  indoorRoute=[];
  var step=a<=b?1:-1;
  for(var i=a;;i+=step){ indoorRoute.push(cfg.scenes[i]); if(i===b) break; }
  indoorIndex=0;
  renderIndoorRoute();
  document.getElementById('auto-walk').disabled=indoorRoute.length<1;
  document.getElementById('stop-walk').disabled=true;
  selectedEl.hidden=false;
  selectedEl.textContent=tr('minimap.indoor.created','Created a {count}-scene route: {from} → {to}.').replace('{count}',indoorRoute.length).replace('{from}',from.title||from.name).replace('{to}',to.title||to.name);
  indoorRouteStartScene = from;
}

function renderIndoorRoute(){
  var wrap=document.getElementById('indoor-progress'), list=document.getElementById('indoor-steps');
  wrap.hidden=false; list.innerHTML='';
  document.getElementById('indoor-count').textContent=(indoorIndex+1)+'/'+Math.max(1,indoorRoute.length);
  indoorRoute.forEach(function(sc,idx){
    var li=document.createElement('li'); li.textContent=sceneText(sc);
    if(idx===indoorIndex) li.className='active';
    li.addEventListener('click',function(){ indoorIndex=idx; loadProjectScene(sc); renderIndoorRoute(); });
    list.appendChild(li);
  });
}

function stopAutoWalk(){
  if(autoWalkTimer) clearTimeout(autoWalkTimer);
  autoWalkTimer=null;
  document.getElementById('auto-walk').disabled=indoorRoute.length<1;
  document.getElementById('stop-walk').disabled=true;
}

function autoWalkNext(){
  if(!indoorRoute.length){stopAutoWalk();return;}
  var sc=indoorRoute[indoorIndex];
  loadProjectScene(sc, true); renderIndoorRoute();
  indoorIndex++;
  if(indoorIndex>=indoorRoute.length){
    indoorIndex=indoorRoute.length-1;
    selectedEl.hidden=false; selectedEl.textContent=tr('minimap.indoor.autoWalkComplete','Auto Walk completed.');
    stopAutoWalk(); renderIndoorRoute(); return;
  }
  autoWalkTimer=setTimeout(autoWalkNext,4200);
}

function startAutoWalk(){
  stopAutoWalk();
  if (!indoorRoute.length) {
    selectedEl.hidden=false;
    selectedEl.textContent=tr('minimap.indoor.createFirst','Create a tour route first.');
    return;
  }
  indoorIndex=0;
  document.getElementById('auto-walk').disabled=true;
  document.getElementById('stop-walk').disabled=false;
  autoWalkNext();
}

function clearExplicitMarkers(){
  if (!map) { explicitMarkers = []; return; }
  for (var i = 0; i < explicitMarkers.length; i++) {
    if (explicitMarkers[i] && map.hasLayer(explicitMarkers[i])) map.removeLayer(explicitMarkers[i]);
  }
  explicitMarkers = [];
}

function renderExplicitMarkers(){
  clearExplicitMarkers();
  if (!currentScene || !map) return;

  for (var i = 0; i < currentScene.hotspots.length; i++) {
    var h = currentScene.hotspots[i];
    if (h.maplat == null || h.maplng == null) continue;

    var marker = L.marker([Number(h.maplat), Number(h.maplng)], {
      title: hotspotText(currentScene,h)
    }).addTo(map);

    marker.bindTooltip(hotspotText(currentScene,h), { direction: 'top', offset: [0,-8] });
    (function(hh){
      marker.on('click', function(){ gotoHotspot(currentScene,hh); });
    })(h);
    explicitMarkers.push(marker);
  }
}

function makeViewerMarker(pos){
  if (!map || !window.L) return false;
  var icon = L.divIcon({
    className: 'viewer-leaflet-icon',
    html: '<div class="viewer-marker"><div class="arrow"></div><div class="ring"></div></div>',
    iconSize: [44,44],
    iconAnchor: [22,22]
  });
  viewerMarker = L.marker([pos.lat,pos.lng], { icon: icon, zIndexOffset: 1000 }).addTo(map);
  viewerMarker.bindTooltip(tr('minimap.ui.panoramaLocation','Panorama location'), { direction: 'top', offset: [0,-16] });
  var markerEl = viewerMarker.getElement();
  arrowEl = markerEl ? markerEl.querySelector('.arrow') : null;
  return true;
}

function updateArrow(deg){
  if (arrowEl) arrowEl.style.transform = 'rotate(' + norm360(deg) + 'deg)';
  directionEl.textContent = tr('minimap.ui.direction','Direction') + ' ' + Math.round(norm360(deg)) + '°';
}

function sync(){
  if (mapBusy) return;
  var k = viewer();
  if (!k || !k.get) {
    viewerRetryCount++;
    connectionState='searching';
    sceneTitle.textContent = viewerRetryCount < 20 ? tr('minimap.ui.loadingKrpano','Looking for KRPano…') : tr('minimap.ui.notConnected','Not connected to the tour');
    return;
  }

  if (!runtimeScenesLoaded) {
    connectionState='reading';
    sceneTitle.textContent=tr('minimap.status.connectedReading','Connected, reading Scene…');
    mergeRuntimeScenes();
  }

  var sn = String(kget('xml.scene') || '');
  var vh = Number(kget('view.hlookat') || 0);
  var sc = findScene(sn);

  if (!sc && sn) {
    mergeRuntimeScenes();
    sc=findScene(sn);
  }

  if (sc && sn !== lastScene) {
    currentScene = sc;
    lastScene = sn;
    if (!destinationScene) destinationScene = sc;
    sceneTitle.textContent = sceneText(sc);

    if (hasCoordinates(sc)) {
      positionEl.textContent = Number(sc.lat).toFixed(6) + ', ' + Number(sc.lng).toFixed(6);
      if (map) {
        var p = [Number(sc.lat),Number(sc.lng)];
        map.panTo(p);
        if (viewerMarker) viewerMarker.setLatLng(p);
        renderExplicitMarkers();
      }
    } else {
      positionEl.textContent = tr('minimap.ui.sceneNoCoordinates','Scene has no map coordinates');
      selectedEl.hidden=false;
      selectedEl.textContent=tr('minimap.status.sceneMissingCoordinates','Connected to the tour. Scene “{name}” has no lat/lng configuration.').replace('{name}',sc.title||sc.name);
    }
  }

  if (sc) {
    connectionState='connected';
    if (!hasCoordinates(sc)) sceneTitle.textContent=sceneText(sc)+' · '+tr('minimap.ui.sceneNoCoordinates','no coordinates');
    var hd = norm360((Number(sc.heading) || 0) + northOffset + vh);
    if (lastHeading === null || Math.abs(hd - lastHeading) > 0.2) {
      lastHeading = hd;
      updateArrow(hd);
    }
  } else if (sn) {
    sceneTitle.textContent=tr('minimap.status.connectedScene','Connected · Scene: {name}').replace('{name}',sn);
    positionEl.textContent=tr('minimap.status.sceneUnknown','Scene not recognized');
  } else {
    sceneTitle.textContent=tr('minimap.status.waitingScene','Connected, waiting for the tour to load a Scene…');
  }
}


function refreshMapSize(force){
  if (!map || !mapEl) return;
  var w = mapEl.clientWidth || 0;
  var h = mapEl.clientHeight || 0;
  if (!w || !h) return;
  if (force || w !== lastMapWidth || h !== lastMapHeight) {
    lastMapWidth = w;
    lastMapHeight = h;
    map.invalidateSize({ pan:false, animate:false });
  }
}

function installResizeFix(){
  if (window.ResizeObserver) {
    resizeObserver = new ResizeObserver(function(){
      window.requestAnimationFrame(function(){ refreshMapSize(true); });
    });
    resizeObserver.observe(mapEl);
    if (document.body) resizeObserver.observe(document.body);
  }

  window.addEventListener('resize', function(){
    setTimeout(function(){ refreshMapSize(true); }, 50);
  });

  window.addEventListener('focus', function(){
    setTimeout(function(){ refreshMapSize(true); }, 60);
  });

  document.addEventListener('visibilitychange', function(){
    if (!document.hidden) {
      setTimeout(function(){ refreshMapSize(true); }, 80);
    }
  });

  // KRPano iframe may initialize while hidden.
  // Recheck size so Leaflet redraws all tiles.
  var retries = 0;
  var sizeTimer = setInterval(function(){
    refreshMapSize(false);
    retries++;
    if (retries >= 20) clearInterval(sizeTimer);
  }, 250);
}

function setTileLayer(type){
  if (!map) return false;
  if (activeTile && map.hasLayer(activeTile)) map.removeLayer(activeTile);
  activeTile = tileLayers[type] || tileLayers.street;
  if (!activeTile) return false;
  activeTile.addTo(map);
  return true;
}

function initMap(){
  if (!window.L) throw new Error(tr('minimap.error.leaflet','Leaflet map library could not be loaded.'));
  if (!mapEl) throw new Error(tr('minimap.error.mapElement','Map element #map was not found.'));
  if (map) return map;
  var initialViewer=viewer();
  if (initialViewer) mergeRuntimeScenes();
  var first = firstMappedScene() || {lat:Number(DEFAULT_CENTER.lat),lng:Number(DEFAULT_CENTER.lng),name:'',title:''};
  mapEl.innerHTML = '';
  map = L.map(mapEl, {
    center: [first.lat,first.lng],
    zoom: 15,
    zoomControl: true,
    attributionControl: true,
    zoomAnimation: true,
    fadeAnimation: false,
    markerZoomAnimation: false,
    inertia: true,
    wheelDebounceTime: 70,
    wheelPxPerZoomLevel: 90
  });

  tileLayers.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
    updateWhenZooming: false,
    updateWhenIdle: true,
    keepBuffer: 3,
    detectRetina: false
  });

  tileLayers.topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | Map style &copy; OpenTopoMap',
    updateWhenZooming: false,
    updateWhenIdle: true,
    keepBuffer: 3,
    detectRetina: false
  });

  setTileLayer('street');
  makeViewerMarker({lat:first.lat,lng:first.lng});
  initDestinationSelector();
  renderProjectMarkers();

  map.whenReady(function(){
    refreshMapSize(true);
    renderProjectMarkers();
    sync();
  });

  map.on('zoomstart movestart', function(){ mapBusy = true; });
  map.on('zoomend moveend', function(){
    mapBusy = false;
    sync();
  });

  map.on('click', function(e){
    if (!currentScene || !hasCoordinates(currentScene)) return;
    var b = bearing({lat:Number(currentScene.lat),lng:Number(currentScene.lng)},{lat:e.latlng.lat,lng:e.latlng.lng});
    var match = nearestHotspot(currentScene,b);
    if (match) gotoHotspot(currentScene,match.hotspot);
  });

  sync();
  syncTimer = setInterval(sync,500);
  installResizeFix();
  setTimeout(function(){ refreshMapSize(true); },80);
  setTimeout(function(){ refreshMapSize(true); },300);
  setTimeout(function(){ refreshMapSize(true); },700);
  return map;
}

function showError(message){
  mapEl.innerHTML = '<div class="loading">' + message + '</div>';
}

document.getElementById('close').addEventListener('click', function(){
  kcall('close_smart_minimap();');
});

document.getElementById('route-to-scene').addEventListener('click', requestRouteFromUser);

document.getElementById('center').addEventListener('click', function(){
  var sc=destinationScene||currentScene; if (map && sc && hasCoordinates(sc)) map.setView([Number(sc.lat),Number(sc.lng)],15); else { selectedEl.hidden=false; selectedEl.textContent=tr('minimap.ui.sceneNoCoordinates','The current Scene has no map coordinates.'); }
});

document.getElementById('map-type').addEventListener('change', function(){
  setTileLayer(this.value);
});

document.getElementById('clear-route').addEventListener('click', clearRoute);
document.getElementById('build-indoor-route').addEventListener('click', buildIndoorRoute);
document.getElementById('auto-walk').addEventListener('click', startAutoWalk);
document.getElementById('stop-walk').addEventListener('click', stopAutoWalk);


setInterval(function(){ if (!runtimeScenesLoaded || !viewerCache) sync(); },1000);

try {
  applyStaticLabels();
  try{if(parent&&parent.addEventListener){parent.addEventListener('vtb-language-change',refreshLanguage);parent.addEventListener('vtb-i18n-module-refresh',function(e){if(!e.detail||['scene','hotspot','callout','calloutpro','minimap'].indexOf(e.detail.moduleId)>=0)refreshLanguage()})}}catch(_e){}
  window.addEventListener('vtb-language-change',refreshLanguage);
  initMap();
} catch (e) {
  console.error(e);
  showError(e.message || tr('minimap.error.init','OpenStreetMap could not be initialized.'));
}
})();
