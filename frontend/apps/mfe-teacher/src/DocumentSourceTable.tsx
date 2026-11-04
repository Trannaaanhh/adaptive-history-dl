import {statusLabel} from '../../shell/src/components/SchoolContext';
import './DocumentSourceTable.css';

type Source = {id: string; title: string; grade: number; status: string; source_url?: string; usage_rights?: string};

export default function DocumentSourceTable({documents, selected, busy, onSelect, onPreview, onPublish}: {
  documents: Source[];
  selected: string[];
  busy: boolean;
  onSelect: (ids: string[]) => void;
  onPreview: (id: string) => void;
  onPublish: (id: string) => void;
}) {
  return <div className="document-source-table-wrap" role="region" aria-label="Tài liệu nguồn" tabIndex={0}>
    <table className="document-source-table">
      <thead><tr><th scope="col">Chọn</th><th scope="col">Tài liệu</th><th scope="col">Khối</th><th scope="col">Trạng thái</th><th scope="col">Nguồn và quyền sử dụng</th><th scope="col">Thao tác</th></tr></thead>
      <tbody>{documents.map(document => <tr key={document.id} className={selected.includes(document.id) ? 'is-selected' : ''}>
        <td><input type="checkbox" aria-label={`Chọn tài liệu ${document.title}`} checked={selected.includes(document.id)} onChange={event => onSelect(event.target.checked ? [...selected, document.id] : selected.filter(id => id !== document.id))} /></td>
        <th scope="row">{document.title}</th>
        <td>{document.grade}</td>
        <td><span className="document-source-table__status">{statusLabel(document.status)}</span></td>
        <td>{document.source_url ? <a href={document.source_url} target="_blank" rel="noreferrer">Mở nguồn ↗</a> : 'Chưa khai báo'}<small>{document.usage_rights || 'Chưa khai báo quyền sử dụng'}</small></td>
        <td><div className="document-source-table__actions"><button type="button" disabled={busy} onClick={() => onPreview(document.id)}>Đọc nội dung</button><button type="button" disabled={busy || ['PENDING', 'PUBLISHED'].includes(document.status)} onClick={() => onPublish(document.id)}>Gửi duyệt</button></div></td>
      </tr>)}
      {!documents.length && <tr><td colSpan={6} className="document-source-table__empty">Không có tài liệu phù hợp.</td></tr>}</tbody>
    </table>
  </div>;
}
