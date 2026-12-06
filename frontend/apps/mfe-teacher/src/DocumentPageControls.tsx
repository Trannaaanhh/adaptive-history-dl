import ListPagination from '../../shell/src/components/ListPagination';
import {useEffect,useState} from 'react';
import {useData,Load} from '../../shell/src/components/WorkflowUI';

export type DocumentSummary={id:string;title:string;grade:number;textbook:string;topic_id:string;status:string;filename:string;characters:number;source_url?:string};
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
export function questionStudioUrl(documentId:string){
 const url=new URL(location.href);
 url.searchParams.set('view','workspace');
 url.searchParams.set('tab','materials');
 url.searchParams.set('studioSourceDocument',documentId);
 url.searchParams.set('studioReturnDocument',documentId);
 for(const key of ['documentId','attemptId','assignmentId'])url.searchParams.delete(key);
 url.hash='';
 return url.toString();
}

export {pageNumbers as documentPageNumbers} from '../../shell/src/components/ListPagination';

export function DocumentPagination({source}:{source:ReturnType<typeof useDocumentPage>}){
 if(source.total===null||source.error)return null;
 return <ListPagination page={source.page} pages={source.pages} total={source.total} label="tài liệu"
  disabled={source.loading||source.searching} onChange={source.setPage}/>;
}

export function DocumentPageControls({source,pagination=true}:{source:ReturnType<typeof useDocumentPage>;pagination?:boolean}){
 return <div className="document-browser-controls">
  <div className="document-browser-filters">
   <label>Tìm tài liệu<input type="search" value={source.search} maxLength={200}
    placeholder="Nhập tên tài liệu…" onChange={e=>source.setSearch(e.target.value)}/></label>
   <label>Trạng thái nguồn<select value={source.status} onChange={e=>source.setStatus(e.target.value)}>
    <option value="">Tất cả</option><option value="PRIVATE">Bản riêng tư</option>
    <option value="PENDING">Chờ duyệt</option><option value="PUBLISHED">Đã xuất bản</option>
    <option value="CLASS_PUBLISHED">Dùng nội bộ lớp</option><option value="REJECTED">Đã từ chối</option>
    <option value="OCR_PENDING">Đang nhận dạng chữ</option><option value="OCR_FAILED">Nhận dạng thất bại</option>
   </select></label>
  </div>
  <Load {...source}/>
  {source.searching&&<p role="status">Đang tìm tài liệu…</p>}
  {pagination&&<DocumentPagination source={source}/>}
  {source.selectionError&&<p role="alert">Chưa cập nhật được tài liệu đã chọn. <button type="button" onClick={source.retrySelection}>Thử lại</button></p>}
 </div>;
}
