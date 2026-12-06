import {newPasswordError} from '@adaptive-history/shared-types';
import {useState, type FormEvent} from 'react';
import {createPortal} from 'react-dom';
import {CheckCircle2,KeyRound,Mail,ShieldCheck} from 'lucide-react';
import {apiFetch} from '../services/apiClient';
import useModalDialog from '../useModalDialog';
import './PasswordRecovery.css';

type RecoveryStep = 'identify' | 'verify' | 'complete';

export function PasswordRecovery({onClose}: {onClose: () => void}) {
  const [step, setStep] = useState<RecoveryStep>('identify');
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useModalDialog(true);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      if (step === 'identify') {
        await apiFetch('/api/v1/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({identifier: identifier.trim()}),
        });
        setStep('verify');
      } else if (step === 'verify') {
        const passwordError=newPasswordError(String(data.get('password')||''));if(passwordError)throw new Error(passwordError);
        if (data.get('password') !== data.get('confirm')) throw new Error('Mật khẩu xác nhận chưa khớp.');
        await apiFetch('/api/v1/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            identifier: identifier.trim(),
            otp_code: data.get('otp'),
            new_password: data.get('password'),
            confirm_password: data.get('confirm'),
          }),
        });
        setStep('complete');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thực hiện được. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <dialog ref={dialog} className="password-recovery-backdrop"
      aria-labelledby="password-recovery-title"
      aria-describedby="password-recovery-description"
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={event => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section
        className="password-recovery"
      >
        <div className="password-recovery__topline" />
        <button className="password-recovery__close" type="button" onClick={onClose} disabled={busy} aria-label="Đóng hộp đặt lại mật khẩu">
          Đóng
        </button>

        <div className="password-recovery__icon" aria-hidden="true">
          {step === 'complete' ? <CheckCircle2 size={27} /> : step === 'verify' ? <ShieldCheck size={27} /> : <KeyRound size={27} />}
        </div>
        <p className="password-recovery__eyebrow">BẢO MẬT TÀI KHOẢN</p>
        <h2 id="password-recovery-title">{step === 'complete' ? 'Đặt lại thành công' : 'Đặt lại mật khẩu'}</h2>
        <p className="password-recovery__description" id="password-recovery-description">
          {step === 'identify'
            ? 'Nhập thông tin tài khoản để nhận mã xác thực và tạo mật khẩu mới.'
            : step === 'verify'
              ? 'Nhập mã xác thực cùng mật khẩu mới để hoàn tất.'
              : 'Mật khẩu đã được cập nhật. Các thiết bị đăng nhập trước đó đã được đăng xuất.'}
        </p>

        {step !== 'complete' && <div className="password-recovery__steps" aria-label="Tiến trình đặt lại mật khẩu">
          <span className={step === 'identify' ? 'is-active' : 'is-done'}>1. Tài khoản</span>
          <span className="password-recovery__step-line" aria-hidden="true" />
          <span className={step === 'verify' ? 'is-active' : ''}>2. Xác thực</span>
        </div>}

        {error && <p className="password-recovery__error" role="alert">{error}</p>}

        {step === 'complete' ? (
          <button className="password-recovery__primary" type="button" onClick={onClose}>Quay lại đăng nhập</button>
        ) : (
          <form className="password-recovery__form" onSubmit={submit}>
            {step === 'identify' ? (
              <label className="password-recovery__field">
                <span>Email, số điện thoại hoặc tên đăng nhập</span>
                <input
                  autoFocus
                  required
                  value={identifier}
                  onChange={event => setIdentifier(event.target.value)}
                  disabled={busy}
                  autoComplete="username"
                  placeholder="Nhập thông tin tài khoản của bạn"
                />
              </label>
            ) : (
              <>
                <div className="password-recovery__sent" role="status">
                  <Mail size={20} aria-hidden="true" />
                  <p>Nếu thông tin khớp, mã xác thực đã được gửi đến kênh liên hệ đã đăng ký của <strong>{identifier}</strong>. Mã có hiệu lực 15 phút.</p>
                </div>
                <label className="password-recovery__field">
                  <span>Mã xác thực (6 chữ số)</span>
                  <input autoFocus name="otp" required pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Nhập mã OTP" disabled={busy} />
                </label>
                <label className="password-recovery__field">
                  <span>Mật khẩu mới</span>
                  <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" disabled={busy} />
                </label>
                <label className="password-recovery__field">
                  <span>Nhập lại mật khẩu mới</span>
                  <input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="Nhập lại mật khẩu" disabled={busy} />
                </label>
              </>
            )}
            <button className="password-recovery__primary" type="submit" disabled={busy}>
              {busy ? 'Đang xử lý…' : step === 'identify' ? 'Gửi mã xác thực' : 'Cập nhật mật khẩu'}
            </button>
            <button className="password-recovery__back" type="button" disabled={busy} onClick={step === 'identify' ? onClose : () => { setStep('identify'); setError(''); }}>
               {step === 'identify' ? 'Quay lại đăng nhập' : 'Đổi thông tin / gửi lại mã'}
            </button>
          </form>
        )}
      </section>
    </dialog>,
    document.body,
  );
}
