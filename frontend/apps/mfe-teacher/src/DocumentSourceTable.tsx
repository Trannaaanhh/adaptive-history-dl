import {apiFetch} from '@adaptive-history/shared-types';
import {useState} from 'react';
import {statusLabel} from '../../shell/src/components/SchoolContext';
import './DocumentSourceTable.css';

type Source = {id: string; title: string; grade: number; status: string; review_note?: string; source_url?: string};

export default function DocumentSourceTable({documents, selected, busy, onSelect, onPreview, onPublish, onFastTrack, onDelete, onRefresh, compact=false}: {
  compact?: boolean;
  documents: Source[];
  selected: string[];
  busy: boolean;
  onSelect: (ids: string[]) => void;
  onPreview: (id: string) => void;
  onPublish: (id: string) => void;
  onRefresh?: () => void;
  onFastTrack?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const [message,setMessage]=useState(''),[retrying,setRetrying]=useState(false);
  const sourceActions=(document:Source)=><div className="document-source-table__actions">{document.status.startsWith('OCR_')&&<button type="button" disabled={retrying} onClick={async()=>{setRetrying(true);try{await apiFetch('/api/v1/teacher/documents/'+document.id+'/retry-ocr',{method:'POST'});onRefresh?.();setMessage('Đã yêu cầu nhận dạng lại. Tải lại danh sách sau vài phút để xem kết quả.');}catch(e){setMessage((e as Error).message);}finally{setRetrying(false);}}}>Thử nhận dạng lại</button>}<button type="button" disabled={busy||document.status.startsWith('OCR_')} onClick={() => onPreview(document.id)}>Đọc nội dung</button><button type="button" disabled={busy || ['PENDING', 'PUBLISHED', 'OCR_PENDING', 'OCR_FAILED'].includes(document.status)} onClick={() => onPublish(document.id)}>Gửi duyệt</button>{onFastTrack&&<button type="button" disabled={busy || ['PUBLISHED', 'CLASS_PUBLISHED', 'OCR_PENDING', 'OCR_FAILED'].includes(document.status)} onClick={() => onFastTrack(document.id)}>Dùng ngay cho lớp (Hậu kiểm)</button>}{onDelete&&['PRIVATE','REJECTED','OCR_FAILED'].includes(document.status)&&<button type="button" disabled={busy} onClick={()=>{if(window.confirm('Xóa vĩnh viễn tài liệu bản nháp "'+document.title+'"?'))onDelete(document.id);}}>Xóa bản nháp</button>}</div>;
  return <div className={'document-source-table-wrap'+(compact?' is-compact':'')} role="region" aria-label="Tài liệu nguồn" tabIndex={0}>
    {message&&<p role="status">{message}</p>}
    <table className="document-source-table">
      <thead><tr><th scope="col">Chọn</th><th scope="col">Tài liệu</th>{!compact&&<><th scope="col">Khối</th><th scope="col">Trạng thái</th><th scope="col">Nguồn tài liệu</th><th scope="col">Thao tác</th></>}</tr></thead>
      <tbody>{documents.map(document => <tr key={document.id} className={selected.includes(document.id) ? 'is-selected' : ''}>
        <td><input type="checkbox" disabled={busy||document.status.startsWith('OCR_')||(!selected.includes(document.id)&&selected.length>=5)} aria-label={`Chọn tài liệu ${document.title}`} checked={selected.includes(document.id)} onChange={event => onSelect(event.target.checked ? [...selected, document.id] : selected.filter(id => id !== document.id))} /></td>
        {compact?<th scope="row"><strong>{document.title}</strong><small>Khối {document.grade} · {statusLabel(document.status)}</small><details><summary>Thông tin và thao tác</summary><p>{document.review_note}</p><p>{document.source_url?<a href={document.source_url} target="_blank" rel="noreferrer">Mở nguồn gốc</a>:'Chưa khai báo nguồn'}</p>{sourceActions(document)}</details></th>:<>        <th scope="row">{document.title}</th>
        <td>{document.grade}</td>
        <td><span className="document-source-table__status">{document.status==='OCR_PENDING'?'Đang nhận dạng chữ':document.status==='OCR_FAILED'?'Nhận dạng chưa thành công':statusLabel(document.status)}</span>{document.review_note&&<small>{document.review_note}</small>}</td>
        <td>{document.source_url ? <a href={document.source_url} target="_blank" rel="noreferrer">Mở nguồn </a> : 'Chưa khai báo'}</td>
        <td>{sourceActions(document)}</td></>}
      </tr>)}
      {!documents.length && <tr><td colSpan={compact?2:6} className="document-source-table__empty">Không có tài liệu phù hợp.</td></tr>}</tbody>
    </table>
  </div>;
}
