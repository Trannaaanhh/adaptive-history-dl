import { useState, useRef, useEffect, type CSSProperties, type FormEvent } from 'react';
import { ChevronRight, Mail, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import type { UserRole } from '@adaptive-history/shared-types';
import { SectionPanel } from '../components/SectionPanel';
import { authApi, tokenStorage } from '../services/apiClient';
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

const navItems = [
  ['Trang chủ', 'home'],
  ['Chương trình', 'curriculum'],
  ['Bài nổi bật', 'featured'],
  ['Tư liệu', 'artifacts'],
  ['Cổng học tập', 'portals'],
  ['Đăng nhập', 'login']
] as const;

export default function RegistrationPage({ onHome, onLogin, onOpenPortal, onNavigateHome }: RegistrationPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  // OTP Modal State
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(60);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer countdown
  useEffect(() => {
    let timer: any;
    if (showOtpModal && countdown > 0) {
      timer = setInterval(() => setCountdown(prev => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [showOtpModal, countdown]);

  const navigate = (target: string) => {
    setMenuOpen(false);
    if (target === 'home') { onHome(); return; }
    if (target === 'login') { onLogin(); return; }
    if (target === 'portals') { onOpenPortal('STUDENT'); return; }
    onNavigateHome(target);
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);

    const form = event.currentTarget;
    const data = new FormData(form);
    const fullName = String(data.get('fullName') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const confirmPassword = String(data.get('confirmPassword') || '');

    if (password !== confirmPassword) {
      setNotice({ text: 'Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.', isError: true });
      return;
    }

    // Tự sinh username từ email nếu người dùng chỉ nhập họ tên
    const username = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');

    setLoading(true);
    try {
      const res = await authApi.register({
        username,
        email,
        password,
        full_name: fullName
      });
      setRegisteredEmail(email);
      setShowOtpModal(true);
      setCountdown(60);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpError(null);
      setNotice({ text: res.message, isError: false });
    } catch (err: any) {
      setNotice({ text: err.message || 'Đăng ký thất bại. Vui lòng thử lại.', isError: true });
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = val.slice(-1);
    setOtpDigits(newDigits);

    // Auto advance focus
    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    const otpCode = otpDigits.join('');
    if (otpCode.length < 6) {
      setOtpError('Vui lòng nhập đủ 6 chữ số mã OTP');
      return;
    }

    setOtpLoading(true);
    setOtpError(null);
    try {
      const tokens = await authApi.verifyEmail({
        email: registeredEmail,
        otp_code: otpCode
      });
      tokenStorage.saveSession(tokens);
      setShowOtpModal(false);
      onOpenPortal('STUDENT');
    } catch (err: any) {
      setOtpError(err.message || 'Mã xác thực không hợp lệ hoặc đã hết hạn.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setOtpLoading(true);
    setOtpError(null);
    try {
      await authApi.resendOtp(registeredEmail);
      setCountdown(60);
      setOtpDigits(['', '', '', '', '', '']);
      setNotice({ text: `Đã gửi lại mã OTP mới tới ${registeredEmail}.`, isError: false });
    } catch (err: any) {
      setOtpError(err.message || 'Không thể gửi lại mã OTP lúc này.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="history-home registration-page" style={{ '--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})` } as CSSProperties}>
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
            <button key={target} className={`history-nav__item ${target === 'login' ? 'is-active' : ''}`} aria-current={target === 'login' ? 'location' : undefined} onClick={() => navigate(target)}>
              {target === 'login' && <img src={navDetail} alt="" />}
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="history-content registration-page__content">
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Tạo tài khoản học sinh</p>
        <div className="history-intro registration-page__intro">
          <h2>Tạo tài khoản học sinh</h2>
          <p>Tham gia lớp học để bắt đầu hành trình Lịch sử cá nhân hóa của riêng em.</p>
        </div>

        <div className="history-layout registration-page__layout">
          <div className="history-main-column registration-page__main">
            <SectionPanel title="Thông tin đăng ký" className="registration-panel">
              <form className="registration-form" onSubmit={handleRegister}>
                <div className="registration-form__fields">
                  <label>
                    Họ và tên*
                    <input name="fullName" placeholder="Nguyễn Văn Hùng" required />
                  </label>
                  <label>
                    Mã lớp*
                    <input name="classCode" defaultValue="ND-12A1-2026" required />
                    <small>Mã lớp do nhà trường / giáo viên cung cấp.</small>
                  </label>
                  <label>
                    Email xác thực (Brevo)*
                    <input name="email" type="email" placeholder="hocsinh@ptit.edu.vn" required />
                    <small>Mã OTP 6 số sẽ được gửi tới email này để kích hoạt.</small>
                  </label>
                  <div className="registration-class-hint">
                    <strong>Thông tin lớp học chuẩn: THPT Nguyễn Du • 12A1</strong>
                    <b>Vai trò: HỌC SINH (Student)</b>
                    <span>Em được tự do khám phá Bản đồ tri thức DAG, làm bài kiểm tra thích ứng CAT, luyện tập 3 phút và hỏi đáp AI Tutor.</span>
                  </div>
                  <label>
                    Mật khẩu*
                    <input name="password" type="password" minLength={6} placeholder="Tối thiểu 6 ký tự" required />
                  </label>
                  <label>
                    Xác nhận mật khẩu*
                    <input name="confirmPassword" type="password" minLength={6} placeholder="Nhập lại mật khẩu" required />
                  </label>
                </div>

                <label className="registration-terms">
                  <input type="checkbox" required defaultChecked /> Tôi đồng ý với Điều khoản sử dụng và Cam kết học tập Lịch sử.
                </label>

                <div className="registration-actions">
                  <button className="history-button history-button--solid" type="submit" disabled={loading}>
                    {loading ? 'Đang gửi mã xác thực...' : 'Tạo tài khoản & Nhận OTP'}
                  </button>
                  <button className="history-button history-button--outline" type="button" onClick={onLogin}>
                    Đã có tài khoản? Đăng nhập
                  </button>
                </div>

                {notice && (
                  <p className={`registration-notice ${notice.isError ? 'is-error' : ''}`} role="status">
                    {notice.text}
                  </p>
                )}
              </form>
            </SectionPanel>

            <SectionPanel title="Quy trình kích hoạt tài khoản" className="registration-next">
              <ol>
                <li>1. Nhận mã OTP 6 chữ số qua Brevo Email</li>
                <li>2. Xác thực và kích hoạt tài khoản</li>
                <li>3. Khám phá Cây tri thức Lịch sử tương tác</li>
              </ol>
              <p>Mã OTP có hiệu lực trong vòng 15 phút. Trong môi trường kiểm thử cục bộ, mã OTP cũng được hiển thị trực tiếp trong server log.</p>
              <div className="registration-next__note">
                Tài khoản đã tạo trước đó? Chọn đăng nhập để tiếp tục lộ trình học tập.
              </div>
            </SectionPanel>
          </div>

          <aside className="history-sidebar registration-page__sidebar">
            <SectionPanel title="Truy cập nhanh" className="quick-access">
              <div className="quick-access__links">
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

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <div className="otp-modal-overlay">
          <div className="otp-modal-card">
            <div className="otp-modal-header">
              <Mail size={36} color="#b84037" style={{ margin: '0 auto 8px', display: 'block' }} />
              <h3>Xác Thực Email (Brevo OTP)</h3>
              <p>Hệ thống đã gửi mã OTP 6 số tới: <strong>{registeredEmail}</strong></p>
            </div>

            <div className="otp-inputs-wrapper">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={el => (otpInputRefs.current[idx] = el)}
                  className="otp-single-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={e => handleOtpChange(idx, e.target.value)}
                  onKeyDown={e => handleOtpKeyDown(idx, e)}
                  autoFocus={idx === 0}
                />
              ))}
            </div>

            {otpError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#96352f', fontSize: 13, justifyContent: 'center' }}>
                <AlertCircle size={15} />
                <span>{otpError}</span>
              </div>
            )}

            <div className="otp-countdown">
              {countdown > 0 ? (
                <span>Mã có hiệu lực trong {countdown}s. Chưa nhận được?</span>
              ) : (
                <span>Mã đã hết thời gian hiệu lực.</span>
              )}{' '}
              <button
                type="button"
                className="otp-resend-btn"
                disabled={countdown > 0 || otpLoading}
                onClick={handleResendOtp}
              >
                Gửi lại mã OTP
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button
                type="button"
                className="history-button history-button--solid"
                style={{ flex: 1, minHeight: 42 }}
                disabled={otpLoading || otpDigits.join('').length < 6}
                onClick={handleVerifyOtp}
              >
                {otpLoading ? 'Đang xác thực...' : 'Xác Nhận & Đăng Nhập'}
              </button>
              <button
                type="button"
                className="history-button history-button--outline"
                style={{ minHeight: 42 }}
                onClick={() => setShowOtpModal(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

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
