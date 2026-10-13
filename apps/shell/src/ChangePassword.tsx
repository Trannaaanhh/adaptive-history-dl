import { useState, type FormEvent } from 'react';
import { api } from './auth';
import './password.css';

export default function ChangePassword({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (next !== confirm) { setError('Mật khẩu xác nhận không khớp'); return; }
    try { await api('/auth/change-password', { method: 'POST', body: JSON.stringify({ current_password: current, new_password: next }) }, true); onDone(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể đổi mật khẩu'); }
  }
  return <div className="password-backdrop" role="presentation"><section className="password-dialog" role="dialog" aria-modal="true" aria-labelledby="password-title"><h2 id="password-title">Đổi mật khẩu</h2><p>Đổi mật khẩu sẽ đăng xuất các phiên đăng nhập khác.</p><form onSubmit={submit}><label>Mật khẩu hiện tại<input required type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} /></label><label>Mật khẩu mới<input required type="password" minLength={8} autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} /></label><label>Xác nhận mật khẩu mới<input required type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>{error && <div className="auth-error" role="alert">{error}</div>}<div className="auth-actions"><button type="submit">Lưu mật khẩu</button><button className="auth-outline" type="button" onClick={onClose}>Hủy</button></div></form></section></div>;
}
