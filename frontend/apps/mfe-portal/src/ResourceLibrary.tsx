import ListPagination from '../../shell/src/components/ListPagination';
import {HISTORY_LEVELS} from '@adaptive-history/shared-types';
import ResourceCover from './ResourceCover';
import {lazy,Suspense,useEffect,useState} from 'react';
import {useData,Load} from '../../shell/src/components/WorkflowUI';
import {BookField} from '../../shell/src/components/CatalogFields';
const LibraryViewer=lazy(()=>import('./LibraryViewer'));
import './LibraryViewer.css';
export default function ResourceLibrary(){
 const initial=new URLSearchParams(location.search);const[filters,setFilters]=useState<Record<string,string>>({grade:initial.get('grade')||'12',textbook:initial.get('textbook')||'',q:initial.get('q')||'',sort:initial.get('sort')||'title',stage:initial.get('stage')||'',kind:initial.get('kind')||'',level:initial.get('level')||'',state:initial.get('state')||'',page:initial.get('page')||'1'});
 const[query,setQuery]=useState(filters),[opened,setOpened]=useState(initial.get('document')||''),[mobile,setMobile]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>{setQuery(filters);const url=new URL(location.href);for(const[k,v]of Object.entries(filters)){if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);}history.replaceState(null,'',url);},300);return()=>clearTimeout(timer);},[filters]);
 useEffect(()=>{const changed=()=>{const q=new URLSearchParams(location.search);setOpened(q.get('document')||'');setFilters(old=>({...old,grade:q.get('grade')||old.grade,textbook:q.get('textbook')||old.textbook}));};addEventListener('ah-notification-navigation',changed);return()=>removeEventListener('ah-notification-navigation',changed);},[]);
 const data=useData<any>('/api/v1/library/resources?'+new URLSearchParams(query));const update=(k:string,v:string)=>setFilters({...filters,[k]:v,page:k==='page'?v:'1'});
 function open(id:string){setOpened(id);const url=new URL(location.href);url.searchParams.set('document',id);history.replaceState(null,'',url);}
 useEffect(()=>{
  if(!data.data||data.loading)return;
  const last=Math.max(1,Math.ceil(data.data.total/(data.data.page_size||6)));
  if(Number(filters.page)>last)setFilters(old=>({...old,page:String(last)}));
 },[data.data,data.loading,filters.page]);
 const options=(field:string,label:string,values:string[],facet:string)=>{
  const missing=data.data?.facets.unclassified?.[facet]||0;
  if(values.length+(missing>0?1:0)<=1&&!filters[field])return null;
  return <label>{label}<select value={filters[field]} onChange={e=>update(field,e.target.value)}>
   <option value="">Tất cả</option>
   {(missing>0||filters[field]==='__unclassified__')&&<option value="__unclassified__">Chưa phân loại</option>}
   {!!filters[field]&&filters[field]!=='__unclassified__'&&!values.includes(filters[field])&&<option value={filters[field]}>{filters[field]}</option>}
   {values.map(v=><option key={v} value={v}>{field==='level'?HISTORY_LEVELS.find(([key])=>key===v)?.[1]||v:v}</option>)}
  </select></label>;
 };
 return <>
  <div className="resource-start" role="region" aria-labelledby="resource-start-title">
   <h3 id="resource-start-title">Tự học theo 3 bước</h3>
   <ol>
    <li><span aria-hidden="true">1</span><div><strong>Chọn tài liệu</strong><p>Chọn khối, bộ sách hoặc tìm tên bài em muốn học.</p></div></li>
    <li><span aria-hidden="true">2</span><div><strong>Đọc và ghi chú</strong><p>Bấm Bắt đầu học hoặc Tiếp tục học để mở tài liệu.</p></div></li>
    <li><span aria-hidden="true">3</span><div><strong>Luyện tập nếu có</strong><p>Mở Công cụ học để làm bài đã có hoặc lưu ý chính vào Sổ tay.</p></div></li>
   </ol>
  </div>
  <div className="resource-toolbar">
   <label>Khối lớp<select value={filters.grade} onChange={e=>update('grade',e.target.value)}>{[6,7,8,9,10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>
   <label>Bộ sách<BookField required={false} value={filters.textbook} onChange={v=>update('textbook',v)}/></label>
   <label>Tìm tài liệu<input value={filters.q} onChange={e=>update('q',e.target.value)} placeholder="Nhập tên bài, tài liệu hoặc từ khóa…"/></label>
   <label>Sắp xếp<select value={filters.sort} onChange={e=>update('sort',e.target.value)}><option value="title">Tên A–Z</option><option value="newest">Mới nhất</option><option value="continue">Tiếp tục học</option></select></label>
  </div>
  <button className="resource-filter-toggle" onClick={()=>setMobile(!mobile)} aria-expanded={mobile} aria-controls="resource-filters">{mobile?'Ẩn bộ lọc':'Lọc tài liệu'}</button>
  <Load {...data}/>
  <div className="resource-layout">
   <aside id="resource-filters" className={mobile?'is-open':''} aria-label="Lọc tài liệu">
    <div><h3>Lọc tài liệu</h3><p className="resource-filter-help">Chọn thêm nếu muốn thu hẹp danh sách.</p></div>
    {options('stage','Giai đoạn lịch sử',data.data?.facets.stages||[],'stages')}
    {options('kind','Loại tài liệu',data.data?.facets.kinds||[],'kinds')}
    <label>Tình trạng học<select value={filters.state} onChange={e=>update('state',e.target.value)}><option value="">Tất cả</option><option value="COMPLETED">Đã hoàn thành</option><option value="IN_PROGRESS">Đang học</option><option value="NOT_STARTED">Chưa học</option></select></label>
    {options('level','Nội dung muốn luyện',data.data?.facets.levels||[],'levels')}
    <button onClick={()=>setFilters({...filters,stage:'',kind:'',level:'',state:'',q:'',page:'1'})}>Xóa bộ lọc</button>
    <h3>Tài liệu nổi bật</h3>
    {!data.loading&&data.data&&!data.data.featured.length&&<p>Chưa có tài liệu nổi bật.</p>}
    {data.data?.featured.map((d:any)=><button key={d.id} onClick={()=>open(d.id)}>{d.title}</button>)}
   </aside>
   <div>
    <p className="resource-result-count" aria-live="polite">{data.data?`${data.data.total} tài liệu phù hợp`:data.loading?'Đang tải tài liệu…':'Chưa cập nhật được danh sách tài liệu.'}</p>
    {data.data?.items.length===0&&<section><h3>Chưa có tài liệu phù hợp</h3><p>Thử đổi bộ sách, từ khóa hoặc xóa bộ lọc. Danh sách chỉ có tài liệu đã được xuất bản.</p></section>}
    <div className="resource-grid">{data.data?.items.map((d:any)=><article className="resource-card" key={d.id}>
     <button className="resource-cover" onClick={()=>open(d.id)} aria-label={'Mở '+d.title}>{d.metadata.cover_url?<img src={d.metadata.cover_url} alt={'Bìa '+d.title} loading="lazy"/>:<ResourceCover id={d.id} title={d.title}/>}</button>
     <span className="resource-badge">{d.progress.state==='COMPLETED'?'Đã hoàn thành':d.progress.state==='IN_PROGRESS'?'Đang học · '+d.progress.percent+'%':'Chưa học'}</span>
     <h3>{d.title}</h3>
     {d.metadata.organization&&<p>Biên soạn: {d.metadata.organization}</p>}
     {d.metadata.review_organization&&<p>Thẩm định: {d.metadata.review_organization}</p>}
     <progress value={d.progress.percent} max={100} aria-label={'Tiến độ đọc và luyện tập '+d.title}/>
     <button onClick={()=>open(d.id)}>{d.progress.state==='COMPLETED'?'Đọc lại tài liệu':d.progress.state==='IN_PROGRESS'?'Tiếp tục học':'Bắt đầu học'}</button>
    </article>)}</div>
    {data.data?.total>0&&<ListPagination page={Number(filters.page)} pages={Math.ceil(data.data.total/(data.data.page_size||6))} total={data.data.total} label="tài liệu" disabled={data.loading} onChange={next=>update('page',String(next))}/>}
   </div>
  </div>
  {opened&&<Suspense fallback={<p role="status">Đang mở tài liệu…</p>}><LibraryViewer key={opened} id={opened} onClose={()=>{setOpened('');const url=new URL(location.href);url.searchParams.delete('document');history.replaceState(null,'',url);data.refresh();}}/></Suspense>}
 </>;
}
