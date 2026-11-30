import {bookLabel} from '../../shell/src/components/SchoolContext';
import CatalogCombobox from '../../shell/src/components/CatalogCombobox';
import {useEffect,useState} from 'react';
import {useData,Load} from '../../shell/src/components/WorkflowUI';

export type DocumentSummary={id:string;title:string;grade:number;textbook:string;topic_id:string;status:string;filename:string;characters:number;source_url?:string;usage_rights?:string};
type Page={items:DocumentSummary[];total:number;page:number;page_size:number};

/** One paged source picker for quiz, lesson-plan, slide and library editors. */
export function useDocumentPage(enabled=true,selected:string[]=[]){
 const[search,setSearch]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1);
 useEffect(()=>{if(search===query)return;const timer=setTimeout(()=>{setQuery(search);setPage(1);},300);return()=>clearTimeout(timer);},[search,query]);
 const list=useData<Page>(enabled?'/api/v1/teacher/documents?'+new URLSearchParams({page:String(page),page_size:'6',q:query,status}):null);
 const ids=[...new Set(selected)].sort().join(',');
 const picked=useData<DocumentSummary[]>(enabled&&ids?'/api/v1/teacher/documents?ids='+encodeURIComponent(ids):null);
 const pages=list.data?Math.max(1,Math.ceil(list.data.total/6)):1;
 useEffect(()=>{if(list.data&&page>pages)setPage(pages);},[list.data,page,pages]);
 return {...list,data:list.data?.items??null,total:list.data?.total??null,page,pages,search,status,searching:search!==query,
  selected:picked.data??[],selectionError:picked.error,selectionLoading:picked.loading,
  setSearch,setStatus:(value:string)=>{setStatus(value);setPage(1);},setPage,
  refresh:()=>{list.refresh();picked.refresh();},retrySelection:picked.refresh};
}
export function DocumentPageControls({source}:{source:ReturnType<typeof useDocumentPage>}){
 return <><div className="workflow-row"><label>Tìm tài liệu<CatalogCombobox label="Tìm tài liệu" value={source.search} toggleLabel="▾" placeholder="Gõ tên hoặc chọn tài liệu" options={source.loading||source.searching||source.error?[]:(source.data??[]).map(d=>({value:d.id,label:d.title,description:`Khối ${d.grade} · ${bookLabel(d.textbook)}`}))} onInput={source.setSearch} onSelect={option=>source.setSearch(option.label)} emptyLabel={source.loading||source.searching?'Đang tìm tài liệu…':source.error?'Chưa tải được danh sách. Hãy thử lại.':'Không có tài liệu phù hợp'}/></label><label>Trạng thái nguồn<select value={source.status} onChange={e=>source.setStatus(e.target.value)}><option value="">Tất cả</option><option value="PRIVATE">Bản riêng tư</option><option value="PENDING">Chờ duyệt</option><option value="PUBLISHED">Đã xuất bản</option><option value="REJECTED">Đã từ chối</option></select></label></div><Load {...source}/><div className="school-steps" aria-label="Phân trang tài liệu"><button type="button" disabled={source.loading||source.page<=1} onClick={()=>source.setPage(source.page-1)}>Trang trước</button><span>{source.total===null?(source.loading?'Đang tải danh sách':'Chưa cập nhật được danh sách'):`Trang ${source.page}/${source.pages} · ${source.total} tài liệu`}</span><button type="button" disabled={source.loading||source.page>=source.pages} onClick={()=>source.setPage(source.page+1)}>Trang sau</button></div>{source.selectionError&&<p role="alert">Chưa cập nhật được tài liệu đã chọn. <button type="button" onClick={source.retrySelection}>Thử lại</button></p>}</>;
}
