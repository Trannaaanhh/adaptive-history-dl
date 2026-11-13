import './StudentAssignmentTable.css';

type Assignment = {id: string; title: string; description: string; status: string; score: number | null; score_max?: number; has_quiz?: boolean; due_date?: string|null; started_at?: string|null};

export default function StudentAssignmentTable({assignments, onOpen}: {assignments: Assignment[]; onOpen: (id: string) => void}) {
  return <div className="student-assignment-table-wrap" role="region" aria-label="Bài tập của lớp" tabIndex={0}>
    <table className="student-assignment-table">
      <thead><tr><th scope="col">STT</th><th scope="col">Bài tập</th><th scope="col">Hạn nộp</th><th scope="col">Trạng thái</th><th scope="col">Điểm</th><th scope="col">Thao tác</th></tr></thead>
      <tbody>{assignments.map((assignment, index) => <tr key={assignment.id} data-notification-id={assignment.id}>
        <td>{index + 1}</td>
        <td><strong>{assignment.title}</strong>{assignment.description && <small>{assignment.description}</small>}</td>
        <td>{assignment.due_date?new Date(assignment.due_date).toLocaleString('vi-VN'):'Không đặt hạn'}</td><td><span className="student-assignment-table__status">{['COMPLETED','SUBMITTED','GRADED'].includes(assignment.status)?'Đã nộp':['CANCELLED','REVOKED'].includes(assignment.status)?'Đã ngừng sử dụng':assignment.started_at?'Đang làm':'Chưa nộp'}</span></td>
        <td>{assignment.score == null ? '—' : assignment.score.toFixed(1) + (assignment.score_max === 10 ? '/10' : '%')}</td>
        <td>{assignment.has_quiz !== false ? <button type="button" disabled={['CANCELLED','REVOKED'].includes(assignment.status)} onClick={() => onOpen(assignment.id)}>{['COMPLETED','SUBMITTED','GRADED'].includes(assignment.status)?'Xem bài đã nộp':assignment.started_at?'Làm tiếp':'Bắt đầu bài'}</button> : <span>Bài tập cũ</span>}</td>
      </tr>)}
      {!assignments.length && <tr><td colSpan={6} className="student-assignment-table__empty">Giáo viên chưa giao bài cho lớp đang xem.</td></tr>}</tbody>
    </table>
  </div>;
}
