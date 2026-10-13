import { useEffect, useState, type FormEvent } from 'react';
import { api, type Account, type Role } from '../../shell/src/auth';
import '../../shell/src/auth.css';

const roleName: Record<Role, string> = { STUDENT: 'Học sinh', TEACHER: 'Giáo viên', ADMIN: 'Quản trị viên' };
export default function AdminAccounts({ current }: { current: Account }) {
  const [users, setUsers] = useState<Account[]>([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ full_name: '', username: '', email: '', password: '', role: 'TEACHER' as Role });
  async function load() { try { setUsers(await api<Account[]>('/auth/users', {}, true)); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể tải tài khoản'); } }
  useEffect(() => { void load(); }, []);
  async function create(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    try { await api('/auth/users', { method: 'POST', body: JSON.stringify(form) }, true); setMessage('Đã tạo tài khoản'); setForm({ full_name: '', username: '', email: '', password: '', role: 'TEACHER' }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể tạo tài khoản'); }
  }
  async function update(user: Account, changes: { role?: Role; status?: string }) {
    setError(''); setMessage('');
    try { await api(`/auth/users/${user.id}`, { method: 'PATCH', body: JSON.stringify(changes) }, true); setMessage('Đã cập nhật tài khoản'); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể cập nhật'); }
  }
  const shown = users.filter(u => (role === 'ALL' || u.role === role) && `${u.full_name} ${u.email} ${u.username}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="account-panel"><h2>Tài khoản & phân quyền</h2><p>Quản lý người dùng, vai trò và trạng thái hoạt động theo ba cổng học sinh, giáo viên và quản trị viên.</p>
    {error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="auth-success" role="status">{message}</div>}
    <section className="auth-accounts"><h3>TỔNG QUAN TÀI KHOẢN</h3><div className="stats"><b>{users.length} tài khoản</b><b>{users.filter(u => u.status === 'ACTIVE').length} hoạt động</b><b>{users.filter(u => u.status === 'LOCKED').length} bị khóa</b></div></section>
    <section className="auth-accounts"><h3>DANH SÁCH TÀI KHOẢN</h3><div className="filters"><input aria-label="Tìm tài khoản" placeholder="Họ tên / email / tên đăng nhập" value={search} onChange={e => setSearch(e.target.value)} /><select aria-label="Lọc vai trò" value={role} onChange={e => setRole(e.target.value)}><option value="ALL">Tất cả vai trò</option><option value="STUDENT">Học sinh</option><option value="TEACHER">Giáo viên</option><option value="ADMIN">Quản trị viên</option></select></div><div style={{ overflowX: 'auto' }}><table><thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead><tbody>{shown.map(u => <tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td>{roleName[u.role]}</td><td>{u.status === 'ACTIVE' ? 'Hoạt động' : u.status === 'LOCKED' ? 'Khóa' : 'Ngừng hoạt động'}</td><td>{new Date(u.created_at).toLocaleDateString('vi-VN')}</td><td>{u.id !== current.id && <><button onClick={() => void update(u, { status: u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' })}>{u.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}</button><select aria-label={`Vai trò của ${u.full_name}`} value={u.role} onChange={e => void update(u, { role: e.target.value as Role })}><option value="STUDENT">Học sinh</option><option value="TEACHER">Giáo viên</option><option value="ADMIN">Quản trị viên</option></select></>}</td></tr>)}</tbody></table></div></section>
    <section className="auth-accounts"><h3>TẠO TÀI KHOẢN</h3><form onSubmit={create}><label>Họ tên<input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label><label>Username<input required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} /></label><label>Email<input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>Mật khẩu tạm<input required type="password" minLength={8} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label><label>Vai trò<select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Role })}><option value="STUDENT">Học sinh</option><option value="TEACHER">Giáo viên</option><option value="ADMIN">Quản trị viên</option></select></label><button type="submit">Tạo tài khoản</button></form></section>
  </div>;
}
