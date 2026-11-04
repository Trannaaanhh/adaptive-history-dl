import './SessionTable.css';

type Session = {id: string; device_info: string | null; created_at: string; expires_at: string};

export default function SessionTable({sessions}: {sessions: Session[]}) {
  return <div className="session-table-wrap" role="region" aria-label="Danh sách phiên đăng nhập" tabIndex={0}>
    <table className="session-table">
      <thead><tr><th scope="col">STT</th><th scope="col">Thiết bị</th><th scope="col">Đăng nhập lúc</th><th scope="col">Hết hạn lúc</th></tr></thead>
      <tbody>{sessions.map((session, index) => <tr key={session.id}>
        <td>{index + 1}</td><td>{session.device_info || 'Thiết bị chưa được ghi nhận'}</td><td>{new Date(session.created_at).toLocaleString('vi-VN')}</td><td>{new Date(session.expires_at).toLocaleString('vi-VN')}</td>
      </tr>)}
      {!sessions.length && <tr><td colSpan={4}>Không có phiên đăng nhập còn hiệu lực.</td></tr>}</tbody>
    </table>
  </div>;
}
