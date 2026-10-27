import { useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, ChevronRight, ShieldAlert, CheckCircle, UserCheck } from 'lucide-react';
import type { UserRole } from '@adaptive-history/shared-types';
import { SectionPanel } from '../components/SectionPanel';
import { authApi, tokenStorage } from '../services/apiClient';
import './HomePage.css';
import './LoginPage.css';

import paper from '../assets/figma-home/paper.png';
import pattern from '../assets/figma-home/pattern.png';
import historyMotif from '../assets/figma-home/history-motif.png';
import drum from '../assets/figma-home/drum.png';
import monument from '../assets/figma-home/monument.png';
import footerPattern from '../assets/figma-home/footer-pattern.png';
import navDetail from '../assets/figma-home/nav-detail.svg';

type LoginPageProps = {
  onHome: () => void;
  onRegister: () => void;
  onOpenPortal: (role: UserRole) => void;
  onNavigateHome: (section: string) => void;
  initialNotice?: { text: string; isError: boolean } | null;
  targetRole?: UserRole | null;
};

const navItems = [
  ['Trang chủ', 'home'], ['Chương trình', 'curriculum'], ['Bài nổi bật', 'featured'],
  ['Tư liệu', 'artifacts'], ['Cổng học tập', 'portals'], ['Đăng nhập', 'login'],
] as const;

export default function LoginPage({ onHome, onRegister, onOpenPortal, onNavigateHome, initialNotice, targetRole }: LoginPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginNotice, setLoginNotice] = useState<{ text: string; isError: boolean } | null>(() => {
    if (initialNotice) return initialNotice;
    if (targetRole === 'TEACHER') {
      return { text: '⚠️ Yêu cầu đăng nhập tài khoản Giáo viên để truy cập cổng sư phạm.', isError: true };
    }
    if (targetRole === 'ADMIN') {
      return { text: '⚠️ Yêu cầu đăng nhập tài khoản Quản trị viên để truy cập bảng điều khiển hệ thống.', isError: true };
    }
    return null;
  });
  const [loading, setLoading] = useState(false);

  // Form states - Tự động điền tài khoản mẫu phù hợp với targetRole nếu có
  const [usernameInput, setUsernameInput] = useState(() => {
    if (targetRole === 'TEACHER') return 'giaovien1';
    if (targetRole === 'ADMIN') return 'admin';
    return '';
  });
  const [passwordInput, setPasswordInput] = useState(() => {
    if (targetRole === 'TEACHER' || targetRole === 'ADMIN') return 'Password@123';
    return '';
  });

  const navigate = (target: string) => {
    setMenuOpen(false);
    if (target === 'home') { onHome(); return; }
    if (target === 'login') { document.getElementById('login-form')?.scrollIntoView({ behavior: 'smooth' }); return; }
    if (target === 'portals') { document.getElementById('quick-access')?.scrollIntoView({ behavior: 'smooth' }); return; }
    onNavigateHome(target);
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginNotice(null);

    if (!usernameInput.trim() || !passwordInput) {
      setLoginNotice({ text: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.', isError: true });
      return;
    }

    setLoading(true);
    try {
      const tokens = await authApi.login({
        username: usernameInput.trim(),
        password: passwordInput
      });

      tokenStorage.saveSession(tokens);
      setLoginNotice({ text: `Đăng nhập thành công! Đang chuyển hướng vào Cổng ${tokens.user.role}...`, isError: false });

      setTimeout(() => {
        onOpenPortal(tokens.user.role);
      }, 500);
    } catch (err: any) {
      setLoginNotice({ text: err.message || 'Sai tên đăng nhập hoặc mật khẩu.', isError: true });
    } finally {
      setLoading(false);
    }
  };

  // Nạp tài khoản mẫu kiểm thử
  const fillSampleAccount = (user: string, pass: string) => {
    setUsernameInput(user);
    setPasswordInput(pass);
    setLoginNotice({ text: `Đã điền tài khoản mẫu: ${user}`, isError: false });
  };

  return (
    <div className="history-home login-page" style={{ '--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})` } as CSSProperties}>
      <div className="history-home__ornament history-home__ornament--left" aria-hidden="true" />
      <div className="history-home__ornament history-home__ornament--right" aria-hidden="true" />
      
      <header className="history-masthead">
        <img className="history-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="history-masthead__motif" src={historyMotif} alt="" />
        <img className="history-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="history-masthead__inner">
          <p className="history-masthead__eyebrow">CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <p className="history-masthead__tagline">Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</p>
        </div>
      </header>

      <nav className={`history-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng chính">
        <button className="history-nav__toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}>
          <span>Điều hướng</span>
        </button>
        <div className="history-nav__items">
          {navItems.map(([label, target]) => (
            <button key={target} className={`history-nav__item ${target === 'login' ? 'is-active' : ''}`} aria-current={target === 'login' ? 'page' : undefined} onClick={() => navigate(target)}>
              {target === 'login' && <img src={navDetail} alt="" />}
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="history-content login-page__content">
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Đăng nhập tài khoản</p>
        <div className="history-intro login-page__intro">
          <h2>Đăng nhập cổng học tập</h2>
          <p>Sử dụng tài khoản hệ thống để truy cập không gian tri thức cá nhân hóa theo vai trò.</p>
        </div>

        <div className="history-layout login-page__layout">
          <div className="history-main-column login-page__main">
            <SectionPanel title="Đăng nhập tài khoản" className="login-panel">
              <div className="login-panel__grid">
                <form id="login-form" className="login-form" onSubmit={handleLogin}>
                  <label>
                    Email hoặc Tên đăng nhập
                    <input
                      type="text"
                      name="username"
                      autoComplete="username"
                      placeholder="hocsinh1@ptit.edu.vn"
                      value={usernameInput}
                      onChange={e => setUsernameInput(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    Mật khẩu
                    <input
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      value={passwordInput}
                      onChange={e => setPasswordInput(e.target.value)}
                      required
                    />
                  </label>

                  <label className="login-form__remember">
                    <input type="checkbox" name="remember" defaultChecked /> Ghi nhớ đăng nhập trên thiết bị này
                  </label>

                  <div className="login-form__actions">
                    <button className="history-button history-button--solid" type="submit" disabled={loading}>
                      {loading ? 'Đang xác thực...' : 'Đăng nhập'}
                    </button>
                    <button
                      className="login-form__forgot"
                      type="button"
                      onClick={() => setLoginNotice({ text: 'Để đặt lại mật khẩu, vui lòng liên hệ giáo viên phụ trách lớp hoặc quản trị viên.', isError: false })}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  <p className="login-form__signup">
                    Chưa có tài khoản?{' '}
                    <button type="button" onClick={onRegister}>
                      Đăng ký học sinh mới <ArrowRight size={13} />
                    </button>
                  </p>

                  {loginNotice && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 8,
                        fontSize: 13,
                        lineHeight: 1.4,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: loginNotice.isError ? '#fbe6de' : '#e9f5e8',
                        color: loginNotice.isError ? '#96352f' : '#2e6b36',
                        border: `1px solid ${loginNotice.isError ? '#df8e85' : '#a7cba5'}`
                      }}
                    >
                      {loginNotice.isError ? <ShieldAlert size={16} /> : <CheckCircle size={16} />}
                      <span>{loginNotice.text}</span>
                    </div>
                  )}

                  {/* Seeded Accounts Quick Selection */}
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed #d1c7bc' }}>
                    <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: '#7c1c1c' }}>
                      ⚡ Tài khoản mẫu kiểm thử nhanh (Seeded in PostgreSQL):
                    </p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => fillSampleAccount('hocsinh1', 'Password@123')}
                        style={{ padding: '4px 8px', fontSize: 11, borderRadius: 6, border: '1px solid #b84037', background: '#fff', cursor: 'pointer', color: '#7c1c1c' }}
                      >
                        🎓 Học sinh (hocsinh1)
                      </button>
                      <button
                        type="button"
                        onClick={() => fillSampleAccount('giaovien1', 'Password@123')}
                        style={{ padding: '4px 8px', fontSize: 11, borderRadius: 6, border: '1px solid #b84037', background: '#fff', cursor: 'pointer', color: '#7c1c1c' }}
                      >
                        👩‍🏫 Giáo viên (giaovien1)
                      </button>
                      <button
                        type="button"
                        onClick={() => fillSampleAccount('admin', 'Password@123')}
                        style={{ padding: '4px 8px', fontSize: 11, borderRadius: 6, border: '1px solid #b84037', background: '#fff', cursor: 'pointer', color: '#7c1c1c' }}
                      >
                        🛡️ Quản trị viên (admin)
                      </button>
                    </div>
                  </div>
                </form>

                <div className="login-role-guide">
                  <h3>Tài khoản mẫu theo vai trò (Bấm để điền)</h3>
                  <button type="button" onClick={() => fillSampleAccount('hocsinh1', 'Password@123')}>
                    <strong>🎓 Học sinh (hocsinh1)</strong>
                    <span>→ Điền tài khoản • Bản đồ DAG, bài tập thích ứng CAT</span>
                  </button>
                  <button type="button" onClick={() => fillSampleAccount('giaovien1', 'Password@123')}>
                    <strong>👩‍🏫 Giáo viên (giaovien1)</strong>
                    <span>→ Điền tài khoản • Tổng quan lớp, ngân hàng đề IRT</span>
                  </button>
                  <button type="button" onClick={() => fillSampleAccount('admin', 'Password@123')}>
                    <strong>🛡️ Quản trị viên (admin)</strong>
                    <span>→ Điền tài khoản • Quản lý tài khoản, RBAC, Audit Logs</span>
                  </button>
                </div>
              </div>
            </SectionPanel>
          </div>

          <aside className="history-sidebar login-page__sidebar" id="quick-access">
            <SectionPanel title="Truy cập nhanh" className="quick-access">
              <div className="quick-access__links">
                <button onClick={() => onNavigateHome('curriculum')}>Chương trình Lịch sử <ChevronRight size={15} /></button>
                <button type="button" onClick={() => fillSampleAccount('hocsinh1', 'Password@123')}>Cổng học sinh (Điền mẫu) <ChevronRight size={15} /></button>
                <button type="button" onClick={() => fillSampleAccount('giaovien1', 'Password@123')}>Cổng giáo viên (Điền mẫu) <ChevronRight size={15} /></button>
                <button type="button" onClick={() => fillSampleAccount('admin', 'Password@123')}>Cổng quản trị (Điền mẫu) <ChevronRight size={15} /></button>
                <button onClick={() => onNavigateHome('guide')}>Hướng dẫn sử dụng <ChevronRight size={15} /></button>
              </div>
            </SectionPanel>
          </aside>
        </div>
      </main>

      <div className="history-footer-gap" />
      <footer className="history-footer" style={{ '--footer-pattern': `url(${footerPattern})` } as CSSProperties}>
        <div>
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
        </div>
        <div>
          <h3>Hệ Thống Học Tập Thích Ứng Môn Lịch Sử</h3>
          <p>Đồ án Tốt nghiệp CNTT - Học viện Công nghệ Bưu chính Viễn thông (PTIT)</p>
        </div>
      </footer>
    </div>
  );
}
