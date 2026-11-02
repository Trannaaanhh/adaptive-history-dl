import {HistoryMasthead} from '../components/HistoryChrome';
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
  const [requestedRole,setRequestedRole]=useState<'STUDENT'|'TEACHER'|'PARENT'>('STUDENT');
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

    const username=String(data.get('username')||'').trim();

    setLoading(true);
    try {
      const res = await authApi.register({
        username,
        ...(email.includes('@')?{email}:{phone_number:email}),
        password,
        full_name: fullName,
        requested_role: requestedRole, school_name:String(data.get("school_name")||""),introduction:String(data.get("introduction")||"")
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
        identifier: registeredEmail,
        otp_code: otpCode
      });
      tokenStorage.saveSession(tokens);
      setShowOtpModal(false);
      onOpenPortal(tokenStorage.getUser()?.role||'STUDENT');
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
      
      <HistoryMasthead/>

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
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Tạo tài khoản học tập</p>
        <div className="history-intro registration-page__intro">
          <h2>Tạo tài khoản học tập</h2>
          <p>Tham gia lớp học để bắt đầu hành trình Lịch sử cá nhân hóa của riêng em.</p>
        </div>

        <div className="history-layout registration-page__layout">
          <div className="history-main-column registration-page__main">
            <SectionPanel title="Thông tin đăng ký" className="registration-panel">
              <form className="registration-form" onSubmit={handleRegister}>
                <label>Bạn đăng ký để<select name="requested_role" value={requestedRole} onChange={e=>setRequestedRole(e.target.value as "STUDENT"|"TEACHER"|"PARENT")}><option value="STUDENT">Học sinh — tham gia lớp và tự học</option><option value="TEACHER">Giáo viên — gửi yêu cầu nhà trường cấp quyền</option><option value="PARENT">Phụ huynh — theo dõi con sau khi GVCN xác minh</option></select></label>{requestedRole==="TEACHER"&&<><label>Trường công tác (khai báo sau cũng được)<input name="school_name" minLength={2} maxLength={200}/></label><label>Thông tin để nhà trường xác minh<textarea name="introduction" maxLength={2000}/></label><p>Xác thực email xong, bạn vẫn cần chờ quản trị viên duyệt quyền giáo viên.</p></>}<div className="registration-form__fields">
                  <label>
                    Họ và tên*
                    <input name="fullName" placeholder="Nhập họ và tên của bạn" required />
                  </label>
                  <label>Tên đăng nhập*<input name="username" required minLength={3} maxLength={50} pattern="[A-Za-z0-9_]+" placeholder="Từ 3 ký tự: chữ, số, dấu gạch dưới"/></label>
                  <label>
                    Email hoặc số điện thoại*
                    <input name="email" type="text" placeholder="Email hoặc số điện thoại nhận OTP" required />
                    <small>Mã OTP được gửi qua email hoặc SMS theo kênh đăng ký.</small>
                  </label>
                  <div className="registration-class-hint">
                    <strong>{requestedRole==='STUDENT'?'Vào lớp bằng mã do giáo viên cung cấp':requestedRole==='PARENT'?'Liên kết với con bằng mã riêng từ GVCN':'Quyền giáo viên cần được nhà trường xác minh'}</strong>
                    <b>{requestedRole==='STUDENT'?'Vai trò: Học sinh':requestedRole==='PARENT'?'Vai trò: Phụ huynh — chưa được xem dữ liệu con':'Sau xác thực: Chờ xét duyệt quyền giáo viên'}</b>
                    <span>{requestedRole==='STUDENT'?'Sau xác thực email, gửi yêu cầu vào lớp và chờ được chấp nhận. Em vẫn có thể tự học từ học liệu đã duyệt.':requestedRole==='PARENT'?'Sau xác thực email, nhập mã liên kết do GVCN gửi riêng và chờ xác minh.':'Xác thực email không tự cấp quyền giáo viên. Quản trị viên cần kiểm tra thông tin, cấp quyền rồi phân công lớp.'}</span>
                  </div>
                  <label>
                    Mật khẩu*
                    <input name="password" type="password" minLength={8} placeholder="Tối thiểu 8 ký tự" required />
                  </label>
                  <label>
                    Xác nhận mật khẩu*
                    <input name="confirmPassword" type="password" minLength={8} placeholder="Nhập lại mật khẩu" required />
                  </label>
                </div>

                <label className="registration-terms">
                  <input type="checkbox" required /> Tôi đồng ý với Điều khoản sử dụng và Cam kết học tập Lịch sử.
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
                <li>1. Nhận mã OTP 6 chữ số qua Email / SMS</li>
                <li>2. Xác thực và kích hoạt tài khoản</li>
                <li>3. Khám phá Cây tri thức Lịch sử tương tác</li>
              </ol>
              <p>Mã OTP có hiệu lực trong vòng 15 phút và được gửi qua kênh liên hệ. Không chia sẻ mã với người khác.</p>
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
              <h3>Xác thực tài khoản bằng OTP</h3>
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

