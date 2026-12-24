(function(){
'use strict';
var PDF='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.6.82/pdf.min.mjs',WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.6.82/pdf.worker.min.mjs';
var state={config:null,sceneId:'',sceneGroupId:'',language:'vi',active:null,doc:null,page:1,mode:'single',zoom:1,pdfjs:null,pendingOpen:null};
function mobileLayout(){return Math.min(window.innerWidth||9999,document.documentElement.clientWidth||9999)<=820}
function effectiveMode(){return mobileLayout()?'single':state.mode}

function byId(id){return state.config&&state.config.flipbooks.find(function(x){return x.id===id})}
function allowed(f){var s=f.scope||{type:'global'};if(s.type==='scene')return (s.sceneIds||[]).indexOf(state.sceneId)>=0;if(s.type==='scene-group')return s.sceneGroupId&&s.sceneGroupId===state.sceneGroupId;return true}
function available(){return state.config?state.config.flipbooks.filter(allowed):[]}
function text(f,key){var t=f.translations&&f.translations[state.language];return t&&t[key]||f[key]||''}
function el(t,c){var n=document.createElement(t);if(c)n.className=c;return n}
function fullscreenHost(){return document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement||null}
function runtimeHost(){return fullscreenHost()||document.body}
function mount(node){var host=runtimeHost();if(node&&host&&node.parentNode!==host)host.appendChild(node);return node}
function ensureUi(){
 var o=document.getElementById('vtb-flipbook-runtime');if(o)return o;
 o=el('div','vtb-fb-overlay');o.id='vtb-flipbook-runtime';o.innerHTML='<div class="vtb-fb-shell" role="dialog" aria-modal="true"><div class="vtb-fb-head"><div><div class="vtb-fb-title"></div><div class="vtb-fb-desc"></div></div><button class="vtb-fb-close" aria-label="Close">×</button></div><div class="vtb-fb-toolbar"><button data-a="prev">‹</button><input data-a="page" type="number" min="1"><span data-a="count"></span><button data-a="next">›</button><button data-a="out">−</button><button data-a="zoom">100%</button><button data-a="in">+</button><select data-a="mode"><option value="single">1 page</option><option value="double">2 pages</option></select><button data-a="full">⛶</button></div><div class="vtb-fb-stage"><canvas></canvas><canvas hidden></canvas><div class="vtb-fb-loading">Loading PDF…</div></div></div>';
 mount(o);
 o.querySelector('.vtb-fb-close').onclick=close;
 o.addEventListener('click',function(e){if(e.target===o)close()});
 o.querySelector('[data-a="prev"]').onclick=function(){turn('prev')};
 o.querySelector('[data-a="next"]').onclick=function(){turn('next')};
 o.querySelector('[data-a="page"]').onchange=function(){go(+this.value||1)};
 o.querySelector('[data-a="out"]').onclick=function(){state.zoom=Math.max(.5,state.zoom-.2);draw()};
 o.querySelector('[data-a="in"]').onclick=function(){state.zoom=Math.min(3,state.zoom+.2);draw()};
 o.querySelector('[data-a="zoom"]').onclick=function(){state.zoom=1;var st=o.querySelector('.vtb-fb-stage');st.scrollLeft=0;st.scrollTop=0;draw()};
 o.querySelector('[data-a="mode"]').onchange=function(){
   var oldMode=state.mode;
   state.mode=this.value==='double'?'double':'single';
   if(effectiveMode()==='double'&&!mobileLayout()&&state.page>1&&state.page%2===0)state.page--;
   if(effectiveMode()==='single'&&oldMode==='double'){
     var cs=o.querySelectorAll('.vtb-fb-stage > canvas');
     if(cs[1]){cs[1].hidden=true;cs[1].width=1;cs[1].height=1;cs[1].style.width='0px';cs[1].style.height='0px'}
   }
   clearTurn();draw()
 };
 o.querySelector('[data-a="full"]').onclick=function(){var shell=o.querySelector('.vtb-fb-shell');if(document.fullscreenElement)document.exitFullscreen();else shell.requestFullscreen&&shell.requestFullscreen()};
 document.addEventListener('keydown',function(e){if(!o.classList.contains('is-open'))return;if(e.key==='Escape')close();else if(e.key==='ArrowRight')turn('next');else if(e.key==='ArrowLeft')turn('prev')});
 if(!window.__vtbFlipbookFullscreenBound){window.__vtbFlipbookFullscreenBound=true;['fullscreenchange','webkitfullscreenchange','MSFullscreenChange'].forEach(function(ev){document.addEventListener(ev,function(){mount(document.getElementById('vtb-flipbook-runtime'))})})}
 if(!window.__vtbFlipbookResizeBound){
   window.__vtbFlipbookResizeBound=true;var resizeTimer=0;
   var onResize=function(){clearTimeout(resizeTimer);resizeTimer=setTimeout(function(){var x=document.getElementById('vtb-flipbook-runtime');if(x&&x.classList.contains('is-open')&&state.doc){state.zoom=1;clearTurn();draw()}},140)};
   window.addEventListener('resize',onResize,{passive:true});window.addEventListener('orientationchange',onResize,{passive:true})
 }
 return o
}
async function engine(){if(state.pdfjs)return state.pdfjs;state.pdfjs=await import(PDF);state.pdfjs.GlobalWorkerOptions.workerSrc=WORKER;return state.pdfjs}
async function open(id){
 if(!state.config){state.pendingOpen=String(id||'');return true}
 var f=id?byId(id):available()[0];if(!f||!allowed(f))return false;
 var o=ensureUi(),loading=o.querySelector('.vtb-fb-loading');
 clearTurn();
 var oldDoc=state.doc;state.doc=null;
 try{oldDoc&&oldDoc.destroy&&oldDoc.destroy()}catch(_){}
 var stage=o.querySelector('.vtb-fb-stage'),oldCanvases=stage.querySelectorAll(':scope > canvas');
 oldCanvases.forEach(function(c){c.width=1;c.height=1;c.style.width='0px';c.style.height='0px';c.hidden=true});
 stage.classList.remove('double','zero-gap','zoomed');
 stage.scrollLeft=0;stage.scrollTop=0;
 state.active=f;state.page=Math.max(1,+f.startPage||1);state.mode=f.pageMode==='double'?'double':'single';state.zoom=1;
 o.querySelector('.vtb-fb-title').textContent=text(f,'name');o.querySelector('.vtb-fb-desc').textContent=text(f,'description');
 o.querySelector('[data-a="mode"]').value=state.mode;o.querySelector('.vtb-fb-stage').style.setProperty('--fb-bg',f.appearance&&f.appearance.background||'#111');o.querySelector('.vtb-fb-stage').style.setProperty('--fb-gap',String(f.appearance&&f.appearance.pageGap!=null?f.appearance.pageGap:4)+'px');
 o.classList.add('is-open');loading.hidden=false;
 try{var p=await engine();state.doc=await p.getDocument({url:f.pdfUrl}).promise;state.page=Math.min(state.page,state.doc.numPages);await draw();return true}catch(e){loading.textContent='PDF error';console.error('[KSP Flipbook]',e);return false}
}
async function renderPage(n,c,maxW,maxH){
 var page=await state.doc.getPage(n),base=page.getViewport({scale:1});
 var fit=Math.min(maxW/base.width,maxH/base.height,2),scale=fit*state.zoom,vp=page.getViewport({scale:scale}),d=Math.min(devicePixelRatio||1,2);
 c.hidden=false;c.width=Math.max(1,Math.floor(vp.width*d));c.height=Math.max(1,Math.floor(vp.height*d));c.style.width=Math.floor(vp.width)+'px';c.style.height=Math.floor(vp.height)+'px';
 var ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
 await page.render({canvasContext:ctx,viewport:vp,transform:d===1?null:[d,0,0,d,0,0]}).promise
}
var drag=null,turnBusy=false,touchZoom={active:false,startDistance:0,startZoom:1,startX:0,startY:0,scrollLeft:0,scrollTop:0};
function clampPage(n){return Math.max(1,Math.min(state.doc?state.doc.numPages:1,Number(n)||1))}
function turnStack(direction){
 var front=effectiveMode()==='double'?(direction==='next'?Math.min(state.doc.numPages,state.page+1):state.page):state.page;
 return direction==='next'?{front:front,back:(front+1<=state.doc.numPages?front+1:null),under:(front+2<=state.doc.numPages?front+2:null)}:{front:front,back:(front-1>=1?front-1:null),under:(front-2>=1?front-2:null)}
}
function imageFromCanvas(c,w,h,cls){var img=document.createElement('img');img.className=cls;img.alt='';img.draggable=false;img.src=c.toDataURL('image/png');img.style.width=w+'px';img.style.height=h+'px';return img}
async function textureForPage(n,w,h,cls){
 var c=document.createElement('canvas');
 if(n==null){c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));var x=c.getContext('2d',{alpha:false});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);c.style.width=w+'px';c.style.height=h+'px'}
 else await renderPage(n,c,w,h);
 return imageFromCanvas(c,w,h,cls)
}
function clearTurn(){var s=document.querySelector('.vtb-fb-stage');if(!s)return;s.querySelectorAll('.vtb-fb-turn-sheet,.vtb-fb-under').forEach(function(n){n.remove()});s.classList.remove('is-dragging')}
async function makeTurn(direction){
 clearTurn();var o=ensureUi(),stage=o.querySelector('.vtb-fb-stage'),cs=stage.querySelectorAll(':scope > canvas');
 var source=direction==='next'&&effectiveMode()==='double'&&!cs[1].hidden?cs[1]:cs[0],r=source.getBoundingClientRect(),sr=stage.getBoundingClientRect();
 if(r.width<2||r.height<2)return null;
 var stack=turnStack(direction),left=r.left-sr.left+stage.scrollLeft,top=r.top-sr.top+stage.scrollTop;
 var sheet=document.createElement('div');sheet.className='vtb-fb-turn-sheet '+direction;sheet.style.left=left+'px';sheet.style.top=top+'px';sheet.style.width=r.width+'px';sheet.style.height=r.height+'px';
 var under=document.createElement('div');under.className='vtb-fb-under';under.style.left=left+'px';under.style.top=top+'px';under.style.width=r.width+'px';under.style.height=r.height+'px';under.style.visibility='hidden';under.style.opacity='0';
 var front=imageFromCanvas(source,r.width,r.height,'vtb-fb-face front');
 var pair=await Promise.all([textureForPage(stack.back,r.width,r.height,'vtb-fb-face back'),textureForPage(stack.under,r.width,r.height,'')]);
 under.appendChild(pair[1]);stage.appendChild(under);
 var curl=document.createElement('div');curl.className='vtb-fb-curl';var shadow=document.createElement('div');shadow.className='vtb-fb-curl-shadow';
 sheet.append(front,pair[0],curl,shadow);stage.appendChild(sheet);
 return {sheet:sheet,under:under,width:r.width,direction:direction,progress:0}
}
function setTurnProgress(x,p){
 p=Math.max(0,Math.min(1,p));x.progress=p;
 var strength=Math.max(30,Math.min(70,Number(state.active&&state.active.appearance&&state.active.appearance.curlStrength||50)))/50;
 var curl=Math.sin(Math.min(1,p*(1.20+.18*strength))*Math.PI/2),curlpx=Math.min(58*strength,x.width*.092*strength)*Math.pow(curl,.88),lift=Math.sin(p*Math.PI)*14*strength;
 var deg=p*178*(x.direction==='next'?-1:1),bend=Math.sin(p*Math.PI)*5;
 x.sheet.style.setProperty('--curl',String(curl));x.sheet.style.setProperty('--curlpx',curlpx+'px');
 x.sheet.style.transform='perspective(1900px) rotateY('+deg+'deg) skewY('+(x.direction==='next'?-bend:bend)+'deg) translateZ('+lift+'px)';
 if(x.under){x.under.style.visibility=p>=.18?'visible':'hidden';x.under.style.opacity=p>=.18?String(Math.min(1,(p-.18)/.22)):'0'}
}
async function finishTurn(x,commit){
 if(!x)return;
 if(!commit){
   if(x.under)x.under.remove();await draw();
   x.sheet.style.transition='transform 240ms cubic-bezier(.22,.61,.36,1)';x.sheet.style.setProperty('--curl','0');x.sheet.style.setProperty('--curlpx','0px');x.sheet.style.transform='perspective(1900px) rotateY(0deg) skewY(0deg) translateZ(0)';
   await new Promise(function(r){setTimeout(r,240)});clearTurn();drag=null;turnBusy=false;return
 }
 x.sheet.style.transition='transform 240ms cubic-bezier(.22,.61,.36,1)';x.sheet.style.transform='perspective(1900px) rotateY('+(x.direction==='next'?-178:178)+'deg)';
 await new Promise(function(r){setTimeout(r,120)});go(state.page+(x.direction==='next'?1:-1)*(effectiveMode()==='double'?2:1),false);await draw();await new Promise(function(r){setTimeout(r,120)});clearTurn();drag=null;turnBusy=false
}
async function turn(direction){
 if(turnBusy||!state.doc)return false;
 var can=direction==='next'?(effectiveMode()==='double'?state.page+1:state.page)<state.doc.numPages:state.page>1;if(!can)return false;
 if(mobileLayout()){go(state.page+(direction==='next'?1:-1));return true}
 if(state.active&&state.active.appearance&&state.active.appearance.animation==='none'){go(state.page+(direction==='next'?1:-1)*(effectiveMode()==='double'?2:1));return true}
 turnBusy=true;try{var x=await makeTurn(direction);if(!x){turnBusy=false;return false}x.sheet.style.transition='transform 520ms cubic-bezier(.22,.61,.36,1)';setTurnProgress(x,1);await new Promise(function(r){setTimeout(r,260)});go(state.page+(direction==='next'?1:-1)*(effectiveMode()==='double'?2:1),false);await draw();await new Promise(function(r){setTimeout(r,260)});clearTurn();turnBusy=false;return true}catch(e){console.warn('[KSP Flipbook turn]',e);clearTurn();turnBusy=false;return false}
}
function dragDirection(clientX){
 var s=ensureUi().querySelector('.vtb-fb-stage'),r=s.getBoundingClientRect(),x=clientX-r.left;
 if(effectiveMode()==='double'){if(x>=r.width*.58)return'next';if(x<=r.width*.42)return'prev';return null}
 return x>=r.width*.5?'next':'prev'
}
function installTouchReader(){
 var s=ensureUi().querySelector('.vtb-fb-stage');if(s.dataset.touchReaderInstalled)return;s.dataset.touchReaderInstalled='1';
 function dist(a,b){var dx=a.clientX-b.clientX,dy=a.clientY-b.clientY;return Math.sqrt(dx*dx+dy*dy)}
 s.addEventListener('touchstart',function(e){
   if(!mobileLayout()||!state.doc)return;
   if(e.touches.length===2){
     touchZoom.active=true;touchZoom.startDistance=dist(e.touches[0],e.touches[1]);touchZoom.startZoom=state.zoom;
     touchZoom.startX=(e.touches[0].clientX+e.touches[1].clientX)/2;touchZoom.startY=(e.touches[0].clientY+e.touches[1].clientY)/2;
     touchZoom.scrollLeft=s.scrollLeft;touchZoom.scrollTop=s.scrollTop;e.preventDefault()
   }
 },{passive:false});
 s.addEventListener('touchmove',function(e){
   if(!mobileLayout()||!touchZoom.active||e.touches.length!==2)return;
   var d=dist(e.touches[0],e.touches[1]);if(!touchZoom.startDistance)return;
   var next=Math.max(.75,Math.min(5,touchZoom.startZoom*(d/touchZoom.startDistance)));
   if(Math.abs(next-state.zoom)>.015){state.zoom=next;draw()}
   e.preventDefault()
 },{passive:false});
 s.addEventListener('touchend',function(e){if(e.touches.length<2)touchZoom.active=false},{passive:true});
 s.addEventListener('touchcancel',function(){touchZoom.active=false},{passive:true});
}
function installDrag(){
 var s=ensureUi().querySelector('.vtb-fb-stage');installTouchReader();if(s.dataset.dragInstalled)return;s.dataset.dragInstalled='1';
 var pending=null;
 s.addEventListener('pointerdown',function(e){if(mobileLayout()||turnBusy||drag||pending||!state.doc||e.button!==0||state.active&&state.active.appearance&&state.active.appearance.animation!=='realistic')return;var d=dragDirection(e.clientX);if(!d)return;var can=d==='next'?(effectiveMode()==='double'?state.page+1:state.page)<state.doc.numPages:state.page>1;if(!can)return;pending={id:e.pointerId,d:d,x:e.clientX,y:e.clientY,starting:false};s.setPointerCapture&&s.setPointerCapture(e.pointerId)});
 s.addEventListener('pointermove',function(e){
   if(drag&&drag.id===e.pointerId){var raw=drag.direction==='next'?(drag.startX-e.clientX):(e.clientX-drag.startX),p=Math.max(0,Math.min(1,raw/Math.max(80,drag.width*.78)));setTurnProgress(drag,p);e.preventDefault();return}
   if(!pending||pending.id!==e.pointerId||pending.starting)return;var dx=e.clientX-pending.x,dy=e.clientY-pending.y;if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.15)return;if((pending.d==='next'&&dx>=0)||(pending.d==='prev'&&dx<=0))return;
   var q=pending;q.starting=true;turnBusy=true;makeTurn(q.d).then(function(x){if(!x){pending=null;turnBusy=false;return}drag=Object.assign(x,{id:q.id,startX:q.x});pending=null;s.classList.add('is-dragging');var raw=drag.direction==='next'?(drag.startX-e.clientX):(e.clientX-drag.startX);setTurnProgress(drag,Math.max(0,Math.min(1,raw/Math.max(80,drag.width*.78))));turnBusy=false}).catch(function(){pending=null;turnBusy=false;clearTurn()});e.preventDefault()
 });
 s.addEventListener('pointerup',function(e){if(drag&&drag.id===e.pointerId){turnBusy=true;finishTurn(drag,drag.progress>=.36);e.preventDefault();return}if(pending&&pending.id===e.pointerId)pending=null});
 s.addEventListener('pointercancel',function(e){if(drag&&drag.id===e.pointerId){turnBusy=true;finishTurn(drag,false)}pending=null})
}
async function draw(){
 if(!state.doc)return;
 var o=ensureUi();installDrag();
 var s=o.querySelector('.vtb-fb-stage'),cs=s.querySelectorAll(':scope > canvas'),loading=o.querySelector('.vtb-fb-loading');
 var gap=Math.max(0,Number(state.active.appearance&&state.active.appearance.pageGap!=null?state.active.appearance.pageGap:4));
 var mode=effectiveMode(),doubleMode=mode==='double',zoomed=state.zoom>1.001;
 o.classList.toggle('is-mobile-layout',mobileLayout());
 o.querySelector('[data-a="mode"]').value=mobileLayout()?'single':state.mode;
 o.querySelector('[data-a="mode"]').disabled=mobileLayout();
 s.classList.toggle('double',doubleMode);s.classList.toggle('zero-gap',doubleMode&&gap===0);s.classList.toggle('zoomed',zoomed);
 var w=Math.max(280,s.clientWidth-20),h=Math.max(320,s.clientHeight-20),pw=doubleMode?(w-gap)/2:w;
 var pages=doubleMode?[state.page,(state.page+1<=state.doc.numPages?state.page+1:null)]:[state.page];
 loading.hidden=false;
 try{
   await renderPage(pages[0],cs[0],pw,h);
   if(doubleMode){
     if(pages[1]){
       await renderPage(pages[1],cs[1],pw,h);
       cs[1].classList.remove('blank-page');
     }else{
       cs[1].hidden=false;cs[1].classList.add('blank-page');
       cs[1].width=Math.max(1,cs[0].width);cs[1].height=Math.max(1,cs[0].height);
       cs[1].style.width=cs[0].style.width;cs[1].style.height=cs[0].style.height;
       var bctx=cs[1].getContext('2d',{alpha:false});bctx.fillStyle='#fff';bctx.fillRect(0,0,cs[1].width,cs[1].height)
     }
   }else{
     cs[1].hidden=true;cs[1].classList.remove('blank-page');cs[1].width=1;cs[1].height=1;cs[1].style.width='0px';cs[1].style.height='0px'
   }
   loading.hidden=true
 }catch(e){console.warn('[KSP Flipbook draw]',e)}
 o.querySelector('[data-a="page"]').value=state.page;o.querySelector('[data-a="count"]').textContent='/ '+state.doc.numPages;o.querySelector('[data-a="zoom"]').textContent=Math.round(state.zoom*100)+'%'
}
function go(n,redraw){if(!state.doc)return;var max=state.doc.numPages;n=Math.max(1,Math.min(max,n));if(effectiveMode()==='double'&&n>1&&n%2===0)n--;state.page=n;if(redraw!==false)draw()}
function close(){clearTurn();drag=null;turnBusy=false;var o=document.getElementById('vtb-flipbook-runtime');if(o)o.classList.remove('is-open');try{state.doc&&state.doc.destroy&&state.doc.destroy()}catch(e){}state.doc=null;state.active=null}
function setContext(ctx){ctx=ctx||{};if('sceneId'in ctx)state.sceneId=ctx.sceneId||'';if('sceneGroupId'in ctx)state.sceneGroupId=ctx.sceneGroupId||'';if('language'in ctx)state.language=ctx.language||state.config&&state.config.defaultLanguage||'vi';return available()}
fetch('vtb-flipbook/flipbooks.json?v=1.0.0').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(c){
 state.config=c;state.language=c.defaultLanguage||'vi';
 window.dispatchEvent(new CustomEvent('ksp:flipbook-ready',{detail:{count:c.flipbooks.length}}));
 if(state.pendingOpen!==null){var pending=state.pendingOpen;state.pendingOpen=null;if(pending)open(pending)}
}).catch(function(e){console.error('[KSP Flipbook config]',e)});
window.KSPFlipbook={open:open,close:close,toggle:function(id){var o=document.getElementById('vtb-flipbook-runtime');return o&&o.classList.contains('is-open')?(close(),false):open(id)},setContext:setContext,listAvailable:available,isReady:function(){return !!state.config},get active(){return state.active},get context(){return {sceneId:state.sceneId,sceneGroupId:state.sceneGroupId,language:state.language}}};
window.vtbOpenFlipbook=function(id){return window.KSPFlipbook?.open?.(String(id||''))!==false};
window.vtbCloseFlipbook=function(){return window.KSPFlipbook?.close?.()!==false};
window.vtbToggleFlipbook=function(id){return window.KSPFlipbook?.toggle?.(String(id||''))!==false};
window.vtbRunFlipbookAction=function(code){
 code=String(code||'').trim();if(!code)return false;
 var compact=code.split(' ').join('');
 var p1=compact.indexOf('('),p2=compact.lastIndexOf(')');
 if(compact.indexOf('KSPFlipbook.')!==0||p1<0||p2<p1)return false;
 var method=compact.slice(12,p1).toLowerCase(),arg=compact.slice(p1+1,p2);
 if((arg.charAt(0)==='"'&&arg.charAt(arg.length-1)==='"')||(arg.charAt(0)==="'"&&arg.charAt(arg.length-1)==="'"))arg=arg.slice(1,-1);
 if(method==='open')return window.vtbOpenFlipbook(arg);
 if(method==='toggle')return window.vtbToggleFlipbook(arg);
 if(method==='close')return window.vtbCloseFlipbook();
 return false
};
})();