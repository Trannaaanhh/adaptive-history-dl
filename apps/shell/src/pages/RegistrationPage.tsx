import { useState, type CSSProperties, type FormEvent } from 'react';
import { ChevronRight, Menu, X } from 'lucide-react';
import type { UserRole } from '@adaptive-history/shared-types';
import { api } from '../auth';
import { SectionPanel } from '../components/SectionPanel';
import './HomePage.css';
import './RegistrationPage.css';

import paper from '../assets/figma-home/paper.png';
import pattern from '../assets/figma-home/pattern.png';
import historyMotif from '../assets/figma-home/history-motif.png';
import drum from '../assets/figma-home/drum.png';
import monument from '../assets/figma-home/monument.png';
import footerPattern from '../assets/figma-home/footer-pattern.png';
import navDetail from '../assets/figma-home/nav-detail.svg';

type RegistrationPageProps = {
  onHome: () => void;
  onLogin: () => void;
  onOpenPortal: (role: UserRole) => void;
  onNavigateHome: (section: string) => void;
};

const navItems = [['Trang chủ', 'home'], ['Chương trình', 'curriculum'], ['Bài nổi bật', 'featured'], ['Tư liệu', 'artifacts'], ['Cổng học tập', 'portals'], ['Đăng nhập', 'login']] as const;

export default function RegistrationPage({ onHome, onLogin, onOpenPortal, onNavigateHome }: RegistrationPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = (target: string) => {
    setMenuOpen(false);
    if (target === 'home') { onHome(); return; }
    if (target === 'login') { onLogin(); return; }
    if (target === 'portals') { onOpenPortal('STUDENT'); return; }
    onNavigateHome(target);
  };
  const register = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError(false);
    const data = new FormData(form);
    if (data.get('password') !== data.get('confirmPassword')) {
      setError(true);
      setNotice('Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.');
      return;
    }
    setBusy(true);
    try {
      const email = String(data.get('email') || '').trim();
      const username = String(data.get('username') || '').trim();
      await api('/auth/register', { method: 'POST', body: JSON.stringify({ full_name: data.get('fullName'), username, email, class_code: data.get('classCode'), password: data.get('password') }) });
      setNotice('Tạo tài khoản thành công. Chọn Đăng nhập để tiếp tục.');
      form.reset();
    } catch (cause) { setError(true); setNotice(cause instanceof Error ? cause.message : 'Không thể tạo tài khoản'); }
    finally { setBusy(false); }
  };

  return (
    <div className="history-home registration-page" style={{ '--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})` } as CSSProperties}>
      <div className="history-home__ornament history-home__ornament--left" aria-hidden="true" /><div className="history-home__ornament history-home__ornament--right" aria-hidden="true" />
      <header className="history-masthead"><img className="history-masthead__statue" src={monument} alt="Tượng đài lịch sử" /><img className="history-masthead__motif" src={historyMotif} alt="" /><img className="history-masthead__drum" src={drum} alt="Họa tiết trống đồng" /><div className="history-masthead__inner"><p className="history-masthead__eyebrow">CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><p className="history-masthead__tagline">Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</p></div></header>
      <nav className={`history-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng chính"><button className="history-nav__toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}>{menuOpen ? <X /> : <Menu />}<span>Điều hướng</span></button><div className="history-nav__items">{navItems.map(([label, target]) => <button key={target} className={`history-nav__item ${target === 'login' ? 'is-active' : ''}`} onClick={() => navigate(target)}>{target === 'login' && <img src={navDetail} alt="" />}{label}</button>)}</div></nav>
      <main className="history-content registration-page__content">
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Tạo tài khoản học sinh</p>
        <div className="history-intro registration-page__intro"><h2>Tạo tài khoản học sinh</h2><p>Tham gia lớp học để bắt đầu hành trình Lịch sử của riêng em.</p></div>
        <div className="history-layout registration-page__layout">
          <div className="history-main-column registration-page__main">
            <SectionPanel title="Thông tin đăng ký" className="registration-panel">
              <form className="registration-form" onSubmit={register}>
                <div className="registration-form__fields">
                  <label>Họ và tên*<input name="fullName" placeholder="Nguyễn Minh Anh" required /></label>
                  <label>Mã lớp*<input name="classCode" placeholder="ND-12A1-2026" required /><small>Nhập mã lớp do giáo viên cung cấp.</small></label>
                  <label>Email*<input name="email" type="email" placeholder="minhanh@nguyendv.edu.vn" required /></label>
                  <label>Tên đăng nhập*<input name="username" minLength={3} maxLength={50} autoComplete="username" placeholder="minhanh" required /></label>
                  <div className="registration-class-hint"><strong>Mã lớp hợp lệ là điều kiện để tạo tài khoản.</strong><b>Vai trò: HỌC SINH</b><span>Em được truy cập bài học, bản đồ tri thức cá nhân, kiểm tra thích ứng và các chức năng hỗ trợ giáo viên cho phép.</span><small>Thông tin lớp sẽ được kiểm tra trước khi tài khoản được tạo.</small></div>
                  <label>Mật khẩu*<input name="password" type="password" minLength={8} placeholder="Ít nhất 8 ký tự" required /><small>Ít nhất 8 ký tự, gồm chữ và số.</small></label>
                  <label>Xác nhận mật khẩu*<input name="confirmPassword" type="password" minLength={8} placeholder="Nhập lại mật khẩu" required /></label>
                </div>
                <label className="registration-terms"><input type="checkbox" required /> Tôi đồng ý với Điều khoản sử dụng và Chính sách bảo mật.</label>
                <div className="registration-actions"><button className="history-button history-button--solid" type="submit" disabled={busy}>{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button><button className="history-button history-button--outline" type="button" onClick={onLogin}>Đã có tài khoản? Đăng nhập</button></div>
                {notice && <p className={`registration-notice ${error ? 'is-error' : ''}`} role={error ? 'alert' : 'status'}>{notice}</p>}
              </form>
            </SectionPanel>
            <SectionPanel title="Sau khi đăng ký" className="registration-next">
              <ol><li>Tạo tài khoản</li><li>Đăng nhập</li><li>Khám phá bản đồ tri thức</li></ol>
              <p>Sau khi tạo tài khoản, em có thể đăng nhập bằng tên đăng nhập hoặc email vừa đăng ký.</p>
              <div className="registration-next__note">Email đã tồn tại? Chọn đăng nhập hoặc khôi phục mật khẩu thay vì tạo tài khoản mới.</div>
            </SectionPanel>
          </div>
          <aside className="history-sidebar registration-page__sidebar"><SectionPanel title="Truy cập nhanh" className="quick-access"><div className="quick-access__links"><button onClick={() => onNavigateHome('curriculum')}>Chương trình Lịch sử <ChevronRight size={15} /></button><button onClick={() => onOpenPortal('STUDENT')}>Cổng học sinh <ChevronRight size={15} /></button><button onClick={() => onOpenPortal('TEACHER')}>Cổng giáo viên <ChevronRight size={15} /></button><button onClick={() => onOpenPortal('ADMIN')}>Cổng quản trị <ChevronRight size={15} /></button><button onClick={() => onNavigateHome('guide')}>Hướng dẫn sử dụng <ChevronRight size={15} /></button></div></SectionPanel></aside>
        </div>
      </main>
      <div className="history-footer-gap" /><footer className="history-footer" style={{ '--footer-pattern': `url(${footerPattern})` } as CSSProperties}><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p className="history-footer__links"><button onClick={() => onNavigateHome('guide')}>Hướng dẫn sử dụng</button><span>|</span><button onClick={() => onNavigateHome('guide')}>Điều khoản</button><span>|</span><button onClick={() => onNavigateHome('guide')}>Chính sách bảo mật</button></p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Giao diện minh họa cho hoạt động học tập</p></div></footer>
    </div>
  );
}
