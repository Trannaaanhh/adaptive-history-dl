(function(){'use strict';
const S={cfg:null,enabled:false,current:'',scene:'',master:null,sceneAudio:null,voice:null,launch:null,pendingAutoStart:false,runtimeReady:false,unlockArmed:false,language:'',mutedAll:false,muteSnapshot:[],musicMuted:false,sceneVoiceMuted:false,tourGuideVoiceSuppressed:false,autoNextTimer:0,autoRotateManaged:false,tourGuideActive:false};
const clamp=v=>Math.max(0,Math.min(1,+v||0));
function scene(){return window.vtbRuntime?.getCurrentScene?.()||''}
function language(){return window.vtbLanguage?.getLanguage?.()||document.documentElement.lang||S.cfg?.defaultLanguage||'vi'}
function localizedFor(code){code=String(code||'').toLowerCase();return S.cfg?.languageAssets?.[code]||S.cfg?.languageAssets?.[code.split('-')[0]]||null}function localized(){return localizedFor(language())}function defaultLocalized(){return localizedFor(S.cfg?.defaultLanguage||'')}
function el(id){let a=document.getElementById(id);if(!a){a=document.createElement('audio');a.id=id;a.preload='auto';a.style.display='none';a.setAttribute('playsinline','');document.body.appendChild(a)}return a}
function master(){return S.master||(S.master=el('vtb-master-audio'))}
function globalConfig(){const g=S.cfg?.global||{};return {...g,url:localized()?.globalUrl||defaultLocalized()?.globalUrl||g.url||''}}
function hasMasterAudio(){const g=globalConfig();return !!(g?.enabled&&g.url)}
function sceneConfig(name){const base=S.cfg?.scenes?.[name]||{mode:'use-master',url:'',voiceUrl:'',voiceVolume:1,voiceDuck:true,autoNext:false,autoRotate:false,nextScene:'',nextDelay:.8,autoNextDuration:null};const currentLang=localized()||{},fallbackLang=defaultLocalized()||{},current=currentLang.scenes?.[name]||{},fallback=fallbackLang.scenes?.[name]||{},groupId=S.cfg?.sceneToGroup?.[name]||'',currentGroup=groupId?(currentLang.groups?.[groupId]||{}):{},fallbackGroup=groupId?(fallbackLang.groups?.[groupId]||{}):{};return {...base,url:base.url||'',voiceUrl:current.voiceUrl||currentGroup.voiceUrl||fallback.voiceUrl||fallbackGroup.voiceUrl||base.voiceUrl||'',voiceSource:current.voiceUrl?'scene-language':currentGroup.voiceUrl?'group-language':fallback.voiceUrl?'scene-default-language':fallbackGroup.voiceUrl?'group-default-language':base.voiceUrl?'scene-default':''}}
function hasSceneAudio(name){const c=sceneConfig(name);return !!(c&&(c.url||c.voiceUrl))}
function shouldAutostart(name){if(S.launch?.welcomeEnabled)return false;return hasMasterAudio()||hasSceneAudio(name)}
function armUnlock(){if(S.unlockArmed||S.launch?.welcomeEnabled)return;S.unlockArmed=true;const retry=()=>{S.unlockArmed=false;document.removeEventListener('pointerdown',retry,true);document.removeEventListener('keydown',retry,true);if(S.pendingAutoStart||S.enabled)enable()};document.addEventListener('pointerdown',retry,true);document.addEventListener('keydown',retry,true)}
function sameUrl(a,url){if(!a?.src||!url)return false;try{return a.src===new URL(url,location.href).href}catch(_){return false}}
function play(a,url,opt={}){if(!S.enabled||!url)return Promise.resolve(false);if(!sameUrl(a,url))a.src=url;a.loop=!!opt.loop;const masterFactor=opt.useMasterVolume===false?1:(S.cfg.masterVolume??1);a.volume=clamp(masterFactor*(opt.volume??1));if(S.mutedAll)a.muted=true;return a.play().then(()=>true).catch(e=>{console.warn('[VTB Audio] play deferred',url,e);armUnlock();return false})}
function useMaster(){const g=globalConfig();if(g?.enabled&&g.url){S.current=g.url;master().muted=S.mutedAll||S.musicMuted;return play(master(),g.url,g)}master().pause();return Promise.resolve(false)}
function restoreMasterVolume(){const g=globalConfig();if(g&&S.master)S.master.volume=clamp((S.cfg.masterVolume??1)*(g.volume??1))}
function clearAutoNext(){if(S.autoNextTimer){clearTimeout(S.autoNextTimer);S.autoNextTimer=0}}
function goScene(name){if(!name)return false;const k=window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.getElementById('krpanoPlayer')||window.krpano||null;if(!k||typeof k.call!=='function')return false;const quoted=JSON.stringify(String(name));try{k.call('loadscene('+quoted+',null,MERGE,BLEND(1));');return true}catch(e){console.warn('[VTB Audio] auto scene failed',name,e);return false}}
function tourGuideActive(){const st=window.KSPTourGuide&&window.KSPTourGuide.state&&window.KSPTourGuide.state.status;return !!S.tourGuideActive||st==='running'||st==='paused'}
function forceAutoRotateOff(){const k=window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.getElementById('krpanoPlayer')||window.krpano||null;if(!k||typeof k.call!=='function')return false;try{k.call('set(autorotate.enabled,false);');return true}catch(e){console.warn('[VTB Audio] Tour Guide autorotate suppress failed',e);return false}}
function setAutoRotateForScene(c){const k=window.krpanoSWFObject||document.getElementById('krpanoSWFObject')||document.getElementById('krpanoPlayer')||window.krpano||null;if(!k||typeof k.call!=='function')return;if(tourGuideActive()){forceAutoRotateOff();return}if(c?.autoRotate){try{k.call('set(autorotate.enabled,true);');S.autoRotateManaged=true}catch(e){console.warn('[VTB Audio] autorotate enable failed',e)}}else if(S.autoRotateManaged){try{k.call('set(autorotate.enabled,false);');S.autoRotateManaged=false}catch(e){console.warn('[VTB Audio] autorotate disable failed',e)}}}
function syncTourGuideAutorotate(active){S.tourGuideActive=!!active;if(S.tourGuideActive){forceAutoRotateOff();return}const name=scene(),c=sceneConfig(name)||{mode:'use-master'};setAutoRotateForScene(c)}
function syncTourGuideSceneVoice(active){S.tourGuideVoiceSuppressed=!!active;if(S.voice){S.voice.muted=S.mutedAll||S.sceneVoiceMuted||S.tourGuideVoiceSuppressed;if(S.tourGuideVoiceSuppressed){try{S.voice.pause();S.voice.currentTime=0}catch(_){}}}}
function scheduleAutoNext(name,c){clearAutoNext();const own=Number(c?.autoNextDuration),fallback=Number(S.cfg?.guided?.defaultAutoNextDuration),seconds=Number.isFinite(own)&&own>0?own:(Number.isFinite(fallback)&&fallback>0?fallback:60);if(!c?.autoNext||!c?.nextScene)return;S.autoNextTimer=setTimeout(()=>{S.autoNextTimer=0;if(scene()!==name)return;goScene(c.nextScene)},Math.round(seconds*1000))}
function stopLocalizedChannels(){for(const a of [S.sceneAudio,S.voice])if(a){a.pause();a.removeAttribute('src');a.load()}}
function apply(name,{force=false}={}){if(!S.enabled||!name||(!force&&name===S.scene))return;S.scene=name;const c=sceneConfig(name)||{mode:'use-master'};setAutoRotateForScene(c);const sa=S.sceneAudio||(S.sceneAudio=el('vtb-scene-audio'));if(c.mode==='stop'){master().pause();sa.pause()}else if(c.mode==='replace'&&c.url){useMaster();master().volume=clamp(master().volume*(S.cfg.guided?.sceneDuckVolume??.5));sa.muted=S.mutedAll||S.musicMuted;play(sa,c.url,c).then(ok=>{if(!ok)restoreMasterVolume()});sa.onended=restoreMasterVolume}else if(c.mode==='use-master'){sa.pause();restoreMasterVolume();useMaster()}else if(c.mode==='continue'){if(force){restoreMasterVolume();useMaster()}}if(c.voiceUrl&&!S.tourGuideVoiceSuppressed){const v=S.voice||(S.voice=el('vtb-voice-audio')),before=master().volume;master().volume=clamp(before*(c.voiceDuckVolume??.5));v.muted=S.mutedAll||S.sceneVoiceMuted;play(v,c.voiceUrl,{volume:c.voiceVolume,loop:false,useMasterVolume:false});v.onended=()=>{master().volume=before}}else if((force||S.tourGuideVoiceSuppressed)&&S.voice){S.voice.pause();try{S.voice.currentTime=0}catch(_){}}}
function doEnable(){S.enabled=true;S.pendingAutoStart=false;const name=scene();if(hasMasterAudio())useMaster();S.scene='';if(name)apply(name,{force:true})}
function enable(){if(!S.cfg){S.pendingAutoStart=true;return}doEnable()}
function disable(){S.pendingAutoStart=false;S.enabled=false;[S.master,S.sceneAudio,S.voice].filter(Boolean).forEach(a=>a.pause())}
function muteAll(){
  if(S.mutedAll)return true;
  S.mutedAll=true;S.muteSnapshot=[];
  Array.from(document.querySelectorAll('audio,video')).forEach(el=>{S.muteSnapshot.push({el:el,muted:!!el.muted});el.muted=true});
  window.dispatchEvent(new CustomEvent('vtb-audio-mute-change',{detail:{muted:true}}));return true
}
function unmuteAll(){
  if(!S.mutedAll)return true;
  S.mutedAll=false;(S.muteSnapshot||[]).forEach(x=>{try{if(x.el&&x.el.isConnected)x.el.muted=!!x.muted}catch(_){}});S.muteSnapshot=[];if(S.master)S.master.muted=S.musicMuted;if(S.sceneAudio)S.sceneAudio.muted=S.musicMuted;if(S.voice)S.voice.muted=S.sceneVoiceMuted||S.tourGuideVoiceSuppressed;
  window.dispatchEvent(new CustomEvent('vtb-audio-mute-change',{detail:{muted:false}}));return true
}
function toggleMuteAll(){return S.mutedAll?unmuteAll():muteAll()}
function isMutedAll(){return !!S.mutedAll}
function setBackgroundMusicMuted(m){S.musicMuted=!!m;if(S.master)S.master.muted=S.mutedAll||S.musicMuted;if(S.sceneAudio)S.sceneAudio.muted=S.mutedAll||S.musicMuted;if(!S.musicMuted&&!S.enabled)enable();window.dispatchEvent(new CustomEvent('vtb-audio-channel-change',{detail:{channel:'backgroundMusic',muted:S.musicMuted}}));return true}
function toggleBackgroundMusic(){return setBackgroundMusicMuted(!S.musicMuted)}
function isBackgroundMusicMuted(){return !!S.musicMuted}
function setSceneVoiceMuted(m){S.sceneVoiceMuted=!!m;if(S.voice)S.voice.muted=S.mutedAll||S.sceneVoiceMuted||S.tourGuideVoiceSuppressed;if(!S.sceneVoiceMuted&&!S.enabled)enable();window.dispatchEvent(new CustomEvent('vtb-audio-channel-change',{detail:{channel:'sceneVoice',muted:S.sceneVoiceMuted}}));return true}
function toggleSceneVoice(){return setSceneVoiceMuted(!S.sceneVoiceMuted)}
function isSceneVoiceMuted(){return !!S.sceneVoiceMuted}
function applyWelcomeAudioChoice(sound){S.musicMuted=!sound;S.sceneVoiceMuted=!sound;if(S.master)S.master.muted=S.mutedAll||S.musicMuted;if(S.sceneAudio)S.sceneAudio.muted=S.mutedAll||S.musicMuted;if(S.voice)S.voice.muted=S.mutedAll||S.sceneVoiceMuted||S.tourGuideVoiceSuppressed;window.dispatchEvent(new CustomEvent('vtb-audio-channel-change',{detail:{channel:'backgroundMusic',muted:S.musicMuted,source:'welcome'}}));window.dispatchEvent(new CustomEvent('vtb-audio-channel-change',{detail:{channel:'sceneVoice',muted:S.sceneVoiceMuted,source:'welcome'}}));window.dispatchEvent(new CustomEvent('vtb-welcome-audio-choice',{detail:{soundEnabled:!!sound,audioEnabled:!!sound}}))}
function evaluateAutostart(name){if(!S.cfg||!S.runtimeReady)return;if(S.launch?.welcomeEnabled)return;if(shouldAutostart(name)){S.pendingAutoStart=true;enable()}else disable()}
function onLaunch(detail){S.launch=detail||{};if(S.launch.welcomeEnabled){applyWelcomeAudioChoice(!!S.launch.audioEnabled);S.launch.audioEnabled?enable():disable();return}evaluateAutostart(scene())}
function onTourReady(detail){S.runtimeReady=true;const name=detail?.scene||scene(),c=sceneConfig(name);setAutoRotateForScene(c);scheduleAutoNext(name,c);if(S.launch?.welcomeEnabled){if(S.launch.audioEnabled)enable();return}evaluateAutostart(name)}
function onSceneReady(detail){const name=detail?.scene||scene(),c=sceneConfig(name);setAutoRotateForScene(c);scheduleAutoNext(name,c);if(S.pendingAutoStart&&!S.enabled)evaluateAutostart(name);else{S.scene='';apply(name)}}
function onLanguageChange(){const next=language();if(next===S.language&&S.cfg)return;S.language=next;if(!S.enabled)return;const wasPaused=S.master?.paused!==false&&S.sceneAudio?.paused!==false&&S.voice?.paused!==false;stopLocalizedChannels();S.scene='';if(!wasPaused){useMaster();const name=scene();if(name)apply(name,{force:true})}}
window.addEventListener('vtb-tour-start',e=>onLaunch(e.detail));
window.addEventListener('vtb-welcome-start',e=>{if(!S.launch)onLaunch(e.detail)});
window.addEventListener('vtb-tour-ready',e=>onTourReady(e.detail));
window.addEventListener('vtb-first-scene-ready',e=>onTourReady(e.detail));
window.addEventListener('vtb-scene-ready',e=>onSceneReady(e.detail));
window.addEventListener('vtb-language-change',onLanguageChange);
window.addEventListener('vtb-language-ready',onLanguageChange);
window.addEventListener('ksp-tour-guide-state',e=>{const st=e?.detail?.status||'',active=st==='running'||st==='paused';syncTourGuideAutorotate(active);syncTourGuideSceneVoice(active)});
fetch('vtb-audio/audio-config.json?vtb='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(c=>{S.cfg=c;S.language=language();S.launch=window.vtbLaunchState||S.launch;if(window.vtbRuntime?.isReady?.())onTourReady({scene:scene()});if(S.launch)onLaunch(S.launch)}).catch(e=>console.error('[VTB Audio]',e));
window.vtbAudio={enable,disable,muteAll,unmuteAll,toggleMuteAll,isMutedAll,toggleBackgroundMusic,isBackgroundMusicMuted,setBackgroundMusicMuted,toggleSceneVoice,isSceneVoiceMuted,setSceneVoiceMuted,hasMasterAudio,hasSceneAudio,shouldAutostart,applyScene:n=>{S.scene='';apply(n,{force:true})},refreshLanguage:onLanguageChange,state:S};
})();