import type {Room} from '../../mfe-portal/src/FamilyLearningReport';
import './HomeroomClassTable.css';
import {bookLabel} from '../../shell/src/components/SchoolContext';

export default function HomeroomClassTable({rooms, selectedId, onSelect}: {
  rooms: Room[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return <section className="homeroom-classes">
    <h3>Danh sách lớp phụ trách</h3>
    <p>{rooms.length} lớp được phân công. Chọn một lớp để xem học sinh, tiến độ và liên kết phụ huynh.</p>
    <div className="homeroom-classes__scroll" role="region" aria-label="Danh sách lớp phụ trách" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">STT</th><th scope="col">Lớp</th><th scope="col">Năm học</th><th scope="col">Khối</th><th scope="col">Bộ sách</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{rooms.map((room, index) => <tr key={room.id} className={selectedId === room.id ? 'is-selected' : ''}>
          <td>{index + 1}</td><th scope="row">{room.name}</th><td>{room.school_year}</td><td>{room.grade}</td><td>{room.textbook ? bookLabel(room.textbook) : 'Chưa cấu hình'}</td>
          <td><button type="button" aria-current={selectedId === room.id ? 'true' : undefined} onClick={() => onSelect(room.id)}>{selectedId === room.id ? 'Đang xem' : 'Xem lớp'}</button></td>
        </tr>)}
        {!rooms.length && <tr><td colSpan={6}>Chưa có lớp được phân công.</td></tr>}</tbody>
      </table>
    </div>
  </section>;
}
