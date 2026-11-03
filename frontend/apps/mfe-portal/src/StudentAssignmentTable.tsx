import './StudentAssignmentTable.css';

type Assignment = {id: string; title: string; description: string; status: string; score: number | null; score_max?: number; has_quiz?: boolean};

export default function StudentAssignmentTable({assignments, onOpen}: {assignments: Assignment[]; onOpen: (id: string) => void}) {
  return <div className="student-assignment-table-wrap" role="region" aria-label="Bài tập của lớp" tabIndex={0}>
    <table className="student-assignment-table">
      <thead><tr><th scope="col">STT</th><th scope="col">Bài tập</th><th scope="col">Trạng thái</th><th scope="col">Điểm</th><th scope="col">Thao tác</th></tr></thead>
      <tbody>{assignments.map((assignment, index) => <tr key={assignment.id} data-notification-id={assignment.id}>
        <td>{index + 1}</td>
        <td><strong>{assignment.title}</strong>{assignment.description && <small>{assignment.description}</small>}</td>
        <td><span className="student-assignment-table__status">{assignment.status === 'COMPLETED' ? 'Đã nộp' : 'Chưa nộp'}</span></td>
        <td>{assignment.score == null ? '—' : assignment.score.toFixed(1) + (assignment.score_max === 10 ? '/10' : '%')}</td>
        <td>{assignment.has_quiz !== false ? <button type="button" onClick={() => onOpen(assignment.id)}>{assignment.status === 'COMPLETED' ? 'Xem kết quả' : 'Làm bài'}</button> : <span>Bài tập cũ</span>}</td>
      </tr>)}
      {!assignments.length && <tr><td colSpan={5} className="student-assignment-table__empty">Giáo viên chưa giao bài cho lớp đang xem.</td></tr>}</tbody>
    </table>
  </div>;
}
