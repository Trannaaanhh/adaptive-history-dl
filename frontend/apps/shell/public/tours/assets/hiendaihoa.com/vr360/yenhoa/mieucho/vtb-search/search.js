(function(){
'use strict';

var documents=[];
var resolved=[];
var q=document.getElementById('query');
var results=document.getElementById('results');
var count=document.getElementById('count');
var closeBtn=document.getElementById('close');
var clearBtn=document.getElementById('clear');
var diagnostics={ready:false,source:'none',documents:0,resolved:0,language:'',lastQuery:'',matches:0,error:''};

var localLanguageConfig=null;
var localTranslations={};
var languageWindows=[];
var lastLanguage='';
var lastRevision=-1;

function accessibleWindows(){
  var out=[],seen=[];
  function add(w){if(!w||seen.indexOf(w)>=0)return;try{void w.location.href;seen.push(w);out.push(w)}catch(_){}}
  add(window);
  try{add(window.parent)}catch(_){}
  try{add(window.top)}catch(_){}
  try{add(window.opener)}catch(_){}
  return out;
}
function hostWindow(){
  var wins=accessibleWindows();
  for(var i=0;i<wins.length;i++)try{if(wins[i].vtbLanguage||wins[i].vtbI18n||wins[i].krpano||wins[i].krpanoSWFObject)return wins[i]}catch(_){}
  return wins[wins.length-1]||window;
}
function languageApi(){
  var wins=accessibleWindows();
  for(var i=0;i<wins.length;i++)try{var api=wins[i].vtbLanguage||wins[i].vtbI18n;if(api)return api}catch(_){}
  return null;
}
function rawLocal(code,key){return localTranslations&&localTranslations[code]?localTranslations[code][key]:undefined}
function detectedLanguage(){
  var api=languageApi();
  try{if(api&&api.getLanguage)return api.getLanguage()}catch(_){}
  var values=[];
  for(var i=0;i<accessibleWindows().length;i++)try{values.push(new URL(accessibleWindows()[i].location.href).searchParams.get('lang')||'')}catch(_){}
  try{values.push(localStorage.getItem('vtb.language')||'')}catch(_){}
  values.push(document.documentElement.lang||'');
  var langs=(localLanguageConfig&&localLanguageConfig.languages)||[];
  function supported(code){code=String(code||'').toLowerCase();for(var j=0;j<langs.length;j++){var c=String(langs[j].code||'').toLowerCase();if(c===code||c===code.split('-')[0])return langs[j].code}return''}
  for(var k=0;k<values.length;k++){var hit=supported(values[k]);if(hit)return hit}
  return (localLanguageConfig&&localLanguageConfig.defaultLanguage)||values.find(Boolean)||'vi';
}
function currentLanguage(){return detectedLanguage()}
function t(key,fallback){
  var api=languageApi();
  try{if(api&&api.translate)return api.translate(key,fallback)}catch(_){}
  var code=currentLanguage(),own=rawLocal(code,key);
  if(own!==undefined&&own!=='')return own;
  var base=rawLocal(localLanguageConfig&&localLanguageConfig.defaultLanguage,key);
  return base!==undefined&&base!==''?base:fallback;
}
function uiT(field,fallback){
  var value=t('search.ui.'+field,'');
  if(value!==undefined&&value!==null&&String(value)!=='')return value;
  return t('search.'+field,fallback);
}
function translateFor(code,key,fallback){
  var api=languageApi();
  try{if(api&&api.translateFor)return api.translateFor(code,key,fallback)}catch(_){}
  var own=rawLocal(code,key);if(own!==undefined&&own!=='')return own;
  var base=rawLocal(localLanguageConfig&&localLanguageConfig.defaultLanguage,key);
  return base!==undefined&&base!==''?base:fallback;
}
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim()}
function strip(s){var d=document.createElement('div');d.innerHTML=String(s||'');return d.textContent||d.innerText||''}
function escAction(s){return String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}
function htmlEscape(s){return String(s||'').replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}
function viewer(){
  try{
    var h=hostWindow(),doc=h.document;
    return h.krpano||h.krpanoSWFObject||doc.getElementById('krpanoSWFObject')||doc.getElementById('krpanoObject')||doc.getElementById('krpanoPlayer')||doc.querySelector('[data-krpano], embed[id], object[id]')||null;
  }catch(_){return null}
}
function closePanel(){var k=viewer();if(k&&k.call)k.call('close_hotspot_search();')}
function loadJson(url){return fetch(url+'?vtb='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json()})}

function resolveDocument(doc){
  var title=t(doc.titleKey,doc.fallbackTitle||doc.name||'');
  var subtitle=t(doc.subtitleKey,doc.fallbackSubtitle||'');
  var description=t(doc.descriptionKey,doc.fallbackDescription||'');
  var tooltip=t(doc.tooltipKey,doc.fallbackTooltip||'');
  var sceneTitle=t(doc.sceneTitleKey,doc.fallbackSceneTitle||doc.scene||'');
  var aliases=[];
  if(Array.isArray(doc.aliases))aliases=doc.aliases.slice();
  if(Array.isArray(doc.aliasKeys))for(var i=0;i<doc.aliasKeys.length;i++)aliases.push(t(doc.aliasKeys[i],''));
  return Object.assign({},doc,{title:title,searchtitle:title,subtitle:subtitle,text:description,tooltip:tooltip,scene_title:sceneTitle,aliases:aliases.filter(Boolean)});
}
function resolveAll(){
  diagnostics.language=currentLanguage();
  resolved=documents.map(resolveDocument);
  diagnostics.resolved=resolved.length;
}
function fuzzyScore(hay,query){
  if(!query)return 0;if(hay===query)return 1000;if(hay.indexOf(query)===0)return 850;var idx=hay.indexOf(query);if(idx>=0)return 700-Math.min(idx,100);var qi=0,gaps=0,last=-1;for(var i=0;i<hay.length&&qi<query.length;i++){if(hay[i]===query[qi]){if(last>=0)gaps+=i-last-1;last=i;qi++}}return qi===query.length?400-Math.min(gaps,250):-1;
}
function go(item){
  var k=viewer();if(!k||!k.call){alert(uiT('krpanoDisconnected','Không kết nối được với KRPano.'));return}
  var nav=item.goto||{};
  if(item.kind==='scene'||item.module==='scene'){k.call("goto_scene_search_result('"+escAction(nav.scene||item.scene||item.name)+"');");return}
  k.call("goto_hotspot_search_result('"+escAction(nav.scene||item.scene)+"',"+Number(nav.ath!=null?nav.ath:item.ath)+","+Number(nav.atv!=null?nav.atv:item.atv)+",'"+escAction(nav.object||item.name)+"','"+escAction(item.kind||'point')+"');");
  try{hostWindow().dispatchEvent(new CustomEvent('vtb-discovery-goto',{detail:{document:item}}))}catch(_){ }
}
function categoryLabel(item){
  var moduleId=item.module||'hotspot';
  var fallback=moduleId==='calloutpro'?'Callout Pro':moduleId==='callout'?'Callout':moduleId==='polygon'?'Polygon':moduleId==='scene'?'Scene':'Hotspot';
  return uiT(moduleId==='calloutpro'?'categoryCalloutPro':moduleId==='callout'?'categoryCallout':moduleId==='polygon'?'categoryPolygon':moduleId==='scene'?'categoryScene':'categoryHotspot',fallback);
}
function render(){
  var raw=q.value.trim(),nq=norm(raw);results.innerHTML='';diagnostics.lastQuery=raw;
  var counts={};resolved.forEach(function(x){counts[x.module]=(counts[x.module]||0)+1});
  if(!nq){
    count.textContent=resolved.length+' '+uiT('availableSuffix','mục có thể tìm kiếm');
    results.innerHTML='<div class="empty"><strong>'+htmlEscape(uiT('title','Tìm kiếm tour'))+'</strong>'+htmlEscape(uiT('hint','Nhập tên, từ hoặc địa điểm cần tìm.'))+'</div>';
    q.placeholder=uiT('placeholder','Tìm scene, hotspot, polygon...');diagnostics.matches=0;return;
  }
  var terms=nq.split(/\s+/),found=[];
  for(var i=0;i<resolved.length;i++){
    var it=resolved[i];
    var title=norm(it.title||it.tooltip||it.name);
    var hay=norm([it.module,it.kind,it.name,it.title,it.subtitle,it.text,strip(it.html),it.tooltip,(it.keywords||[]).join?it.keywords.join(' '):it.keywords,(it.aliases||[]).join(' '),it.scene_title].join(' '));
    var ok=true,score=0;
    for(var z=0;z<terms.length;z++){var s=fuzzyScore(hay,terms[z]);if(s<0){ok=false;break}score+=s}
    if(!ok)continue;
    if(title===nq)score+=1200;else if(title.indexOf(nq)===0)score+=900;else if(title.indexOf(nq)>=0)score+=650;
    if(it.module==='scene')score+=80;
    found.push({item:it,score:score});
  }
  found.sort(function(a,b){return b.score-a.score||String(a.item.title).localeCompare(String(b.item.title),diagnostics.language||'vi')});
  diagnostics.matches=found.length;count.textContent=found.length+' '+uiT('results','kết quả');
  if(!found.length){results.innerHTML='<div class="empty"><strong>'+htmlEscape(uiT('noResult','Không tìm thấy'))+'</strong>'+htmlEscape(uiT('noResultDetail','Không có nội dung phù hợp với'))+' “'+htmlEscape(raw)+'”.</div>';return}
  found.forEach(function(row){var item=row.item,b=document.createElement('button');b.type='button';b.className='result result-'+(item.kind||item.module);var isScene=item.module==='scene'||item.kind==='scene';var desc=isScene?uiT('openScene','Nhấn để mở scene'):(item.text||item.subtitle||item.tooltip||categoryLabel(item)+': '+item.name);b.innerHTML='<div class="top"><span class="title"></span><span class="scene"></span></div><div class="desc"></div><div class="meta"><span class="type"></span><span class="code"></span></div>';b.querySelector('.title').textContent=item.title||item.tooltip||item.name;b.querySelector('.scene').textContent=isScene?uiT('panorama','Toàn cảnh'):(item.scene_title||item.scene||'');b.querySelector('.desc').textContent=desc;b.querySelector('.type').textContent=categoryLabel(item)+(item.kind==='polygon'&&item.point_count?' · '+item.point_count+' '+uiT('points','điểm'):'');b.querySelector('.code').textContent=item.name||item.uuid||'';b.onclick=function(){go(item)};results.appendChild(b)})
}
function refreshLanguage(){
  var lang=currentLanguage();
  document.documentElement.lang=lang;
  lastLanguage=lang;
  var api=languageApi();try{lastRevision=api&&api.getRevision?Number(api.getRevision()):-1}catch(_){lastRevision=-1}
  resolveAll();render();
  var heading=document.querySelector('header h1');if(heading)heading.textContent=uiT('title','Smart Search');
  if(closeBtn){closeBtn.setAttribute('aria-label',uiT('close','Đóng'));closeBtn.title=uiT('close','Đóng')}
  if(clearBtn){clearBtn.setAttribute('aria-label',uiT('clear','Xóa'));clearBtn.title=uiT('clear','Xóa')}
}
function attachLanguageEvents(){
  languageWindows=accessibleWindows();
  languageWindows.forEach(function(w){
    try{
      w.addEventListener('vtb-language-ready',refreshLanguage);
      w.addEventListener('vtb-language-change',refreshLanguage);
      w.addEventListener('vtb-translation-updated',refreshLanguage);
      w.addEventListener('vtb-i18n-module-refresh',function(e){if(!e.detail||['scene','hotspot','polygon','callout','calloutpro','search'].indexOf(e.detail.moduleId)>=0)refreshLanguage()});
    }catch(_){}
  });
  window.addEventListener('message',function(e){var d=e.data||{};if(d.type==='vtb-language-change'||d.type==='vtb-language-ready'||d.type==='vtb-i18n-refresh')refreshLanguage()});
  window.addEventListener('storage',function(e){if(e.key==='vtb.language')refreshLanguage()});
}
function loadLanguageFallback(){
  return Promise.all([
    loadJson('../vtb-language/language-config.json').catch(function(){return null}),
    loadJson('../vtb-language/translations.json').catch(function(){return {}})
  ]).then(function(values){localLanguageConfig=values[0]||localLanguageConfig;localTranslations=values[1]||localTranslations;});
}
function init(){
  var inline=Array.isArray(window.VTB_DISCOVERY_DOCUMENTS)?window.VTB_DISCOVERY_DOCUMENTS:[];
  attachLanguageEvents();
  Promise.all([
    loadLanguageFallback(),
    inline.length?Promise.resolve(inline):loadJson('discovery-documents.json').catch(function(){return loadJson('search-data.json')})
  ]).then(function(values){var d=values[1];documents=Array.isArray(d)?d:(d.documents||[]);diagnostics.source=inline.length&&documents===inline?'inline':'discovery-documents.json';diagnostics.documents=documents.length;diagnostics.ready=true;refreshLanguage();try{hostWindow().dispatchEvent(new CustomEvent('vtb-discovery-ready',{detail:{documents:documents.length,language:currentLanguage()}}))}catch(_){}}).catch(function(e){diagnostics.error=String(e.message||e);diagnostics.ready=true;documents=[];resolved=[];refreshLanguage();console.error('[VTB Discovery]',e)});
  setInterval(function(){
    var lang=currentLanguage(),api=languageApi(),revision=-1;try{revision=api&&api.getRevision?Number(api.getRevision()):-1}catch(_){}
    if(lang!==lastLanguage||revision!==lastRevision)refreshLanguage();
  },500);
}
q.addEventListener('input',render);q.addEventListener('keydown',function(e){if(e.key==='Escape'){if(q.value){q.value='';render()}else closePanel()}else if(e.key==='Enter'){var first=results.querySelector('.result');if(first)first.click()}});closeBtn.onclick=closePanel;clearBtn.onclick=function(){q.value='';q.focus();render()};
window.vtbDiscovery={search:function(query){q.value=query||'';render();return diagnostics.matches},refresh:refreshLanguage,getDocuments:function(){return resolved.slice()},getDiagnostics:function(){return Object.assign({},diagnostics)},goto:go};
setTimeout(init,50);
})();
