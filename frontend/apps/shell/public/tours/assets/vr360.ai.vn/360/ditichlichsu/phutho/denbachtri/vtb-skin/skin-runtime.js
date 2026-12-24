(function(){'use strict';
const DATA={"version":1,"activeTemplateId":"skin_template_001","activeTemplate":{"id":"skin_template_001","name":"Skin Template mới","order":0,"enabled":true,"safeArea":{"top":16,"right":0,"bottom":16,"left":16},"globalStyle":{"group":{"background":"#101827","opacity":0.88,"radius":0,"borderWidth":0,"borderColor":"#34435d","shadowBlur":16,"shadowOpacity":0.25},"button":{"width":40,"height":40,"background":"#FF6400","opacity":1,"radius":0,"borderWidth":1,"borderColor":"#FFFF00"},"icon":{"source":"builtin","builtin":"circle","assetId":"","url":"","size":30,"color":"#ffffff","opacity":1}},"groups":[{"id":"control_group_002","name":"ICON","order":0,"enabled":true,"anchor":"middle-right","offsetX":0,"offsetY":0,"direction":"vertical","gap":0,"padding":0,"style":{},"responsive":{"desktop":{},"mobile":{}},"collapse":{"enabled":true,"defaultState":"expanded","direction":"down","animation":"slide","duration":250,"handle":{"button":{"width":30,"height":30,"background":"#ff0000","opacity":1,"radius":8,"borderWidth":1,"borderColor":"#ffff00"},"icon":{"source":"builtin","builtin":"previous","assetId":"","url":"","size":16,"color":"#ffffff","opacity":1,"runtimeUrl":""}}},"buttons":[{"id":"skin_button_004","name":"CHIA SẺ","label":"CHIA SẺ","tooltip":"CHIA SẺ","order":0,"enabled":true,"style":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.share.normal","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/share-normal.svg"}},"states":{"hover":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.share.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/share-active.svg"}},"active":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.share.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/share-active.svg"}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"open_share_scene","custom":"","parameters":{},"unavailableBehavior":"hide"}},{"id":"skin_button_002","name":"BẬT/TẮT NHẠC NỀN","label":"BẬT/TẮT NHẠC NỀN","tooltip":"BẬT/TẮT NHẠC NỀN","order":1,"enabled":true,"style":{"button":{"width":40,"height":40,"background":"#ff6400","opacity":1,"radius":0,"borderWidth":1,"borderColor":"#ffff00"},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.background-audio.normal","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/background-audio-normal.svg"}},"states":{"hover":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.background-audio.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/background-audio-active.svg"}},"active":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.background-audio.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/background-audio-active.svg"}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"toggle_background_music","custom":"","parameters":{},"unavailableBehavior":"hide"}},{"id":"skin_button_003","name":"BẬT/TẮT THUYẾT MINH","label":"BẬT/TẮT THUYẾT MINH","tooltip":"BẬT/TẮT THUYẾT MINH","order":2,"enabled":true,"style":{"button":{"width":40,"height":40,"background":"#ff6400","opacity":1,"radius":0,"borderWidth":1,"borderColor":"#ffff00"},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.scene-voice.normal","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/scene-voice-normal.svg"}},"states":{"hover":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.scene-voice.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/scene-voice-active.svg"}},"active":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.scene-voice.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/scene-voice-active.svg"}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"toggle_scene_voice","custom":"","parameters":{},"unavailableBehavior":"hide"}},{"id":"skin_button_007","name":"XOAY TỰ ĐỘNG","label":"XOAY TỰ ĐỘNG","tooltip":"XOAY TỰ ĐỘNG","order":5,"enabled":true,"style":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.autorotate.normal","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/autorotate-normal.svg"}},"states":{"hover":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.autorotate.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/autorotate-active.svg"}},"active":{"button":{},"icon":{"source":"asset","builtin":"circle","assetId":"system.ui.autorotate.active","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":"assets/system-assets/icons/ui/autorotate-active.svg"}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"toggle_autorotate","custom":"","parameters":{},"unavailableBehavior":"hide"}},{"id":"skin_button_009","name":"Cảnh tiếp theo","label":"Cảnh tiếp theo","tooltip":"Cảnh tiếp theo","order":7,"enabled":true,"style":{"button":{},"icon":{"source":"builtin","builtin":"next","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":""}},"states":{"hover":{"button":{},"icon":{"runtimeUrl":""}},"active":{"button":{},"icon":{"runtimeUrl":""}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"next_scene","custom":"","parameters":{},"unavailableBehavior":"hide"}},{"id":"skin_button_010","name":"Cảnh trước","label":"Cảnh trước","tooltip":"Cảnh trước","order":8,"enabled":true,"style":{"button":{},"icon":{"source":"builtin","builtin":"previous","size":30,"color":"#ffffff","opacity":1,"runtimeUrl":""}},"states":{"hover":{"button":{},"icon":{"runtimeUrl":""}},"active":{"button":{},"icon":{"runtimeUrl":""}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":false,"assetId":"","offAssetId":"","position":"bottom-right","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12}},"action":{"id":"previous_scene","custom":"","parameters":{},"unavailableBehavior":"hide"}}]},{"id":"control_group_001","name":"MC","order":1,"enabled":true,"anchor":"bottom-left","offsetX":0,"offsetY":0,"direction":"horizontal","gap":0,"padding":0,"style":{},"responsive":{"desktop":{},"mobile":{}},"collapse":{"enabled":false,"defaultState":"expanded","direction":"down","animation":"slide","duration":250,"handle":{"button":{"width":30,"height":30,"background":"#ff0000","opacity":1,"radius":8,"borderWidth":1,"borderColor":"#ffff00"},"icon":{"source":"builtin","builtin":"previous","assetId":"","url":"","size":16,"color":"#ffffff","opacity":1,"runtimeUrl":""}}},"buttons":[{"id":"skin_button_001","name":"MC","label":"MC","tooltip":"","order":0,"enabled":true,"style":{"button":{},"icon":{"runtimeUrl":""}},"states":{"hover":{"button":{},"icon":{"runtimeUrl":""}},"active":{"button":{},"icon":{"runtimeUrl":""}},"disabled":{"button":{},"icon":{"runtimeUrl":""}}},"responsive":{"desktop":{},"mobile":{}},"virtualMc":{"enabled":true,"assetId":"asset_mc1_play","offAssetId":"asset_mc1_stop","position":"bottom-left","playMode":"voice","offBehavior":"keep","offOpacity":0.55,"chroma":{"enabled":false,"preset":"green","color":"#00ff00","threshold":0.3,"softness":0.18,"spill":0.25,"runtimePreparedPath":"","runtimePreparedHash":"","runtimeMode":"realtime"},"desktop":{"width":80,"bottom":0,"side":20},"mobile":{"width":50,"bottom":0,"side":12},"runtimeUrl":"https://res.cloudinary.com/gthncrvj/image/upload/adaptive-history/tours-360/snapshot-600474036ff266fe/assets/vr360.ai.vn/360/ditichlichsu/phutho/denbachtri/assets/library/image/mc1-play.webp","assetType":"image","assetName":"mc1-play.webp","runtimePrepared":false,"sourceFormat":"","runtimeFormat":"","offRuntimeUrl":"https://res.cloudinary.com/gthncrvj/image/upload/adaptive-history/tours-360/snapshot-600474036ff266fe/assets/vr360.ai.vn/360/ditichlichsu/phutho/denbachtri/assets/library/image/mc1-stop.png","offAssetType":"image","offAssetName":"mc1-stop.png"},"action":{"id":"toggle_scene_voice","custom":"","parameters":{},"unavailableBehavior":"hide"}}]}]},"smtp":{"enabled":false,"host":"","port":587,"encryption":"starttls","username":"","password":"","fromEmail":"","fromName":"KSP Contact","fallbackMail":false},"icons":{"circle":"●","vr":"VR","autorotate":"↻","fullscreen":"⛶","share":"↗","download":"↓","contact":"☎","floor-plan":"▦","minimap":"⌖","search":"⌕","language":"文","popup":"▣","menu":"☰","home":"⌂","previous":"‹","next":"›","sound":"♪","mute":"🔇"}},T=DATA.activeTemplate,ICONS=DATA.icons||{};
if(!T||!T.id)return;
let device=innerWidth<=640?'mobile':'desktop';const collapsed=new Map();
const merge=(a,b)=>Object.assign({},a||{},b||{}),num=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
function krp(){return window.krpano||window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.querySelector('[id^=krpano]')}
function call(code){try{var k=krp();if(k&&k.call){k.call(code);return true}}catch(_){}return false}
function available(id){
 if(id==='open_floor_plan')return !!(window.vtbFloorPlan&&window.vtbFloorPlan.open);
 if(id==='open_popup'||id==='open_language')return true;
 if(id==='toggle_all_audio')return !!(window.vtbAudio&&window.vtbAudio.toggleMuteAll);
 if(id==='toggle_background_music')return !!(window.vtbAudio&&window.vtbAudio.toggleBackgroundMusic);
 if(id==='toggle_scene_voice')return !!(window.vtbAudio&&window.vtbAudio.toggleSceneVoice);
 if(id==='toggle_ai_voice')return !!(window.KSPPAIMiniChat&&window.KSPPAIMiniChat.toggleAIVoice);
 if(id==='open_minimap'){try{var k=krp();return !!(k&&k.get&&k.get('action[open_smart_minimap]'))}catch(_){return true}}
 if(id==='open_search'){try{var k2=krp();return !!(k2&&k2.get&&k2.get('layer[hotspot_search_panel]'))}catch(_){return true}}
 return true
}
function actionActive(id){
 try{
  var k=krp();
  if(id==='toggle_fullscreen')return !!(document.fullscreenElement||document.webkitFullscreenElement||(k&&k.get&&k.get('fullscreen')));
  if(id==='toggle_autorotate')return !!(k&&k.get&&k.get('autorotate.enabled'));
  if(id==='toggle_all_audio')return !!(window.vtbAudio?.isMutedAll?.());
  if(id==='toggle_background_music')return !!(window.vtbAudio?.isBackgroundMusicMuted?.());
  if(id==='toggle_scene_voice')return !!(window.vtbAudio?.isSceneVoiceMuted?.());
  if(id==='toggle_ai_voice')return !!(window.KSPPAIMiniChat?.isAIVoiceMuted?.());
  if(id==='enter_vr')return !!(k&&k.get&&(k.get('webvr.isenabled')||k.get('webvr.ispresenting')||k.get('webvr.isvrmode')));
  if(id==='open_floor_plan')return !!window.vtbFloorPlan?.current?.()?.open;
  if(id==='open_minimap'){var mv=k&&k.get&&k.get('layer[smart_minimap_panel].visible');return mv===true||String(mv).toLowerCase()==='true'}
  if(id==='open_search'){var sv=k&&k.get&&k.get('layer[hotspot_search_panel].visible');return sv===true||String(sv).toLowerCase()==='true'}
  if(id==='open_language'){var sw=document.getElementById('vtb-language-switcher');return !!(sw&&sw.classList.contains('open'))}
 }catch(_){}
 return false
}

function shareLang(){try{return String(window.vtbLanguage?.getLanguage?.()||document.documentElement.lang||'en').toLowerCase()}catch(_){return'en'}}
function shareText(key){var vi=shareLang().indexOf('vi')===0,dict=vi?{titleUrl:'Chia sẻ Tour',titleScene:'Chia sẻ Cảnh này',copyQr:'Sao chép mã QR',downloadQr:'Tải mã QR',copyLink:'Sao chép link',social:'Trên mạng xã hội',copied:'Đã sao chép',copyFallback:'Đã sao chép link',close:'Đóng'}:{titleUrl:'Share Tour',titleScene:'Share This Scene',copyQr:'Copy QR code',downloadQr:'Download QR code',copyLink:'Copy link',social:'On social networks',copied:'Copied',copyFallback:'Link copied',close:'Close'},fallback=dict[key]||key;try{return window.vtbLanguage?.translate?.('share.ui.'+key,fallback)||fallback}catch(_){return fallback}}
function currentSceneId(){try{var k=krp();return String(k&&k.get&&k.get('xml.scene')||'')}catch(_){return''}}
function currentShareUrl(target){if(target!=='current-scene')return location.href;try{var u=new URL(location.href),sid=currentSceneId();if(sid)u.searchParams.set('scene',sid);var lg=window.vtbLanguage?.getLanguage?.();if(lg)u.searchParams.set('lang',lg);return u.href}catch(_){return location.href}}
function copyText(text){try{if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).then(()=>true).catch(()=>false)}catch(_){}try{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();var ok=document.execCommand('copy');ta.remove();return Promise.resolve(ok)}catch(_){return Promise.resolve(false)}}
function qrReady(){if(window.KSPQRCode)return Promise.resolve(true);return new Promise(function(resolve){var old=document.querySelector('script[data-vtb-share-qr]');if(old){old.addEventListener('load',()=>resolve(!!window.KSPQRCode),{once:true});setTimeout(()=>resolve(!!window.KSPQRCode),1200);return}var sc=document.createElement('script');sc.src='vtb-skin/skin-qrcode.js?v=1.0.0';sc.dataset.vtbShareQr='1';sc.onload=()=>resolve(!!window.KSPQRCode);sc.onerror=()=>resolve(false);document.head.appendChild(sc)})}
function socialUrl(kind,url,title){var u=encodeURIComponent(url),t=encodeURIComponent(title||document.title||'');if(kind==='facebook')return'https://www.facebook.com/sharer/sharer.php?u='+u;if(kind==='whatsapp')return'https://wa.me/?text='+encodeURIComponent((title||document.title||'')+' '+url);if(kind==='telegram')return'https://t.me/share/url?url='+u+'&text='+t;if(kind==='linkedin')return'https://www.linkedin.com/sharing/share-offsite/?url='+u;if(kind==='x')return'https://twitter.com/intent/tweet?url='+u+'&text='+t;return url}
function closeShare(){document.getElementById('vtb-share-overlay')?.remove()}
function openShare(params){params=params||{};var target=String(params.share_target||'current-url'),url=currentShareUrl(target),title=target==='current-scene'?shareText('titleScene'):shareText('titleUrl');closeShare();var ov=document.createElement('div');ov.id='vtb-share-overlay';ov.className='vtb-share-overlay';ov.innerHTML='<section class="vtb-share-card" role="dialog" aria-modal="true"><div class="vtb-share-head"><span class="vtb-share-icon">↗</span><strong></strong><button class="vtb-share-close" type="button">×</button></div><div class="vtb-share-qr"><canvas aria-label="QR Code"></canvas></div><div class="vtb-share-actions"><button type="button" data-share-copyqr></button><button type="button" data-share-downloadqr></button></div><button class="vtb-share-copy" type="button" data-share-copylink></button><div class="vtb-share-social"><div class="vtb-share-social-title"></div><div class="vtb-share-social-row"><button data-social="facebook">f</button><button data-social="whatsapp">W</button><button data-social="telegram">T</button><button data-social="linkedin">in</button><button data-social="x">X</button></div></div><div class="vtb-share-toast" aria-live="polite"></div></section>';var card=ov.querySelector('.vtb-share-card'),canvas=ov.querySelector('canvas'),toast=ov.querySelector('.vtb-share-toast');var close=ov.querySelector('.vtb-share-close');function applyShareLanguage(){title=target==='current-scene'?shareText('titleScene'):shareText('titleUrl');ov.querySelector('strong').textContent=title;close.title=shareText('close');close.setAttribute('aria-label',shareText('close'));ov.querySelector('[data-share-copyqr]').textContent='▣  '+shareText('copyQr');ov.querySelector('[data-share-downloadqr]').textContent='⇩  '+shareText('downloadQr');ov.querySelector('[data-share-copylink]').textContent='🔗  '+shareText('copyLink');ov.querySelector('.vtb-share-social-title').textContent=shareText('social')}applyShareLanguage();ov._shareLanguageRefresh=applyShareLanguage;function note(x){toast.textContent=x;setTimeout(function(){if(toast.textContent===x)toast.textContent=''},1800)}close.onclick=closeShare;ov.onclick=function(e){if(e.target===ov)closeShare()};card.onclick=function(e){e.stopPropagation()};document.addEventListener('keydown',function esc(e){if(e.key==='Escape'){document.removeEventListener('keydown',esc);closeShare()}},{once:false});ov.querySelector('[data-share-copylink]').onclick=function(){copyText(url).then(ok=>{if(ok)note(shareText('copied'))})};ov.querySelector('[data-share-downloadqr]').onclick=function(){try{var a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='ksp-share-qr.png';a.click()}catch(_){}};ov.querySelector('[data-share-copyqr]').onclick=function(){try{canvas.toBlob(function(blob){if(blob&&navigator.clipboard?.write&&window.ClipboardItem){navigator.clipboard.write([new ClipboardItem({'image/png':blob})]).then(()=>note(shareText('copied'))).catch(()=>copyText(url).then(()=>note(shareText('copyFallback'))))}else copyText(url).then(()=>note(shareText('copyFallback')))})}catch(_){copyText(url).then(()=>note(shareText('copyFallback')))}};ov.querySelectorAll('[data-social]').forEach(function(b){b.onclick=function(){try{window.open(socialUrl(b.dataset.social,url,title),'_blank','noopener,noreferrer')}catch(_){}}});(document.fullscreenElement||document.body).appendChild(ov);qrReady().then(function(ok){if(ok)try{window.KSPQRCode.draw(canvas,url,220)}catch(e){console.warn('[KSP Share QR]',e)}});return true}
function applySharedSceneDeepLink(){try{var u=new URL(location.href),sid=u.searchParams.get('scene');if(!sid)return;var tries=0,t=setInterval(function(){tries++;var k=krp();if(!k||!k.get||!k.call){if(tries>60)clearInterval(t);return}var exists=false,count=Number(k.get('scene.count')||0);for(var i=0;i<count;i++){if(String(k.get('scene['+i+'].name')||'')===sid){exists=true;break}}if(!exists){if(tries>60)clearInterval(t);return}clearInterval(t);var cur=String(k.get('xml.scene')||'');if(cur!==sid)try{k.call('loadscene('+JSON.stringify(sid)+',null,MERGE,BLEND(0.5));')}catch(_){}},100)}catch(_){}}
window.addEventListener('vtb-language-change',function(){try{document.getElementById('vtb-share-overlay')?._shareLanguageRefresh?.()}catch(_){}});
window.vtbSkinShare={open:openShare,close:closeShare,currentUrl:currentShareUrl};

function contactLang(){try{return String(window.vtbLanguage?.getLanguage?.()||document.documentElement.lang||'en').toLowerCase()}catch(_){return'en'}}
function contactText(key){var vi=contactLang().indexOf('vi')===0,dict=vi?{title:'Liên hệ',name:'Họ và tên',phone:'Số điện thoại',email:'Email',message:'Nội dung liên hệ',submit:'Gửi liên hệ',close:'Đóng',required:'Vui lòng nhập họ tên và số điện thoại hoặc email.',ready:'Thông tin đã sẵn sàng để gửi.',sending:'Đang gửi...',success:'Gửi liên hệ thành công.',error:'Không thể gửi. Vui lòng thử lại.',recipientMissing:'Chưa cấu hình email nhận liên hệ.',invalidEmail:'Email không hợp lệ.'}:{title:'Contact',name:'Name',phone:'Phone',email:'Email',message:'Message',submit:'Submit',close:'Close',required:'Please enter your name and a phone number or email.',ready:'Contact information is ready to submit.',sending:'Sending...',success:'Message sent successfully.',error:'Unable to send. Please try again.',recipientMissing:'Recipient email is not configured.',invalidEmail:'Invalid email address.'},fallback=dict[key]||key;try{return window.vtbLanguage?.translate?.('contact.ui.'+key,fallback)||fallback}catch(_){return fallback}}
function closeContact(){document.getElementById('vtb-contact-overlay')?.remove()}
function openContact(params){params=params||{};closeContact();var recipient=String(params.recipient_email||'').trim(),ov=document.createElement('div');ov.id='vtb-contact-overlay';ov.className='vtb-contact-overlay';ov.innerHTML='<section class="vtb-contact-card" role="dialog" aria-modal="true"><div class="vtb-contact-head"><span class="vtb-contact-icon">✉</span><strong></strong><button class="vtb-contact-close" type="button">×</button></div><form class="vtb-contact-form"><div class="vtb-contact-field"><input id="vtb-contact-name" name="contact_name" type="text" autocomplete="name"></div><div class="vtb-contact-field"><input id="vtb-contact-phone" name="contact_phone" type="tel" autocomplete="tel"></div><div class="vtb-contact-field"><input id="vtb-contact-email" name="contact_email" type="email" autocomplete="email"></div><div class="vtb-contact-field"><textarea id="vtb-contact-message" name="contact_message"></textarea></div><input name="company_website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-10000px;width:1px;height:1px;opacity:0"></form><button class="vtb-contact-submit" type="button"></button><div class="vtb-contact-toast" aria-live="polite"></div></section>';var close=ov.querySelector('.vtb-contact-close'),submit=ov.querySelector('.vtb-contact-submit'),toast=ov.querySelector('.vtb-contact-toast'),form=ov.querySelector('.vtb-contact-form'),busy=false,lastSubmit=0;function note(x,keep){toast.textContent=x;if(!keep)setTimeout(function(){if(toast.textContent===x)toast.textContent=''},2600)}function applyLanguage(){ov.querySelector('strong').textContent=contactText('title');close.title=contactText('close');close.setAttribute('aria-label',contactText('close'));var keys=['name','phone','email','message'];keys.forEach(function(k){var el=ov.querySelector('[name="contact_'+k+'"]');el.placeholder=contactText(k);el.setAttribute('aria-label',contactText(k))});if(!busy)submit.textContent=contactText('submit')}applyLanguage();ov._contactLanguageRefresh=applyLanguage;close.onclick=closeContact;ov.onclick=function(e){if(e.target===ov)closeContact()};ov.querySelector('.vtb-contact-card').onclick=function(e){e.stopPropagation()};submit.onclick=async function(){if(busy||Date.now()-lastSubmit<2500)return;var fd=new FormData(form),data={contact_name:String(fd.get('contact_name')||'').trim(),contact_phone:String(fd.get('contact_phone')||'').trim(),contact_email:String(fd.get('contact_email')||'').trim(),contact_message:String(fd.get('contact_message')||'').trim(),company_website:String(fd.get('company_website')||'').trim(),recipient_email:recipient,project_title:document.title||'',current_url:location.href,scene:(function(){try{return String(krp()?.get?.('xml.scene')||'')}catch(_){return''}})(),lang:contactLang()};if(!recipient){note(contactText('recipientMissing'));return}if(!data.contact_name||(!data.contact_phone&&!data.contact_email)){note(contactText('required'));return}if(data.contact_email&&!/^[^s@]+@[^s@]+.[^s@]+$/.test(data.contact_email)){note(contactText('invalidEmail'));return}busy=true;lastSubmit=Date.now();submit.disabled=true;submit.textContent=contactText('sending');note(contactText('sending'),true);try{var res=await fetch('vtb-skin/contact-submit.php',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},credentials:'same-origin',body:JSON.stringify(data)}),out=await res.json().catch(function(){return{}});if(!res.ok||out.ok!==true)throw new Error(out.error||'submit_failed');window.dispatchEvent(new CustomEvent('vtb-contact-submit',{detail:{...data,recipient_email:undefined},cancelable:false}));note(contactText('success'),true);form.reset();setTimeout(closeContact,1100)}catch(err){console.warn('[KSP Contact]',err);note(contactText('error'),true)}finally{busy=false;submit.disabled=false;submit.textContent=contactText('submit')}};(document.fullscreenElement||document.body).appendChild(ov);return true}
window.addEventListener('vtb-language-change',function(){try{document.getElementById('vtb-contact-overlay')?._contactLanguageRefresh?.()}catch(_){}});
window.vtbSkinContact={open:openContact,close:closeContact};
window.addEventListener('vtb-contact-open-request',function(e){try{openContact(e?.detail?.parameters||{})}catch(_){}});

function execCustom(code){
 code=String(code||'').trim();if(!code)return false;
 var compact=code.split(' ').join('');
 if(compact.indexOf('KSPFlipbook.')===0){
   var openPos=compact.indexOf('('),closePos=compact.lastIndexOf(')');
   if(openPos>12&&closePos>openPos){
     var method=compact.slice(12,openPos).toLowerCase();
     if(method==='open'||method==='close'||method==='toggle'){
       var arg=compact.slice(openPos+1,closePos);
       if((arg.charAt(0)==='"'&&arg.charAt(arg.length-1)==='"')||(arg.charAt(0)==="'"&&arg.charAt(arg.length-1)==="'"))arg=arg.slice(1,-1);
       var flipbookId=arg;
       function run(){
         var api=window.KSPFlipbook;if(!api)return false;
         if(method==='close')return api.close?.()!==false;
         if(method==='toggle')return api.toggle?.(flipbookId)!==false;
         return api.open?.(flipbookId)!==false
       }
       if(run())return true;
       var once=function(){window.removeEventListener('ksp:flipbook-ready',once);try{run()}catch(_){}};
       window.addEventListener('ksp:flipbook-ready',once,{once:true});
       return true
     }
   }
 }
 if(code.toLowerCase().indexOf('javascript:')===0){
   try{Function(code.slice(code.indexOf(':')+1))();return true}catch(_){return false}
 }
 return call(code)
}
function exec(b){var a=b.action||{},id=a.custom||a.id,p=a.parameters||{};if(a.custom)return execCustom(a.custom);
 switch(id){
  case'enter_vr':return call('webvr.enterVR();');
  case'toggle_autorotate':return call('switch(autorotate.enabled);');
  case'toggle_fullscreen':return call('switch(fullscreen);');
  case'toggle_all_audio':return window.vtbAudio?.toggleMuteAll?.()!==false;
  case'toggle_background_music':return window.vtbAudio?.toggleBackgroundMusic?.()!==false;
  case'toggle_scene_voice':return window.vtbAudio?.toggleSceneVoice?.()!==false;
  case'toggle_ai_voice':return window.KSPPAIMiniChat?.toggleAIVoice?.()!==false;
  case'open_floor_plan':
   if(window.vtbFloorPlan?.open){
    try{window.vtbFloorPlan.refresh?.()}catch(_){}
    var cur=window.vtbFloorPlan.current?.();
    if(cur&&cur.ready===false){setTimeout(function(){try{window.vtbFloorPlan.refresh?.();window.vtbFloorPlan.open?.()}catch(_){}},120);return true}
    return window.vtbFloorPlan.open()!==false
   }return false;
  case'open_flipbook':{
   var flipbookId=String(p.flipbook_id||'').trim();if(!flipbookId)return false;
   if(typeof window.vtbOpenFlipbook==='function')return window.vtbOpenFlipbook(flipbookId)!==false;
   if(window.KSPFlipbook?.open)return window.KSPFlipbook.open(flipbookId)!==false;
   return false
  }
  case'open_gallery':{
   var galleryId=String(p.gallery_id||'').trim();if(!galleryId)return false;
   if(typeof window.vtbOpenGallery==='function')return window.vtbOpenGallery(galleryId)!==false;
   try{window.dispatchEvent(new CustomEvent('vtb-gallery-open-request',{detail:{galleryId:galleryId,source:'skin-runtime'}}));return true}catch(_){return false}
  }
  case'open_popup':{
   var popupId=String(p.popup_id||'').trim();if(!popupId)return false;
   try{if(typeof window.vtbOpenPopup==='function')return window.vtbOpenPopup(popupId)!==false}catch(_){}
   try{window.dispatchEvent(new CustomEvent('vtb-popup-open-request',{detail:{popupId:popupId,source:'skin'}}));return true}catch(_){return false}
  }
  case'open_external_link':{
   var url=String(p.url||'').trim();if(!url)return false;
   if(String(p.target||'new-tab')==='same-window'){window.location.href=url;return true}
   try{window.open(url,'_blank','noopener,noreferrer');return true}catch(_){return false}
  }
  case'open_iframe':{
   var iframeUrl=String(p.url||'').trim();if(!iframeUrl)return false;
   var iframeTitle=String(p.title||'');try{iframeTitle=window.vtbLanguage?.translate?.('skinbuilder.'+T.id+'.group.'+b.__groupId+'.button.'+b.id+'.iframeTitle',iframeTitle)||iframeTitle}catch(_){}
   if(typeof window.vtbOpenIframe==='function'){window.vtbOpenIframe(iframeUrl,iframeTitle,String(p.width||'90vw'),String(p.height||'85vh'));return true}
   try{window.dispatchEvent(new CustomEvent('vtb-iframe-open-request',{detail:{url:iframeUrl,title:iframeTitle,width:String(p.width||'90vw'),height:String(p.height||'85vh'),source:'skin'}}));return true}catch(_){return false}
  }
  case'download':{
   var downloadUrl=String(p.asset_url||'').trim();if(!downloadUrl)return false;
   try{var a=document.createElement('a');a.href=downloadUrl;a.download=String(p.download_name||p.asset_name||'').trim();a.rel='noopener';document.body.appendChild(a);a.click();a.remove();return true}catch(_){return false}
  }
  case'contact':
  case'open_contact':return openContact(p);
  case'open_share':return openShare(Object.assign({},p,{share_target:p.share_target||'current-url'}));
  case'open_share_scene':return openShare(Object.assign({},p,{share_target:'current-scene'}));
  case'previous_scene':return call('skin_nextscene(-1);');
  case'next_scene':return call('skin_nextscene(+1);');
  case'home_scene':return call('loadscene(scene[0],null,MERGE,BLEND(0.5));');
  case'open_minimap':return call('open_smart_minimap();');
  case'open_search':return call('set(layer[hotspot_search_panel].visible,true); set(layer[hotspot_search_panel].enabled,true);');
  case'open_language':{
   function openLanguage(){
    var api=window.vtbLanguage;if(!api||!api.isReady?.())return false;
    if(typeof api.openSwitcher==='function')return api.openSwitcher()!==false;
    var sw=api.renderSwitcher?.()||document.getElementById('vtb-language-switcher');if(!sw)return false;
    sw.style.display='flex';sw.style.visibility='visible';sw.style.opacity='1';
    var iconBtn=sw.querySelector('.vtb-lang-icon');if(iconBtn){if(!sw.classList.contains('open'))iconBtn.click();return true}
    var sel=sw.querySelector('select');if(sel){sel.focus();try{sel.showPicker?.()}catch(_){try{sel.click()}catch(__){}}return true}
    var langs=api.state?.cfg?.languages||[],cur=api.getLanguage?.()||api.state?.lang||'';
    if(langs.length<2)return false;var i=langs.findIndex(function(x){return String(x.code)===String(cur)}),next=langs[(i+1+langs.length)%langs.length];
    return next?api.setLanguage(String(next.code))!==false:false
   }
   if(openLanguage())return true;var tries=0,timer=setInterval(function(){tries++;if(openLanguage()||tries>=40)clearInterval(timer)},100);return true
  }
  default:return false;
 }}
function rgba(hex,alpha){hex=String(hex||'#000000').replace('#','');if(hex.length===3)hex=hex.split('').map(x=>x+x).join('');var n=parseInt(hex,16);if(!Number.isFinite(n))return 'rgba(0,0,0,'+alpha+')';return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+alpha+')'}
function icon(i){i=i||{};var el;if((i.source==='asset'||i.source==='url')&&i.runtimeUrl){el=document.createElement('img');el.src=i.runtimeUrl;el.alt='';el.style.width=num(i.size,18)+'px';el.style.height=num(i.size,18)+'px'}else{el=document.createElement('i');el.textContent=ICONS[i.builtin]||ICONS.circle||'●';el.style.fontSize=num(i.size,18)+'px';el.style.color=i.color||'#fff'}el.style.opacity=i.opacity??1;return el}
function box(el,s){s=s||{};el.style.width=num(s.width,40)+'px';el.style.height=num(s.height,40)+'px';el.style.background=rgba(s.background||'#162238',s.opacity??1);el.style.borderRadius=num(s.radius,8)+'px';el.style.border=num(s.borderWidth,1)+'px solid '+(s.borderColor||'#465a79')}
function groupBox(el,s){s=s||{};el.style.background=rgba(s.background||'#101827',s.opacity??.88);el.style.borderRadius=num(s.radius,12)+'px';el.style.border=num(s.borderWidth,1)+'px solid '+(s.borderColor||'#34435d');el.style.boxShadow='0 0 '+num(s.shadowBlur,0)+'px rgba(0,0,0,'+(s.shadowOpacity??0)+')'}
function anchor(el,g){var s=T.safeArea||{},x=num(g.offsetX,0),y=num(g.offsetY,0),a=g.anchor||'bottom-center';el.style.left=el.style.right=el.style.top=el.style.bottom='';el.style.transform='';
 if(a.includes('left'))el.style.left=(num(s.left,16)+x)+'px';else if(a.includes('right'))el.style.right=(num(s.right,16)-x)+'px';else{el.style.left='50%';el.style.transform='translateX(-50%) translateX('+x+'px)'}
 if(a.startsWith('top'))el.style.top=(num(s.top,16)+y)+'px';else if(a.startsWith('bottom'))el.style.bottom=(num(s.bottom,16)-y)+'px';else{el.style.top='50%';el.style.transform+=(el.style.transform?' ':'')+'translateY(-50%) translateY('+y+'px)'}
}
function trButton(b,field){var key='skinbuilder.'+T.id+'.group.'+b.__groupId+'.button.'+b.id+'.'+field,fb=b[field]||b.name||'';return window.vtbLanguage?.translate?window.vtbLanguage.translate(key,fb):fb}
function resolvedButton(b,g,state){
 var baseB=merge(T.globalStyle?.button,b.style?.button),baseI=merge(T.globalStyle?.icon,b.style?.icon),r=b.responsive?.[device]||{};
 if(r.width!=null)baseB.width=r.width;if(r.height!=null)baseB.height=r.height;if(r.iconSize!=null)baseI.size=r.iconSize;
 if(state&&state!=='normal'){baseB=merge(baseB,b.states?.[state]?.button);baseI=merge(baseI,b.states?.[state]?.icon)}
 return{button:baseB,icon:baseI}
}
function visualState(btn,b){
 if(btn.disabled)return'disabled';
 if(btn.dataset.hover==='1')return'hover';
 if(btn.dataset.runtimeActive==='1')return'active';
 return'normal'
}
function applyButtonVisual(btn,b,g){
 var state=visualState(btn,b),q=resolvedButton(b,g,state);box(btn,q.button);btn.innerHTML='';btn.appendChild(icon(q.icon));
 btn.classList.toggle('is-active',state==='active');btn.dataset.visualState=state
}
function bindPress(el){el.addEventListener('pointerdown',function(){el.classList.add('is-pressed')});['pointerup','pointercancel','pointerleave'].forEach(function(ev){el.addEventListener(ev,function(){el.classList.remove('is-pressed')})})}
function isVideoMc(vm){var n=String(vm?.assetName||vm?.runtimeUrl||'').toLowerCase();return vm?.assetType==='video'||/.(mp4|webm|mov|m4v)(?:[?#].*)?$/.test(n)}
var guideOffAll=false;
function applyMcState(btn,b){var vm=b.virtualMc||{},guideOff=guideOffAll||btn.dataset.tgForceOff==='1',muted=guideOff||actionActive(b.action?.id);btn.classList.toggle('is-off',muted);btn.classList.toggle('has-off-asset',!!vm.offRuntimeUrl);btn.classList.toggle('is-hidden-off',muted&&vm.offBehavior==='hide');btn.style.setProperty('--vmc-off-opacity',String(vm.offOpacity??.55));var media=btn.querySelector('video.vtb-vmc-on-media');if(media){if(!muted&&(vm.playMode==='loop'||!actionActive(b.action?.id))){var p=media.play?.();if(p&&p.catch)p.catch(function(){})}else{try{media.pause()}catch(_){}}}}
function hexRgb(v){var s=String(v||'#00ff00').replace('#','');if(s.length===3)s=s.split('').map(function(x){return x+x}).join('');var n=parseInt(s,16);return isFinite(n)?[(n>>16)&255,(n>>8)&255,n&255]:[0,255,0]}
function bindChroma(video,canvas,cfg){
 var ctx=canvas.getContext('2d',{willReadFrequently:true}),stopped=false,raf=0;
 function frame(){
  if(stopped)return;
  var w=video.videoWidth||0,h=video.videoHeight||0;
  if(w&&h&&video.readyState>=2){
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   try{
    ctx.drawImage(video,0,0,w,h);
    var im=ctx.getImageData(0,0,w,h),d=im.data,key=hexRgb(cfg.color||(cfg.preset==='blue'?'#0000ff':'#00ff00'));
    var tv=Number(cfg.threshold),sv=Number(cfg.softness),pv=Number(cfg.spill);
    var th=Math.max(0,Math.min(1,Number.isFinite(tv)?tv:.30))*441.6729559;
    var soft=Math.max(.4417,Math.min(1,Number.isFinite(sv)?sv:.18)*441.6729559),spill=Math.max(0,Math.min(1,Number.isFinite(pv)?pv:.25));
    for(var i=0;i<d.length;i+=4){
      var dr=d[i]-key[0],dg=d[i+1]-key[1],db=d[i+2]-key[2],dist=Math.sqrt(dr*dr+dg*dg+db*db);
      var a=dist<=th?0:dist>=th+soft?255:Math.round(255*(dist-th)/soft);
      d[i+3]=Math.min(d[i+3],a);
      if(spill>0&&key[1]>key[0]&&key[1]>key[2]&&a<255){var avg=(d[i]+d[i+2])/2;d[i+1]=Math.round(d[i+1]*(1-spill)+avg*spill)}
      if(spill>0&&key[2]>key[0]&&key[2]>key[1]&&a<255){var avg2=(d[i]+d[i+1])/2;d[i+2]=Math.round(d[i+2]*(1-spill)+avg2*spill)}
    }
    ctx.putImageData(im,0,0)
   }catch(e){}
  }
  raf=requestAnimationFrame(frame)
 }
 var go=function(){if(!raf)raf=requestAnimationFrame(frame)};
 video.addEventListener('loadeddata',go);video.addEventListener('play',go);go();
 return function(){stopped=true;if(raf)cancelAnimationFrame(raf);raf=0}
}
function createVirtualMc(b){var vm=b.virtualMc||{};if(!vm.enabled||!vm.runtimeUrl)return null;var actionId=b.action?.id||'',ok=available(actionId);if(!ok&&b.action?.unavailableBehavior==='hide')return null;var cfg=vm[device]||vm.desktop||{},btn=document.createElement('button');btn.type='button';btn.className='vtb-virtual-mc';btn.dataset.buttonId=b.id;btn.dataset.actionId=actionId;btn.__skinButton=b;btn.title=trButton(b,'tooltip')||trButton(b,'label');btn.setAttribute('aria-label',trButton(b,'label')||b.name||'Virtual MC');if(!ok&&b.action?.unavailableBehavior==='disable')btn.disabled=true;btn.style.width=num(cfg.width,device==='mobile'?120:180)+'px';btn.style.bottom=num(cfg.bottom,device==='mobile'?12:20)+'px';if(vm.position==='bottom-left')btn.style.left=num(cfg.side,device==='mobile'?12:20)+'px';else btn.style.right=num(cfg.side,device==='mobile'?12:20)+'px';var media;if(isVideoMc(vm)){
 media=document.createElement('video');media.src=vm.runtimeUrl;media.muted=true;media.loop=true;media.playsInline=true;media.preload='auto';media.setAttribute('playsinline','');media.setAttribute('muted','');
 if(vm.chroma&&vm.chroma.enabled&&!vm.runtimePrepared){media.classList.add('vtb-vmc-on-media','vtb-vmc-chroma-source');btn.appendChild(media);var cv=document.createElement('canvas');cv.className='vtb-vmc-on-media vtb-vmc-chroma-canvas';btn.appendChild(cv);btn.__stopChroma=bindChroma(media,cv,vm.chroma)}
 else{media.classList.add('vtb-vmc-on-media');btn.appendChild(media)}
}else{media=document.createElement('img');media.src=vm.runtimeUrl;media.alt='';media.classList.add('vtb-vmc-on-media');btn.appendChild(media)}if(vm.offRuntimeUrl){var off=document.createElement('img');off.className='vtb-vmc-off-media';off.src=vm.offRuntimeUrl;off.alt='';btn.appendChild(off)}bindPress(btn);btn.addEventListener('click',function(){exec(b);setTimeout(function(){applyMcState(btn,b);syncButtonStates()},30)});applyMcState(btn,b);return btn}

function render(){var old=document.getElementById('vtb-skin-runtime');if(old)old.remove();var root=document.createElement('div');root.id='vtb-skin-runtime';root.dataset.template=T.id;
 (T.groups||[]).slice().sort((a,b)=>num(a.order,0)-num(b.order,0)).forEach(function(base){
  var r=base.responsive?.[device]||{},g=Object.assign({},base,r);if(base.enabled===false||r.visible===false)return;
  var wrap=document.createElement('div');wrap.className='vtb-skin-group '+(g.direction==='vertical'?'vertical':'horizontal')+' anim-'+(base.collapse?.animation||'slide')+' dir-'+(base.collapse?.direction||'down');anchor(wrap,g);wrap.style.setProperty('--gap',num(g.gap,8)+'px');wrap.style.setProperty('--pad',num(g.padding,8)+'px');wrap.style.setProperty('--dur',num(base.collapse?.duration,250)+'ms');
  var body=document.createElement('div');body.className='vtb-skin-body';groupBox(body,merge(T.globalStyle?.group,base.style));
  (base.buttons||[]).slice().sort((a,b)=>num(a.order,0)-num(b.order,0)).forEach(function(b){var br=b.responsive?.[device]||{};if(b.enabled===false||br.visible===false||b.virtualMc?.enabled)return;b.__groupId=base.id;var ok=available(b.action?.id);if(!ok&&b.action?.unavailableBehavior==='hide')return;var btn=document.createElement('button');btn.type='button';btn.className='vtb-skin-btn';btn.dataset.buttonId=b.id;btn.dataset.actionId=b.action?.id||'';btn.__skinButton=b;btn.__skinGroup=base;btn.title=trButton(b,'tooltip')||trButton(b,'label');btn.setAttribute('aria-label',trButton(b,'label')||b.name||'Button');if(!ok&&b.action?.unavailableBehavior==='disable')btn.disabled=true;btn.dataset.runtimeActive=actionActive(b.action?.id)?'1':'0';applyButtonVisual(btn,b,base);btn.addEventListener('mouseenter',function(){btn.dataset.hover='1';applyButtonVisual(btn,b,base)});btn.addEventListener('mouseleave',function(){btn.dataset.hover='0';applyButtonVisual(btn,b,base)});bindPress(btn);btn.addEventListener('click',function(){exec(b);setTimeout(syncButtonStates,30)});body.appendChild(btn)});
  wrap.appendChild(body);
  if(base.collapse?.enabled){var h=document.createElement('button');h.type='button';h.className='vtb-skin-handle';box(h,base.collapse.handle?.button||{});h.appendChild(icon(base.collapse.handle?.icon||{}));bindPress(h);var c=collapsed.has(base.id)?collapsed.get(base.id):base.collapse.defaultState==='collapsed';wrap.classList.toggle('collapsed',c);h.setAttribute('aria-expanded',String(!c));h.onclick=function(){var next=!wrap.classList.contains('collapsed');wrap.classList.toggle('collapsed',next);collapsed.set(base.id,next);h.setAttribute('aria-expanded',String(!next))};wrap.appendChild(h)}
  root.appendChild(wrap)
 });
 (T.groups||[]).forEach(function(g){(g.buttons||[]).forEach(function(b){if(b.enabled===false||!b.virtualMc?.enabled)return;b.__groupId=g.id;var mc=createVirtualMc(b);if(mc)root.appendChild(mc)})});
 (document.fullscreenElement||document.body).appendChild(root)}
function syncButtonStates(){
 var root=document.getElementById('vtb-skin-runtime');if(!root)return;
 root.querySelectorAll('.vtb-skin-btn').forEach(function(btn){
  var b=btn.__skinButton,g=btn.__skinGroup;if(!b||!g)return;
  var ok=available(b.action?.id);
  if(!ok&&b.action?.unavailableBehavior==='disable')btn.disabled=true;
  else if(ok)btn.disabled=false;
  var active=actionActive(b.action?.id),v=active?'1':'0';
  if(btn.dataset.runtimeActive!==v){btn.dataset.runtimeActive=v;applyButtonVisual(btn,b,g)}
 });
 root.querySelectorAll('.vtb-virtual-mc').forEach(function(btn){var b=btn.__skinButton;if(b)applyMcState(btn,b)});
}
function rerenderDevice(){var d=innerWidth<=640?'mobile':'desktop';if(d!==device){device=d;render()}}
addEventListener('resize',rerenderDevice);addEventListener('orientationchange',rerenderDevice);addEventListener('fullscreenchange',render);addEventListener('vtb-language-ready',render);window.addEventListener('vtb-language-change',render);
['vtb-floorplan-ready','vtb-popup-ready','vtb-language-ready','vtb-tour-ready','vtb-scene-ready'].forEach(function(ev){window.addEventListener(ev,function(){setTimeout(render,0)})});
['vtb-floorplan-open','vtb-floorplan-close','vtb-minimap-open','vtb-minimap-close','vtb-search-open','vtb-search-close'].forEach(function(ev){window.addEventListener(ev,function(){setTimeout(syncButtonStates,0)})});
['fullscreenchange','webkitfullscreenchange','vrdisplaypresentchange'].forEach(function(ev){window.addEventListener(ev,function(){setTimeout(syncButtonStates,0)})});
setInterval(syncButtonStates,500);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){render();applySharedSceneDeepLink()},{once:true});else{render();applySharedSceneDeepLink()}
function virtualMcNodes(){var root=document.getElementById('vtb-skin-runtime');return root?Array.from(root.querySelectorAll('.vtb-virtual-mc')):[]}
function setVirtualMcVisible(visible,buttonId){var nodes=virtualMcNodes(),found=false;nodes.forEach(function(el){if(buttonId&&String(el.dataset.buttonId||'')!==String(buttonId))return;found=true;el.dataset.tgHidden=visible?'0':'1';el.style.setProperty('display',visible?'':'none','important')});return found}
function syncVirtualMc(){virtualMcNodes().forEach(function(el){if(el.dataset.tgHidden==='1')el.style.setProperty('display','none','important');else el.style.removeProperty('display')})}
function setVirtualMcGuideOff(forceOff,buttonId){if(!buttonId)guideOffAll=!!forceOff;var nodes=virtualMcNodes(),found=false;nodes.forEach(function(el){if(buttonId&&String(el.dataset.buttonId||'')!==String(buttonId))return;found=true;el.dataset.tgForceOff=forceOff?'1':'0';var b=el.__skinButton;if(b)applyMcState(el,b)});return found}
var baseRender=render;
window.vtbSkin={version:1,render:render,getTemplate:()=>T,execute:function(id,params){return exec({action:{id:id,parameters:params||{}}})},virtualMc:{show:function(buttonId){var ok=setVirtualMcVisible(true,buttonId);syncButtonStates();return ok},hide:function(buttonId){return setVirtualMcVisible(false,buttonId)},sync:function(){syncButtonStates();syncVirtualMc();return true},setGuideOff:function(forceOff,buttonId){return setVirtualMcGuideOff(!!forceOff,buttonId)},clearGuideOff:function(buttonId){return setVirtualMcGuideOff(false,buttonId)},list:function(){return virtualMcNodes().map(function(el){return {buttonId:String(el.dataset.buttonId||''),actionId:String(el.dataset.actionId||''),visible:el.dataset.tgHidden!=='1',guideOff:el.dataset.tgForceOff==='1'}})}}};
})();