import {useState,type ReactNode} from 'react';
export default function SchoolList<T>({items,label,render,text,status}:{items:T[];label:string;render:(item:T)=>ReactNode;text:(item:T)=>string;status?:(item:T)=>string}){
 const[search,setSearch]=useState(''),[filter,setFilter]=useState('ALL'),[page,setPage]=useState(0);
 const states=status?[...new Set(items.map(status))]:[];
 const rows=items.filter(item=>text(item).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))&&(!status||filter==='ALL'||status(item)===filter));
 const pages=Math.max(1,Math.ceil(rows.length/6)),current=Math.min(page,pages-1);
 return <div><div className="workflow-row"><label>Tìm {label.toLowerCase()}<input value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>{status&&<label>Lọc trạng thái {label.toLowerCase()}<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="ALL">Tất cả</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>}</div>{rows.slice(current*6,current*6+6).map(render)}{!rows.length&&<p>Không có {label.toLowerCase()} phù hợp.</p>}<div className="school-steps"><button disabled={current===0} onClick={()=>setPage(current-1)}>Trang trước</button><span>Trang {current+1}/{pages} · {rows.length} kết quả đã tải</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Trang sau</button></div></div>;
}
