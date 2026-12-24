import './AssignmentTables.css';

type Question = {id: string; code: string; topic_title: string; source_title: string | null; content: string};
type Student = {id: string; name: string};
type Assignment = {id: string; title: string; created_at: string};

export function QuestionSelectionTable({questions, selected, onChange, search}: {
  questions: Question[];
  selected: string[];
  onChange: (ids: string[]) => void;
  search: string;
}) {
  const query = search.trim().toLocaleLowerCase('vi');
  const visible = questions.filter(question =>
    `${question.content} ${question.topic_title} ${question.code} ${question.source_title || ''}`
      .toLocaleLowerCase('vi').includes(query)
  );

  return <div className="assignment-table-wrap" role="region" aria-label="Câu hỏi để giao" tabIndex={0}>
    <div className="assignment-table-summary">{visible.length} câu hỏi phù hợp · {selected.length} câu đã chọn</div>
    <table className="assignment-table">
      <thead><tr><th scope="col" className="assignment-table__check">Chọn</th><th scope="col" className="assignment-table__code">Mã</th><th scope="col" className="assignment-table__topic">Chủ đề</th><th scope="col">Câu hỏi</th><th scope="col" className="assignment-table__source">Nguồn</th></tr></thead>
      <tbody>
        {visible.map(question => <tr key={question.id} data-question-id={question.id} className={selected.includes(question.id) ? 'is-selected' : ''}>
          <td><input type="checkbox" aria-label={`Chọn câu hỏi ${question.code}`} disabled={selected.length>=100&&!selected.includes(question.id)} checked={selected.includes(question.id)} onChange={event => onChange(event.target.checked ? [...selected, question.id] : selected.filter(id => id !== question.id))} /></td>
          <td><strong>{question.code}</strong></td>
          <td>{question.topic_title}</td>
          <td>{question.content}</td>
          <td>{question.source_title || 'Câu hỏi nhập tay'}</td>
        </tr>)}
        {!visible.length && <tr><td colSpan={5} className="assignment-table__empty">Không có câu hỏi phù hợp với từ khóa.</td></tr>}
      </tbody>
    </table>
  </div>;
}

export function StudentSelectionTable({students, selected, onChange, notes}: {
  students: Student[];
  selected: string[];
  onChange: (ids: string[]) => void;
  notes?: Record<string, string>;
}) {
  const showNotes = Boolean(notes && Object.keys(notes).length);
  return <div className="assignment-table-wrap" role="region" aria-label="Chọn học sinh nhận bài" tabIndex={0}>
    <div className="assignment-table-summary">{students.length} học sinh · {selected.length} đã chọn</div>
    <table className="assignment-table assignment-table--students">
      <thead><tr><th scope="col" className="assignment-table__check">Chọn</th><th scope="col" className="assignment-table__code">STT</th><th scope="col">Học sinh</th>{showNotes && <th scope="col">Gợi ý cải thiện</th>}</tr></thead>
      <tbody>{students.map((student, index) => <tr key={student.id} className={selected.includes(student.id) ? 'is-selected' : ''}>
        <td><input type="checkbox" aria-label={`Chọn học sinh ${student.name}`} checked={selected.includes(student.id)} onChange={event => onChange(event.target.checked ? [...selected, student.id] : selected.filter(id => id !== student.id))} /></td>
        <td>{index + 1}</td><td>{student.name}</td>{showNotes && <td>{notes?.[student.id] || '—'}</td>}
      </tr>)}
      {!students.length && <tr><td colSpan={showNotes ? 4 : 3} className="assignment-table__empty">Chưa có học sinh trong lớp.</td></tr>}</tbody>
    </table>
  </div>;
}

export function AssignedWorkTable({assignments, onView}: {assignments: Assignment[]; onView: (id: string) => void}) {
  return <div className="assignment-table-wrap" role="region" aria-label="Bài tập đã giao" tabIndex={0}>
    <table className="assignment-table assignment-table--work">
      <thead><tr><th scope="col" className="assignment-table__code">STT</th><th scope="col">Tên bài tập</th><th scope="col" className="assignment-table__date">Ngày giao</th><th scope="col" className="assignment-table__action">Thao tác</th></tr></thead>
      <tbody>{assignments.map((assignment, index) => <tr key={assignment.id} data-notification-id={assignment.id}>
        <td>{index + 1}</td><td><strong>{assignment.title}</strong></td><td>{new Date(assignment.created_at).toLocaleString('vi-VN')}</td><td><button type="button" onClick={() => onView(assignment.id)}>Xem kết quả</button></td>
      </tr>)}
      {!assignments.length && <tr><td colSpan={4} className="assignment-table__empty">Chưa giao bài nào cho lớp đang xem.</td></tr>}</tbody>
    </table>
  </div>;
}
