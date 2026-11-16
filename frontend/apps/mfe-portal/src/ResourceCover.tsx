import {useEffect,useState} from 'react';
import {authorizedFetch} from '../../../packages/shared-types/apiClient';

export default function ResourceCover({id,title}:{id:string;title:string}){
 const [url,setUrl]=useState('');
 useEffect(()=>{
  const controller=new AbortController();let objectUrl='';
  const timer=setTimeout(()=>controller.abort(),30000);
  void authorizedFetch('/api/v1/learning/library/'+id+'/cover',{signal:controller.signal})
   .then(async response=>{if(!response.ok)return;const blob=await response.blob();if(controller.signal.aborted)return;objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);})
   .catch(()=>{}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[id]);
 return url?<img src={url} alt={'Bìa gốc '+title} loading="lazy" style={{objectFit:'contain',background:'#fffaf0'}}/>:<span>HỌC LIỆU LỊCH SỬ<br/><strong>{title}</strong></span>;
}
