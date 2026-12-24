import ListPagination from './ListPagination';
import {useState, type ReactNode} from 'react';
import './SchoolList.css';

type Column<T> = {heading: string; cell: (item: T) => ReactNode; className?: string};

export default function SchoolList<T>({items, label, render, text, status, columns, pagination=true, showFilters=true, numberOffset=0, openLabel='Xem chi tiết'}: {
  pagination?: boolean;
  showFilters?: boolean;
  numberOffset?: number;
  openLabel?: string;
  items: T[];
  label: string;
  render: (item: T) => ReactNode;
  text: (item: T) => string;
  status?: (item: T) => string;
  columns?: Column<T>[];
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<T | null>(null);
  const states = status ? [...new Set(items.map(status))] : [];
  const rows = items.filter(item =>
    text(item).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')) &&
    (!status || filter === 'ALL' || status(item) === filter)
  );
  const pages = Math.max(1, Math.ceil(rows.length / 6));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * 6, current * 6 + 6);
  const displayedColumns: Column<T>[] = columns || [
    {heading: 'Nội dung', cell: item => <span className="school-data-table__summary" title={text(item)}>{text(item)}</span>},
    ...(status ? [{heading: 'Trạng thái', cell: (item: T) => <span className="school-data-table__status">{status(item)}</span>}] : []),
  ];

  return <div className="school-data-list">
    {showFilters&&<div className="school-data-list__toolbar">
      <label>Tìm {label.toLowerCase()}<input type="search" value={search} onChange={event => {setSearch(event.target.value); setPage(0); setExpanded(null);}} placeholder="Nhập từ khóa để tìm" /></label>
      {status && <label>Lọc trạng thái<select value={filter} onChange={event => {setFilter(event.target.value); setPage(0); setExpanded(null);}}><option value="ALL">Tất cả</option>{states.map(state => <option key={state}>{state}</option>)}</select></label>}
      <span className="school-data-list__count">{rows.length} kết quả</span>
    </div>}
    <div className="school-data-list__scroll" role="region" aria-label={`Danh sách ${label.toLowerCase()}`} tabIndex={0}>
      <table className="school-data-table">
        <thead><tr><th scope="col" className="school-data-table__number">STT</th>{displayedColumns.map(column => <th scope="col" key={column.heading} className={column.className}>{column.heading}</th>)}<th scope="col" className="school-data-table__action">Thao tác</th></tr></thead>
        <tbody>
          {visible.map((item, index) => <FragmentRow
            key={current * 6 + index}
            item={item}
            number={numberOffset + current * 6 + index + 1}
            columns={displayedColumns}
            expanded={expanded === item}
            onToggle={() => setExpanded(expanded === item ? null : item)}
            render={render}
            label={label}
            openLabel={openLabel}
          />)}
          {!visible.length && <tr><td className="school-data-table__empty" colSpan={displayedColumns.length + 2}>Không có {label.toLowerCase()} phù hợp.</td></tr>}
        </tbody>
      </table>
    </div>
    {pagination&&<ListPagination page={current+1} pages={pages} total={rows.length} label={label.toLowerCase()} onChange={next=>{setPage(next-1);setExpanded(null);}}/>}
  </div>;
}

function FragmentRow<T>({item, number, columns, expanded, onToggle, render, label, openLabel}: {
  item: T;
  number: number;
  columns: Column<T>[];
  expanded: boolean;
  onToggle: () => void;
  render: (item: T) => ReactNode;
  label: string;
  openLabel: string;
}) {
  return <>
    <tr className={expanded ? 'is-expanded' : ''}>
      <td className="school-data-table__number">{number}</td>
      {columns.map(column => <td key={column.heading} className={column.className}>{column.cell(item)}</td>)}
      <td className="school-data-table__action"><button type="button" aria-expanded={expanded} onClick={onToggle} aria-label={`${expanded ? 'Đóng' : 'Mở'} chi tiết ${label.toLowerCase()} số ${number}`}>{expanded ? 'Thu gọn' : openLabel}</button></td>
    </tr>
    {expanded && <tr className="school-data-table__detail-row"><td colSpan={columns.length + 2}><div className="school-data-table__detail">{render(item)}</div></td></tr>}
  </>;
}
