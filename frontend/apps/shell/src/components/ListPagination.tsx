import './ListPagination.css';

export function pageNumbers(page:number,pages:number):Array<number|'…'>{
 const visible=new Set([1,pages]);
 const start=pages<=7?1:page<=4?1:Math.max(2,page>=pages-3?pages-4:page-1);
 const end=pages<=7?pages:page<=4?5:Math.min(pages-1,page>=pages-3?pages:page+1);
 for(let value=start;value<=end;value++)visible.add(value);
 const result:Array<number|'…'>=[];
 let previous=0;
 for(const value of [...visible].sort((a,b)=>a-b)){
  if(previous&&value-previous===2)result.push(previous+1);
  else if(previous&&value-previous>2)result.push('…');
  result.push(value);previous=value;
 }
 return result;
}

/** Pages are one-based. Without a total, only known pages and a proven next page are offered. */
export default function ListPagination({page,pages,hasMore=false,total,label='kết quả',disabled=false,onChange}:{
 page:number;pages?:number;hasMore?:boolean;total?:number;label?:string;disabled?:boolean;onChange:(page:number)=>void;
}){
 if(total===0)return null;
 const count=pages===undefined?undefined:Math.max(1,pages);
 const current=Math.max(1,count===undefined?page:Math.min(page,count));
 const last=count??current+(hasMore?1:0);
 return <div className="list-pagination">
  <span className="list-pagination__summary">{total!==undefined&&`${total} ${label} · `}Trang {current}{count!==undefined&&`/${count}`}</span>
  <nav className="list-pagination__pages" aria-label={'Phân trang '+label}>
   {pageNumbers(current,last).map((item,index)=>typeof item==='number'
    ?<button className="list-pagination__button" key={item} type="button" aria-label={`Trang ${item}`} aria-current={item===current?'page':undefined}
      disabled={disabled||item===current} onClick={()=>onChange(item)}>{item}</button>
    :<span key={'gap-'+index} aria-hidden="true">…</span>)}
  </nav>
 </div>;
}
