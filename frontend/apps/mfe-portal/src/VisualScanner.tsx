import {useEffect,useRef,useState} from 'react';
import {apiFetch,authorizedFetch,type RemoteAppProps} from '@adaptive-history/shared-types';
import {WorkflowFrame,useData,Load} from '../../shell/src/components/WorkflowUI';
import './VisualScanner.css';
export type VisualAsset={id:string;title:string;description:string;source_url:string;usage_rights:string;status:string;metadata_verified:boolean;group_id?:string;indexed?:boolean;embedding_models?:string[];curriculum:{grade:number;textbook:string;label:string;topic_id?:string|null}[];image_url:string;similarity?:number;linked_documents?:{id:string;title:string;grade:number;textbook:string}[]};
type Analysis={assessment:'POSSIBLE'|'UNKNOWN';observations:string[];possible_identification:string;historical_context:string;uncertainties:string[];verification_steps:string[]};
type Assistant={analysis?:Analysis;output_kind?:string;source_status?:string;elapsed_ms?:number;status:string;message:string;source_quotes?:string[];source_url?:string;model_version?:string;suggested_asset?:VisualAsset|null};
type Scan={candidates?:VisualAsset[];assistant?:Assistant;status:'MATCHED'|'UNCERTAIN'|'NO_MATCH'|'UNAVAILABLE';result:VisualAsset|null;elapsed_ms:number;model_version:string|null};
export function AssetImage({asset,thumbnail=false}:{asset:VisualAsset;thumbnail?:boolean}){
 const [url,setUrl]=useState('');
 const [error,setError]=useState('');
 const [attempt,retry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  const {signal}=controller;
  let object='';
  setUrl('');
  setError('');
  async function load(){
   const endpoint=asset.image_url+(thumbnail?'?thumbnail=true':'');
   const response=await authorizedFetch(endpoint,{signal});
   if(!response.ok){
    const body=await response.json().catch(()=>null);
    throw Error(typeof body?.detail==='string'?body.detail:'Lỗi tải ảnh ('+response.status+')');
   }
   const blob=await response.blob();
   if(signal.aborted)return;
   if(!blob.size||!blob.type.startsWith('image/'))throw Error('Máy chủ không trả về ảnh.');
   object=URL.createObjectURL(blob);
   setUrl(object);
  }
  load().catch(e=>{if(!signal.aborted)setError(e.message||'Không tải được ảnh.');});
  return ()=>{
   controller.abort();
   if(object)URL.revokeObjectURL(object);
  };
 },[asset.id,asset.image_url,thumbnail,attempt]);
 if(error)return <button type="button" className="visual-retry" title={error}
  aria-label={error+' Thử lại'} onClick={e=>{e.stopPropagation();retry(n=>n+1);}}>
  {thumbnail?'Thử lại':error+' Thử lại'}
 </button>;
 return url?<img className="visual-reference" src={url} alt={'Ảnh đối chiếu: '+asset.title}
  onError={()=>setError('Không đọc được định dạng ảnh.')}/>:<p>Đang tải…</p>;
}
export default function VisualScanner({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 const cap=useData<{ready:boolean;reason:string;model_version?:string;gemini_ready?:boolean;analysis_ready?:boolean;gemini_reason?:string}>('/api/v1/rag/capabilities');
 const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),controller=useRef<AbortController|null>(null),generation=useRef(0),sending=useRef(false);
 const[useGemini,setUseGemini]=useState(false),[assistant,setAssistant]=useState<Assistant|null>(null),[assistantBusy,setAssistantBusy]=useState(false);
 const[pendingFrame,setPendingFrame]=useState<Blob|null>(null),[capturedFrame,setCapturedFrame]=useState<Blob|null>(null),[preview,setPreview]=useState('');
 const[suggestTitle,setSuggestTitle]=useState(''),[suggestDesc,setSuggestDesc]=useState(''),[suggestBusy,setSuggestBusy]=useState(false),[suggestDone,setSuggestDone]=useState('');
 const canScan=Boolean(cap.data?.ready||cap.data?.analysis_ready);
 useEffect(()=>{const image=capturedFrame||pendingFrame;if(!image){setPreview('');return;}const url=URL.createObjectURL(image);setPreview(url);return()=>URL.revokeObjectURL(url);},[capturedFrame,pendingFrame]);
 const[running,setRunning]=useState(false),[message,setMessage]=useState('Mở camera, căn tư liệu vào khung rồi bấm Chụp ảnh khi sẵn sàng.'),[error,setError]=useState(''),[result,setResult]=useState<Scan|null>(null),[busy,setBusy]=useState(false);
 function stop(){setCapturedFrame(null);setPendingFrame(null);setSuggestTitle('');setSuggestDesc('');setSuggestDone('');setSuggestBusy(false);generation.current++;controller.current?.abort();controller.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;sending.current=false;setRunning(false);setBusy(false);setAssistantBusy(false);}
 useEffect(()=>{const hide=()=>{if(document.hidden){stop();setMessage('Camera đã tắt khi rời tab. Bấm Mở camera để tiếp tục.');}};document.addEventListener('visibilitychange',hide);return()=>{stop();document.removeEventListener('visibilitychange',hide);};},[]);
 async function compareWithGemini(blob:Blob,session:number){
  setAssistantBusy(true);setBusy(true);controller.current=new AbortController();const timeout=setTimeout(()=>controller.current?.abort(),35000);
  try{const form=new FormData();form.append('image',blob,'frame.jpg');form.append('allow_external','true');const response=await apiFetch<Scan>('/api/v1/rag/visual-assist',{method:'POST',body:form,signal:controller.current.signal});if(generation.current!==session)return;setResult(response);if(response.status!=='MATCHED')setPendingFrame(blob);setAssistant(response.assistant||{status:'UNAVAILABLE',message:'Chưa có giải thích Gemini hợp lệ.'});}
  catch(e){if(generation.current===session)setAssistant({status:'UNAVAILABLE',message:'Chưa đối chiếu Gemini được. Kết quả model truy xuất vẫn được giữ; không tự gửi lại.'});}
  finally{clearTimeout(timeout);if(generation.current===session){setAssistantBusy(false);setBusy(false);}}
 }
 async function submit(blob:Blob,session:number){
  if(sending.current)return false;sending.current=true;setBusy(true);controller.current=new AbortController();const timeout=setTimeout(()=>controller.current?.abort(),20000);
  if(!cap.data?.ready){clearTimeout(timeout);offerAnalysis(blob,{status:'UNAVAILABLE',result:null,candidates:[],elapsed_ms:0,model_version:null});return true;}
  try{const form=new FormData();form.append('image',blob,'frame.jpg');const scan=await apiFetch<Scan>('/api/v1/rag/visual-query',{method:'POST',body:form,signal:controller.current.signal});if(generation.current!==session)return false;setError('');
   if(scan.status==='MATCHED'&&scan.result){setResult(scan);setMessage('Đã tìm được tư liệu tương đồng. Đối chiếu ảnh và nguồn bên dưới.');clearTimeout(timeout);stop();if(useGemini&&cap.data?.gemini_ready)await compareWithGemini(blob,generation.current);return true;}
   if(scan.status==='UNCERTAIN'&&useGemini&&cap.data?.gemini_ready&&scan.candidates?.length){setResult(scan);setMessage('Model chưa chắc chắn. Đang đối chiếu Gemini theo tư liệu đã duyệt.');clearTimeout(timeout);stop();await compareWithGemini(blob,generation.current);return true;}
   clearTimeout(timeout);offerAnalysis(blob,scan);return true;
  }catch(e){if(generation.current===session){if(cap.data?.analysis_ready){clearTimeout(timeout);offerAnalysis(blob,{status:'UNAVAILABLE',result:null,candidates:[],elapsed_ms:0,model_version:null});setError('Chưa kết nối được kho nhận diện. Có thể thử phân tích AI riêng bên dưới.');return true;}setError(e instanceof Error&&e.name!=='AbortError'?e.message:'Yêu cầu quá chậm hoặc đã bị hủy. Hãy thử lại.');}}
  finally{clearTimeout(timeout);if(generation.current===session){sending.current=false;setBusy(false);}}return false;
 }
 function offerAnalysis(blob:Blob,scan:Scan){
  stop();setPendingFrame(blob);setResult(scan);setAssistant(null);
  setMessage(scan.status==='UNAVAILABLE'?'Kho nhận diện chưa sẵn sàng. Có thể yêu cầu AI phân tích tham khảo.':'Chưa nhận diện chắc chắn. Có thể yêu cầu AI phân tích tham khảo.');
 }
 async function explainUnknown(){
  if(!pendingFrame||busy||sending.current)return;
  const session=generation.current,request=new AbortController();controller.current=request;sending.current=true;setBusy(true);setAssistantBusy(true);setError('');
  const timeout=setTimeout(()=>request.abort(),35000);
  try{const form=new FormData();form.append('image',pendingFrame,'frame.jpg');form.append('allow_external','true');const response=await apiFetch<Scan>('/api/v1/rag/visual-explain',{method:'POST',body:form,signal:request.signal});if(generation.current!==session)return;setResult(response);setAssistant(response.assistant||null);if(response.assistant?.analysis){const a=response.assistant.analysis;setSuggestTitle(prev=>prev||a.possible_identification||'');setSuggestDesc(prev=>prev||[...a.observations,a.historical_context].filter(Boolean).join('\n'));}if(response.status==='MATCHED')setPendingFrame(null);}
  catch(e){if(generation.current===session)setError(e instanceof Error&&e.name!=='AbortError'?e.message:'Phân tích quá chậm hoặc đã hủy. Bạn có thể thử lại.');}
  finally{clearTimeout(timeout);if(generation.current===session){sending.current=false;setBusy(false);setAssistantBusy(false);}}
 }
 async function submitSuggestion(){
  if(!pendingFrame||suggestBusy||busy||suggestDone)return;
  setSuggestBusy(true);setError('');
  try{
   const form=new FormData();
   form.append('image',pendingFrame,'artifact.jpg');
   form.append('title',suggestTitle.trim());
   form.append('description',suggestDesc.trim());
   const saved=await apiFetch<{id:string;status:string;title:string}>('/api/v1/rag/scanner/suggest',{method:'POST',body:form});
   setSuggestDone(`Đã gửi "${saved.title}" kèm ảnh quét tới mục Duyệt ảnh của quản trị viên (Chờ duyệt).`);
  }catch(e){setError(e instanceof Error?e.message:'Chưa gửi được đề xuất ảnh. Vui lòng thử lại.');}
  finally{setSuggestBusy(false);}
 }
 async function copyForTeacher(){
  if(!assistant?.analysis)return;
  const a=assistant.analysis,text=['AI phân tích — chưa được thẩm định',...a.observations,a.possible_identification,a.historical_context,'Cần xác minh:',...a.uncertainties,...a.verification_steps].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(text);setMessage('Đã sao chép nội dung. Bạn có thể gửi cho giáo viên để hỏi và xác minh.');}
  catch{setError('Trình duyệt chưa cho phép sao chép. Bạn có thể chọn và sao chép phần nội dung trên.');}
 }
 function cameraFrame():Promise<Blob|null>{
  const v=video.current;
  if(!v||v.readyState<2||!v.videoWidth||!v.videoHeight)return Promise.resolve(null);
  const canvas=document.createElement('canvas'),size=Math.min(v.videoWidth,v.videoHeight)*.82;
  canvas.width=640;canvas.height=640;
  const context=canvas.getContext('2d');
  if(!context)return Promise.resolve(null);
  context.drawImage(v,(v.videoWidth-size)/2,(v.videoHeight-size)/2,size,size,0,0,640,640);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));
 }
 async function capturePhoto(){
  if(!running||busy||assistantBusy||sending.current)return;
  const photo=cameraFrame();stop();const session=generation.current;
  setBusy(true);setError('');setResult(null);setAssistant(null);
  try{const blob=await photo;if(generation.current!==session)return;
   if(!blob)throw Error('Camera chưa có hình ảnh. Hãy mở camera và chụp lại.');
   setCapturedFrame(blob);setMessage('Đã chụp ảnh. Kiểm tra ảnh rồi bấm Quét ảnh này, hoặc Chụp lại.');
  }catch(e){if(generation.current===session)setError(e instanceof Error?e.message:'Không chụp được ảnh. Hãy thử lại.');}
  finally{if(generation.current===session)setBusy(false);}
 }
 async function scanCaptured(){
  if(!capturedFrame||busy||sending.current)return;
  setError('');setMessage('Đang tìm tư liệu từ ảnh đã chọn…');
  await submit(capturedFrame,generation.current);
 }
 async function start(){stop();setError('');setResult(null);setAssistant(null);if(!navigator.mediaDevices?.getUserMedia){setError('Camera cần localhost hoặc HTTPS và trình duyệt hỗ trợ. Bạn có thể tải ảnh.');return;}const session=generation.current;
  try{const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});if(generation.current!==session){media.getTracks().forEach(t=>t.stop());return;}stream.current=media;if(video.current){video.current.srcObject=media;await video.current.play();}setRunning(true);setMessage('Căn tư liệu vào khung rồi bấm Chụp ảnh. Camera không tự quét.');}catch(e){if(generation.current===session){stop();setError(e instanceof Error&&e.name==='NotAllowedError'?'Bạn chưa cấp quyền camera. Cho phép camera hoặc tải ảnh.':'Không mở được camera. Kiểm tra thiết bị rồi thử lại.');}}
 }
 async function upload(file:File){stop();setResult(null);setAssistant(null);setError('');const session=generation.current;setBusy(true);try{if(file.size>2*1024*1024)throw Error('Ảnh tải lên tối đa 2 MB');const image=await createImageBitmap(file);if(generation.current!==session){image.close();return;}const scale=Math.min(1,960/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close();const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));if(generation.current!==session)return;if(!blob)throw Error('Không đọc được ảnh. Hãy chọn ảnh khác.');setCapturedFrame(blob);setMessage('Đã chọn ảnh. Kiểm tra ảnh rồi bấm Quét ảnh này.');}catch(e){if(generation.current===session)setError(e instanceof Error?e.message:'Không đọc được ảnh');}finally{if(generation.current===session)setBusy(false);}}
 function openTopic(id:string){localStorage.setItem('ah_selected_topic_id',id);const u=new URL(location.href);u.searchParams.set('topicId',id);history.replaceState(null,'',u);onNavigate?.('map');}
 return <WorkflowFrame role="STUDENT" title="Quét tư liệu Lịch sử" onNavigate={onNavigate}><Load {...cap}/><div className="visual-scanner-shell"><div className="visual-scanner-main"><div className="visual-camera"><video ref={video} hidden={!!preview} muted playsInline aria-label="Camera quét tư liệu"/>{preview&&<img className="visual-photo-preview" src={preview} alt="Ảnh đã chọn để quét"/>}{running&&<div className="visual-viewfinder" aria-hidden="true"/>}{!running&&!preview&&<p className="visual-camera-placeholder">Mở camera hoặc tải ảnh tư liệu lên.</p>}</div><div className="visual-controls" role="group" aria-label="Điều khiển quét ảnh"><button disabled={!canScan||running||busy} onClick={()=>void start()}>{capturedFrame?'Chụp lại':result?'Chụp ảnh khác':'Mở camera'}</button>{running&&<button type="button" className="visual-shutter" disabled={!canScan||busy||assistantBusy} onClick={()=>void capturePhoto()}>Chụp ảnh</button>}{running&&<button disabled={busy} onClick={()=>{stop();setMessage('Đã tắt camera.');}}>Tắt camera</button>}{capturedFrame&&<><button type="button" disabled={!canScan||busy} onClick={()=>void scanCaptured()}>Quét ảnh này</button><button type="button" disabled={busy} onClick={()=>{stop();setMessage('Đã bỏ ảnh đã chọn.');}}>Bỏ ảnh</button></>}<label className="visual-upload-inline"><span>Tải ảnh từ máy</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={!canScan||busy||running} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value='';}}/></label></div>{cap.data?.ready&&cap.data.gemini_ready&&<label className="visual-gemini-opt"><input type="checkbox" checked={useGemini} disabled={running||busy} onChange={e=>setUseGemini(e.target.checked)}/>Dùng AI đối chiếu bổ sung</label>}{(assistantBusy||busy||error)&&<p className="visual-status-line" role={error?'alert':'status'} aria-live="polite">{error||(assistantBusy?'Đang phân tích ảnh…':'Đang tìm tư liệu…')}</p>}{assistantBusy&&<button type="button" onClick={()=>{stop();setAssistant({status:'SKIPPED',message:'Đã hủy phân tích AI.'});}}>Hủy phân tích</button>}</div><div className="visual-scanner-side">{pendingFrame&&<section className="visual-analysis-request"><h3>{result?.status==='UNAVAILABLE'?'Kho nhận diện chưa sẵn sàng':'Chưa có kết quả chắc chắn trong kho'}</h3><p>Bạn có thể nhờ AI phân tích ảnh này hoặc gửi đề xuất để quản trị viên duyệt bổ sung vào kho.</p><div className="visual-action-bar"><button disabled={!cap.data?.analysis_ready||busy||suggestBusy} onClick={()=>void explainUnknown()}>Nhờ AI phân tích ảnh</button><button type="button" className="visual-btn-secondary" disabled={busy||suggestBusy} onClick={()=>{stop();setAssistant(null);setResult(null);setMessage('');}}>Bỏ ảnh này</button></div>{!cap.data?.analysis_ready&&<p>Phân tích AI chưa được cấu hình.</p>}<div className="visual-suggest-box"><h4>Đề xuất bổ sung vào kho tư liệu (Chờ quản trị viên duyệt)</h4>{suggestDone?<p role="status">{suggestDone}</p>:<><label>Tên hiện vật / tư liệu<input value={suggestTitle} disabled={suggestBusy||busy} maxLength={300} placeholder="Nhập tên hiện vật (tự điền nếu đã nhờ AI phân tích)" onChange={e=>setSuggestTitle(e.target.value)}/></label><label>Thông tin / mô tả kèm theo<textarea value={suggestDesc} disabled={suggestBusy||busy} rows={3} maxLength={10000} placeholder="Mô tả ngắn hoặc để trống sau khi nhờ AI phân tích" onChange={e=>setSuggestDesc(e.target.value)}/></label><div className="visual-action-bar"><button type="button" disabled={suggestBusy||busy} onClick={()=>void submitSuggestion()}>{suggestBusy?'Đang gửi duyệt…':'Gửi quản trị viên duyệt'}</button></div></>}</div></section>}{assistant?.analysis&&<section className="visual-assistant visual-unverified" aria-label="Phân tích AI chưa thẩm định"><h3>AI phân tích — chưa thẩm định</h3><p role="status">{assistant.analysis.assessment==='UNKNOWN'?'Chưa đủ căn cứ xác định tư liệu.':'Nhận định tham khảo, cần đối chiếu với nguồn chính thống.'}</p><h4>Chi tiết quan sát được</h4><ul>{assistant.analysis.observations.map((x,i)=><li key={i}>{x}</li>)}</ul>{assistant.analysis.possible_identification&&<><h4>Nhận định có thể đúng</h4><p>{assistant.analysis.possible_identification}</p></>}{assistant.analysis.historical_context&&<><h4>Bối cảnh tham khảo</h4><p>{assistant.analysis.historical_context}</p></>}<h4>Thông tin cần xác minh</h4><ul>{assistant.analysis.uncertainties.map((x,i)=><li key={i}>{x}</li>)}</ul><h4>Cách kiểm tra tiếp</h4><ol>{assistant.analysis.verification_steps.map((x,i)=><li key={i}>{x}</li>)}</ol><button onClick={()=>void copyForTeacher()}>Sao chép để hỏi giáo viên</button></section>}{result?.result&&<section className="visual-result"><h3>Tư liệu tương đồng</h3><AssetImage asset={result.result}/><h4>{result.result.title}</h4><p>{result.result.description}</p>{result.result.curriculum.length>0&&<p>{result.result.curriculum.map(x=>'Lớp '+x.grade+' · '+x.label+(x.textbook?' · '+x.textbook:'')).join('; ')}</p>}{result.result.source_url&&<a href={result.result.source_url} target="_blank" rel="noreferrer">Xem nguồn và chi tiết tư liệu</a>}{result.result.curriculum.filter(x=>x.topic_id).map(x=><button key={x.grade+x.label} onClick={()=>openTopic(x.topic_id!)}>Mở chủ đề: {x.label}</button>)}{result.result.linked_documents?.map(d=><button key={d.id} onClick={()=>{const u=new URL(location.href);u.searchParams.set('document',d.id);u.searchParams.set('grade',String(d.grade));u.searchParams.set('textbook',d.textbook);history.replaceState(null,'',u);onNavigate?.('library');}}>Mở bài liên quan: {d.title}</button>)}</section>}{assistant&&!assistant.analysis&&!result?.result&&assistant.status!=='SKIPPED'&&<section className="visual-assistant"><h3>{assistant.suggested_asset?'Tư liệu tham khảo':'Thông báo đối chiếu'}</h3>{assistant.suggested_asset?<><p>Ứng viên tham khảo — chưa xác nhận danh tính tư liệu.</p><AssetImage asset={assistant.suggested_asset}/><h4>{assistant.suggested_asset.title}</h4><p>{assistant.suggested_asset.description}</p></>:<p role="status">{assistant.message}</p>}{assistant.source_url&&<a href={assistant.source_url} target="_blank" rel="noreferrer">Xem nguồn tư liệu</a>}</section>}</div></div></WorkflowFrame>;
}
