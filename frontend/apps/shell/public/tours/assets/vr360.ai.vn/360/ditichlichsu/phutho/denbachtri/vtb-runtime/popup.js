(function(){
  function esc(v){return String(v||'').replace(/[&<>"]/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]})}
  window.vtbCloseIframe=function(){var el=document.getElementById('vtb-iframe-popup');if(el)el.remove();document.removeEventListener('keydown',window.__vtbEscHandler||function(){})};
  function vtbFullscreenHost(){return document.fullscreenElement||document.webkitFullscreenElement||document.msFullscreenElement||null}
  function vtbMountOverlay(node){var host=vtbFullscreenHost()||document.body;if(node&&host&&node.parentNode!==host)host.appendChild(node);return node}
  window.vtbCloseAssetImage=function(){var el=document.getElementById('vtb-asset-image-popup');if(el)el.remove()};
  window.vtbOpenAssetImage=function(src,title){
    if(!src)return false;window.vtbCloseAssetImage();
    var overlay=document.createElement('div');overlay.id='vtb-asset-image-popup';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.innerHTML='<div class="vtb-asset-image-card"><button type="button" class="vtb-asset-image-close" aria-label="Close">×</button><img alt="'+esc(title||'')+'"></div>';
    overlay.querySelector('img').src=String(src);overlay.querySelector('button').onclick=window.vtbCloseAssetImage;overlay.addEventListener('click',function(e){if(e.target===overlay)window.vtbCloseAssetImage()});vtbMountOverlay(overlay);return true;
  };
  var vtbAssetAudio=null;
  window.vtbStopAssetAudio=function(){if(vtbAssetAudio){try{vtbAssetAudio.pause();vtbAssetAudio.currentTime=0}catch(_){}vtbAssetAudio=null}return true};
  window.vtbPlayAssetAudio=function(src){if(!src)return false;window.vtbStopAssetAudio();try{vtbAssetAudio=new Audio(String(src));vtbAssetAudio.preload='auto';var p=vtbAssetAudio.play();if(p&&p.catch)p.catch(function(e){console.warn('[KSP Asset Audio]',e)});return true}catch(e){console.warn('[KSP Asset Audio]',e);return false}};
  window.vtbOpenIframe=function(url,title,width,height){
    window.vtbCloseIframe();
    var overlay=document.createElement('div');overlay.id='vtb-iframe-popup';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.innerHTML='<div class="vtb-popup-card" style="width:'+esc(width||'90vw')+';height:'+esc(height||'85vh')+'"><div class="vtb-popup-head"><strong>'+esc(title||'')+'</strong><button type="button" aria-label="Đóng">×</button></div><iframe src="'+esc(url)+'" allow="fullscreen; autoplay; clipboard-write" allowfullscreen></iframe></div>';
    overlay.querySelector('button').onclick=window.vtbCloseIframe;overlay.addEventListener('click',function(e){if(e.target===overlay)window.vtbCloseIframe()});vtbMountOverlay(overlay);
    window.__vtbEscHandler=function(e){if(e.key==='Escape')window.vtbCloseIframe()};document.addEventListener('keydown',window.__vtbEscHandler);
  };
  window.addEventListener('vtb-iframe-open-request',function(e){var d=e&&e.detail||{};if(d.url)window.vtbOpenIframe(d.url,d.title,d.width,d.height)});
})();