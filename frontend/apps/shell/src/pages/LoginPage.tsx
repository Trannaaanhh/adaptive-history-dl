import {PasswordRecovery} from './PasswordRecovery';
import {HistoryMasthead} from '../components/HistoryChrome';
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
  const [recovery,setRecovery]=useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginNotice, setLoginNotice] = useState<{ text: string; isError: boolean } | null>(() => {
    if (initialNotice) return initialNotice;
    if (targetRole === 'TEACHER') {
      return { text: 'Đăng nhập bằng tài khoản giáo viên.', isError: true };
    }
    if (targetRole === 'ADMIN') {
      return { text: 'Đăng nhập bằng tài khoản quản trị viên.', isError: true };
    }
    return null;
  });
  const [loading, setLoading] = useState(false);

  const [usernameInput,setUsernameInput]=useState('');
  const [passwordInput,setPasswordInput]=useState('');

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
      setLoginNotice({ text: 'Đăng nhập thành công. Đang mở việc cần làm của bạn…', isError: false });

      setTimeout(() => {
        onOpenPortal(tokens.user.role);
      }, 500);
    } catch (err: any) {
      setLoginNotice({ text: err.message || 'Sai tên đăng nhập hoặc mật khẩu.', isError: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="history-home login-page" style={{ '--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})` } as CSSProperties}>
      <div className="history-home__ornament history-home__ornament--left" aria-hidden="true" />
      <div className="history-home__ornament history-home__ornament--right" aria-hidden="true" />

      <HistoryMasthead/>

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
        <p className="history-breadcrumb">Trang chủ / Đăng nhập</p>

        <div className="history-layout login-page__layout">
          <div className="history-main-column login-page__main">
            <SectionPanel title="Đăng nhập" className="login-panel">
              <div className="login-panel__grid">
                <form id="login-form" className="login-form" onSubmit={handleLogin}>
                  <label>
                    Email hoặc tên đăng nhập
                    <input
                      type="text"
                      name="username"
                      autoComplete="username"
                      placeholder="Nhập email hoặc tên đăng nhập"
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



                  <div className="login-form__actions">
                    <button className="history-button history-button--solid" type="submit" disabled={loading}>
                      {loading ? 'Đang xác thực...' : 'Đăng nhập'}
                    </button>
                    <button
                      className="login-form__forgot"
                      type="button"
                      onClick={() => setRecovery(true)}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  <p className="login-form__signup">
                    Chưa có tài khoản?{' '}
                    <button type="button" onClick={onRegister}>
                      Đăng ký <ArrowRight size={13} />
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

                </form>
                {recovery&&<PasswordRecovery onClose={()=>setRecovery(false)}/>}
                <nav className="login-quick-links" aria-label="Liên kết hỗ trợ"><button type="button" onClick={()=>onNavigateHome('curriculum')}>Chương trình Lịch sử <ChevronRight size={14}/></button><button type="button" onClick={()=>onNavigateHome('guide')}>Hướng dẫn sử dụng <ChevronRight size={14}/></button></nav>
              </div>
            </SectionPanel>
          </div>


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

