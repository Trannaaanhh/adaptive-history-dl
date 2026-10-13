import { useState, type FormEvent } from 'react';
import { api, saveTokens, type Account, type Tokens } from './auth';
import './auth.css';

type Props = { onLogin: (user: Account) => void };

export default function AuthScreen({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ full_name: '', username: '', email: '', class_code: '', password: '', confirm: '' });
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (mode === 'register' && form.password !== form.confirm) { setError('Mật khẩu xác nhận không khớp'); return; }
    if (mode === 'register' && (form.password.length < 8 || !/\p{L}/u.test(form.password) || !/\p{N}/u.test(form.password))) {
      setError('Mật khẩu cần ít nhất 8 ký tự, gồm cả chữ và số'); return;
    }
    if (mode === 'register' && new TextEncoder().encode(form.password).length > 72) {
      setError('Mật khẩu không được vượt quá 72 byte'); return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        await api<Account>('/auth/register', { method: 'POST', body: JSON.stringify({ full_name: form.full_name, username: form.username, email: form.email, class_code: form.class_code.trim(), password: form.password }) });
        setMessage('Tạo tài khoản thành công. Hãy đăng nhập để bắt đầu.'); setMode('login'); setForm({ ...form, username: form.email, password: '', confirm: '' });
      } else {
        const tokens = await api<Tokens>('/auth/login', { method: 'POST', body: JSON.stringify({ username: form.username, password: form.password }) });
        saveTokens(tokens, remember); onLogin(tokens.user);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể kết nối máy chủ'); }
    finally { setBusy(false); }
  }

  return <div className="auth-page">
    <header className="auth-hero"><div className="auth-mark">✦</div><div><div className="auth-kicker">CỔNG HỌC TẬP THÍCH ỨNG · LỊCH SỬ VIỆT NAM</div><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><p>Hiểu quá khứ · Kết nối tri thức · Vững bước tương lai</p></div><div className="auth-sun">✷</div></header>
    <nav className="auth-nav"><span>Trang chủ</span><span>Chương trình</span><span>Bài nổi bật</span><span>Tư liệu</span><strong>Cổng học tập</strong></nav>
    <main className="auth-paper"><small>Trang chủ / Cổng học tập / {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản học sinh'}</small><h2>{mode === 'login' ? 'Đăng nhập cổng học tập' : 'Tạo tài khoản học sinh'}</h2><p className="auth-intro">{mode === 'login' ? 'Một tài khoản, đúng không gian học tập và quyền truy cập của bạn.' : 'Tham gia lớp học để bắt đầu hành trình Lịch sử của riêng em.'}</p>
      <div className="auth-columns"><section className="auth-box"><h3>{mode === 'login' ? 'CHÀO MỪNG TRỞ LẠI' : 'THÔNG TIN ĐĂNG KÝ'}</h3><form onSubmit={submit}>
        {mode === 'register' && <><label>Họ và tên *<input required value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label><label>Email *<input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>Mã lớp *<input required placeholder="Ví dụ: ND-12A1-2026" value={form.class_code} onChange={e => setForm({ ...form, class_code: e.target.value })} /><small>Nhập đúng mã lớp do giáo viên cung cấp; mã lớp thử nghiệm là ND-12A1-2026.</small></label></>}
        <label>{mode === 'login' ? 'Email hoặc tên đăng nhập' : 'Tên đăng nhập *'}<input required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} autoComplete="username" /></label>
        <label>Mật khẩu *<input required type="password" minLength={mode === 'register' ? 8 : undefined} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />{mode === 'register' && <small>Tối thiểu 8 ký tự, gồm chữ và số.</small>}</label>
        {mode === 'register' ? <label>Xác nhận mật khẩu *<input required type="password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" /></label> : <label className="auth-check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />Ghi nhớ đăng nhập trên thiết bị này</label>}
        {error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="auth-success" role="status">{message}</div>}
        <div className="auth-actions"><button disabled={busy} type="submit">{busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</button><button type="button" className="auth-outline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}> {mode === 'login' ? 'Đăng ký học sinh' : 'Đã có tài khoản? Đăng nhập'}</button></div>
      </form></section><aside className="auth-side"><h3>{mode === 'login' ? 'Tự điều hướng theo vai trò' : 'Vai trò: HỌC SINH'}</h3><p>Học sinh → Bản đồ tri thức cá nhân</p><p>Giáo viên → Tổng quan lớp và báo cáo</p><p>Quản trị viên → Tài khoản và phân quyền</p><div className="auth-note">Vai trò được xác định từ tài khoản. Tài khoản giáo viên và quản trị viên do quản trị viên cấp.</div></aside></div>
    </main><footer className="auth-footer"><strong>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</strong><span>Ba cổng · Một hành trình tri thức</span></footer>
  </div>;
}
