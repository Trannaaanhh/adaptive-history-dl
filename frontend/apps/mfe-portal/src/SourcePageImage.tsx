import {useEffect,useState,useRef} from 'react';
import {authorizedFetch} from '../../../packages/shared-types/apiClient';
export type PageImageCache=Map<string,{url:string;bytes:number}>;
export default function SourcePageImage({id,page,zoom,onReady,cache,version,active=true}:{id:string;page:number;zoom:number;onReady:()=>void;cache:PageImageCache;version:string;active?:boolean}){
 const image=useRef<HTMLImageElement>(null),ready=useRef(onReady);ready.current=onReady;
 const key=version+':'+page;
 const[url,setUrl]=useState(()=>cache.get(key)?.url||''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{if(active&&url&&image.current?.complete&&image.current.naturalWidth>0)ready.current();},[active,url]);
 useEffect(()=>{const controller=new AbortController();setError('');
  const cached=cache.get(key);
  if(cached){cache.delete(key);cache.set(key,cached);setUrl(cached.url);return;}
  setUrl('');
  void authorizedFetch(`/api/v1/learning/library/${id}/pages/${page}/image`,{signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error('Chưa tải được trang '+page);
   const blob=await r.blob();if(controller.signal.aborted)return;
   const objectUrl=URL.createObjectURL(blob);cache.set(key,{url:objectUrl,bytes:blob.size});
   let bytes=Array.from(cache.values()).reduce((sum,item)=>sum+item.bytes,0);
   for(const [oldKey,item] of cache){
    if(bytes<=64*1024*1024)break;
    const oldPage=Number(oldKey.slice(oldKey.lastIndexOf(':')+1));
    if(Math.abs(oldPage-page)<=3)continue;
    cache.delete(oldKey);URL.revokeObjectURL(item.url);bytes-=item.bytes;
   }
   setUrl(objectUrl);
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return()=>controller.abort();
 },[id,page,retry,key,cache]);
 return error?<p role="alert">{error}<button onClick={()=>setRetry(n=>n+1)}>Tải lại trang này</button></p>:url?<img ref={image} src={url} alt={'Trang '+page+' của PDF gốc'} onLoad={()=>{if(active)ready.current();}} onError={()=>{const cached=cache.get(key);if(cached){URL.revokeObjectURL(cached.url);cache.delete(key);}setUrl('');setError('Chưa hiển thị được trang '+page+'. Hãy thử tải lại trang này.');}} style={{display:'block',width:794*zoom/100,maxWidth:'100%',height:'auto'}}/>:<p role="status">Đang tải trang {page}…</p>;
}
