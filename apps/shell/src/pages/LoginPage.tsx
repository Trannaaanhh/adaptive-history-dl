import { useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, ChevronRight, Menu, X } from 'lucide-react';
import type { UserRole } from '@adaptive-history/shared-types';
import { SectionPanel } from '../components/SectionPanel';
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
};

const navItems = [
  ['Trang chủ', 'home'], ['Chương trình', 'curriculum'], ['Bài nổi bật', 'featured'],
  ['Tư liệu', 'artifacts'], ['Cổng học tập', 'portals'], ['Đăng nhập', 'login'],
] as const;

export default function LoginPage({ onHome, onRegister, onOpenPortal, onNavigateHome }: LoginPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginNotice, setLoginNotice] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  const navigate = (target: string) => {
    setMenuOpen(false);
    if (target === 'home') { onHome(); return; }
    if (target === 'login') { document.getElementById('login-form')?.scrollIntoView({ behavior: 'smooth' }); return; }
    if (target === 'portals') { document.getElementById('quick-access')?.scrollIntoView({ behavior: 'smooth' }); return; }
    onNavigateHome(target);
  };

  const submitLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginNotice('Thông tin đã được kiểm tra ở giao diện. Đăng nhập sẽ hoạt động khi dịch vụ xác thực được kết nối.');
  };

  const submitReset = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResetNotice('Yêu cầu đã được kiểm tra ở giao diện. Chức năng gửi liên kết khôi phục chưa kết nối dịch vụ email.');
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
        <button className="history-nav__toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}>{menuOpen ? <X /> : <Menu />}<span>Điều hướng</span></button>
        <div className="history-nav__items">
          {navItems.map(([label, target]) => <button key={target} className={`history-nav__item ${target === 'login' ? 'is-active' : ''}`} onClick={() => navigate(target)}>
            {target === 'login' && <img src={navDetail} alt="" />}{label}
          </button>)}
        </div>
      </nav>

      <main className="history-content login-page__content">
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Đăng nhập hoặc khôi phục tài khoản</p>
        <div className="history-intro login-page__intro">
          <h2>Đăng nhập cổng học tập</h2>
          <p>Một tài khoản, dùng không gian học tập và quyền truy cập của bạn.</p>
        </div>

        <div className="history-layout login-page__layout">
          <div className="history-main-column login-page__main">
            <SectionPanel title="Chào mừng trở lại" className="login-panel" >
              <div className="login-panel__grid">
                <form id="login-form" className="login-form" onSubmit={submitLogin}>
                  <label>Email hoặc tên đăng nhập<input type="text" name="username" autoComplete="username" placeholder="minhanh@nguyendv.edu.vn" required /></label>
                  <label>Mật khẩu<input type="password" name="password" autoComplete="current-password" placeholder="Nhập mật khẩu" required minLength={6} /></label>
                  <p className="login-form__hint">Mật khẩu chưa chính xác. Vui lòng kiểm tra và thử lại.</p>
                  <label className="login-form__remember"><input type="checkbox" name="remember" /> Ghi nhớ đăng nhập trên thiết bị này</label>
                  <div className="login-form__actions"><button className="history-button history-button--solid" type="submit">Đăng nhập</button><button className="login-form__forgot" type="button" onClick={() => document.getElementById('recover-account')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Quên mật khẩu?</button></div>
                  <p className="login-form__signup">Chưa có tài khoản? <button type="button" onClick={onRegister}>Đăng ký học sinh <ArrowRight size={13} /></button></p>
                  <div className="login-notice login-notice--warm">Không chia sẻ mật khẩu hoặc mã khôi phục. Không ghi nhớ đăng nhập trên máy dùng chung.</div>
                  {loginNotice && <p className="login-form__status" role="status">{loginNotice}</p>}
                </form>

                <div className="login-role-guide">
                  <h3>Tự điều hướng theo vai trò</h3>
                  <button onClick={() => onOpenPortal('STUDENT')}><strong>Học sinh</strong><span>→ Bản đồ tri thức cá nhân</span></button>
                  <button onClick={() => onOpenPortal('TEACHER')}><strong>Giáo viên</strong><span>→ Tổng quan lớp &amp; báo cáo</span></button>
                  <button onClick={() => onOpenPortal('ADMIN')}><strong>Quản trị viên</strong><span>→ Giám sát hệ thống</span></button>
                  <p>Sau khi được xác thực tài khoản, hệ thống sẽ tự chuyển tới đúng không gian của bạn.</p>
                  <div className="login-notice login-notice--warm">Tài khoản giáo viên và quản trị viên cần được cấp bởi nhà trường.</div>
                </div>
              </div>
            </SectionPanel>

            <SectionPanel title="Khôi phục mật khẩu" className="recover-panel">
              <div className="recover-panel__grid">
                <form id="recover-account" className="login-form" onSubmit={submitReset}>
                  <label>Email đã đăng ký<input type="email" name="email" autoComplete="email" placeholder="minhanh@nguyendv.edu.vn" required /></label>
                  <p className="login-form__hint">Liên kết khôi phục sẽ có hiệu lực trong 15 phút.</p>
                  <button className="history-button history-button--solid" type="submit">Gửi liên kết khôi phục</button>
                  {resetNotice && <p className="login-form__status" role="status">{resetNotice}</p>}
                </form>
                <div className="recover-panel__help"><p>Nếu email tồn tại trong hệ thống, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.</p><p>Chưa nhận được email? Kiểm tra thư rác hoặc liên hệ giáo viên phụ trách lớp.</p></div>
              </div>
            </SectionPanel>
          </div>

          <aside className="history-sidebar login-page__sidebar">
            <SectionPanel title="Truy cập nhanh" className="quick-access" >
              <div id="quick-access" className="quick-access__links">
                <button onClick={() => onNavigateHome('curriculum')}>Chương trình Lịch sử <ChevronRight size={15} /></button>
                <button onClick={() => onOpenPortal('STUDENT')}>Cổng học sinh <ChevronRight size={15} /></button>
                <button onClick={() => onOpenPortal('TEACHER')}>Cổng giáo viên <ChevronRight size={15} /></button>
                <button onClick={() => onOpenPortal('ADMIN')}>Cổng quản trị <ChevronRight size={15} /></button>
                <button onClick={() => onNavigateHome('guide')}>Hướng dẫn sử dụng <ChevronRight size={15} /></button>
              </div>
            </SectionPanel>
          </aside>
        </div>
      </main>

      <div className="history-footer-gap" />
      <footer className="history-footer" style={{ '--footer-pattern': `url(${footerPattern})` } as CSSProperties}>
        <div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p className="history-footer__links"><button onClick={() => onNavigateHome('guide')}>Hướng dẫn sử dụng</button><span>|</span><button onClick={() => onNavigateHome('guide')}>Điều khoản</button><span>|</span><button onClick={() => onNavigateHome('guide')}>Chính sách bảo mật</button></p></div>
        <div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Giao diện minh họa cho hoạt động học tập</p></div>
      </footer>
    </div>
  );
}
