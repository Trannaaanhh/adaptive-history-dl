import {useEffect,useRef,useState} from 'react';
import {renderAsync} from 'docx-preview';
export default function WordDocument({url,zoom}:{url:string;zoom:number}){
 const host=useRef<HTMLDivElement>(null),[error,setError]=useState('');
 useEffect(()=>{if(!url)return;setError("");let active=true;const abort=new AbortController();void(async()=>{try{const response=await fetch(url,{signal:abort.signal});const blob=await response.blob();const detached=document.createElement('div');await renderAsync(blob,detached,undefined,{inWrapper:true,ignoreLastRenderedPageBreak:false,renderAltChunks:false,useBase64URL:true});if(active&&host.current){detached.querySelectorAll('a').forEach(a=>{const href=a.getAttribute('href')||'';if(!/^(https?:|#)/i.test(href))a.removeAttribute('href');a.setAttribute('target','_blank');a.setAttribute('rel','noopener noreferrer');});host.current.replaceChildren(detached);}}catch(e){if(active)setError('Không dựng được DOCX. Bạn vẫn có thể tải bản gốc hoặc dùng chế độ văn bản.');}})();return()=>{active=false;abort.abort();};},[url]);
 return <><p>Word được đọc trực tiếp, giữ bảng, ảnh và kiểu chữ có trong tệp. Phân trang có thể khác Microsoft Word; chuyển sang Văn bản để làm hoạt động theo trang đọc.</p>{error&&<p role="alert">{error}</p>}<div className="word-native" style={{zoom:zoom/100}} ref={host}/></>;
}
