import { useState, type CSSProperties, type FormEvent } from 'react';
import { tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import './css/ProfileSecurityPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ProfileSecurityProps = Pick<RemoteAppProps, 'onNavigate'>;

export default function ProfileSecurityPage({ onNavigate }: ProfileSecurityProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [sessionMessage, setSessionMessage] = useState('');

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileMessage('Thông tin hồ sơ đã được kiểm tra. Lưu thay đổi sẽ khả dụng khi dịch vụ tài khoản được kết nối.');
  };
  const changePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get('newPassword') !== data.get('confirmPassword')) {
      setPasswordMessage('Mật khẩu mới và phần xác nhận chưa khớp.');
      return;
    }
    setPasswordMessage('Mật khẩu đã được kiểm tra ở giao diện; thao tác đổi mật khẩu chưa kết nối dịch vụ xác thực.');
  };
  const jump = (tab: string) => {
    const routes: Record<string, string> = { home: 'map', lessons: 'map', review: 'cat', notebook: 'map' };
    onNavigate?.(routes[tab] ?? tab);
  };

  const currentUser = tokenStorage.getUser();
  const initials = currentUser?.full_name 
    ? currentUser.full_name.trim().split(/\s+/).map((n: string) => n[0]).slice(-2).join('').toUpperCase()
    : 'HS';

  return (
    <div className="profile-page" style={{ '--profile-paper': `url(${paper})`, '--profile-pattern': `url(${pattern})`, '--profile-footer': `url(${footerPattern})` } as CSSProperties}>
      <header className="profile-masthead">
        <img className="profile-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="profile-masthead__motif" src={historyMotif} alt="" />
        <img className="profile-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="profile-masthead__inner"><p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span></div>
      </header>
      <PortalNavBar activeTab="profile" onNavigate={jump} />

      <main className="profile-content">
        <p className="profile-breadcrumb">Trang chủ / Cổng học sinh / Hồ sơ cá nhân &amp; bảo mật</p>
        <div className="profile-intro"><h2>Hồ sơ cá nhân &amp; bảo mật</h2><p>Quản lý thông tin, mật khẩu và các phiên đăng nhập của bạn.</p></div>
        <div className="profile-layout">
          <div className="profile-main-column">
            <section id="password-security" className="profile-panel">
              <h3 className="profile-panel__title">Thông tin cá nhân</h3>
              <div className="profile-panel__body profile-personal">
                <div className="profile-avatar-block"><div className="profile-avatar">{initials}</div><button type="button" onClick={() => setProfileMessage('Chọn ảnh đại diện sẽ được mở khi chức năng tải ảnh hồ sơ được triển khai.')}>Đổi ảnh đại diện</button><strong>{currentUser?.role === 'TEACHER' ? 'Giáo viên' : currentUser?.role === 'ADMIN' ? 'Quản trị viên' : 'Học sinh'}</strong><span>Vai trò và lớp học do giáo viên xác nhận.</span></div>
                <form className="profile-form" onSubmit={saveProfile}>
                  <div className="profile-fields"><label>Họ và tên<input name="fullName" defaultValue={currentUser?.full_name || 'Học sinh'} required /></label><label>Email<input name="email" type="email" defaultValue={currentUser?.email || ''} required /></label><label>Lớp<input name="className" defaultValue="12A1" required /></label><label>Trường<input name="school" defaultValue="THPT Chuyên / Phổ thông" required /></label></div>
                  <button className="profile-button profile-button--primary" type="submit">Cập nhật hồ sơ</button>
                  {profileMessage && <p className="profile-status" role="status">{profileMessage}</p>}
                </form>
              </div>
            </section>

            <section className="profile-panel">
              <h3 className="profile-panel__title">Đổi mật khẩu</h3>
              <form className="profile-panel__body profile-password" onSubmit={changePassword}>
                <div className="profile-fields profile-fields--three"><label>Mật khẩu hiện tại<input type="password" name="currentPassword" autoComplete="current-password" required /></label><label>Mật khẩu mới<input type="password" name="newPassword" autoComplete="new-password" minLength={8} required /></label><label>Xác nhận mật khẩu mới<input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} required /></label></div>
                <p>Dùng ít nhất 8 ký tự, kết hợp chữ, số và ký hiệu để mật khẩu đủ mạnh.</p>
                <button className="profile-button profile-button--primary" type="submit">Đổi mật khẩu</button>
                {passwordMessage && <p className="profile-status" role="status">{passwordMessage}</p>}
              </form>
            </section>

            <section className="profile-panel profile-sessions">
              <h3 className="profile-panel__title">Thiết bị &amp; phiên đăng nhập</h3>
              <div className="profile-panel__body">
                <div className="session-table-wrap"><table className="session-table"><thead><tr><th>Thiết bị</th><th>Lần hoạt động</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
                  <tr><td><strong>Chrome • Windows</strong><small>Hà Nội, Việt Nam</small></td><td>Phiên hiện tại</td><td><span className="session-current">Đang hoạt động</span></td><td>Đang sử dụng</td></tr>
                </tbody></table></div>
                <div className="profile-session-actions"><button className="profile-button profile-button--outline" onClick={() => setSessionMessage('Các phiên khác sẽ được đăng xuất khi dịch vụ bảo mật được kết nối.')}><span aria-hidden="true">↗</span> Đăng xuất các phiên khác</button><button className="profile-button profile-button--outline" onClick={() => setSessionMessage('Đã yêu cầu đăng xuất toàn bộ phiên trên giao diện mẫu.')}><span aria-hidden="true">↗</span> Đăng xuất tất cả</button></div>
                {sessionMessage && <p className="profile-status" role="status">{sessionMessage}</p>}
                <p className="profile-security-note">Không nhận ra một thiết bị? Hãy đăng xuất phiên đó và đổi mật khẩu ngay.</p>
              </div>
            </section>
          </div>

          <aside className="profile-sidebar">
            <section className="profile-panel profile-account-card"><h3 className="profile-panel__title">Tài khoản</h3><div className="profile-panel__body"><strong>{currentUser?.full_name || 'Học sinh'}</strong><b>{currentUser?.role === 'TEACHER' ? 'Giáo viên' : currentUser?.role === 'ADMIN' ? 'Quản trị viên' : 'Học sinh'}</b><span>{currentUser?.email || 'Chưa cập nhật email'}</span><small>Tài khoản: Đã kích hoạt</small><button className="profile-button profile-button--outline" onClick={() => document.getElementById('password-security')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Mật khẩu &amp; bảo mật</button></div></section>
            <section className="profile-panel"><h3 className="profile-panel__title">Truy cập nhanh</h3><div className="profile-panel__body profile-quick-links">{[['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'cat'], ['Ôn tập 3 phút', 'review'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Tài liệu & hỗ trợ', 'lessons']].map(([label, tab]) => <button key={tab} onClick={() => jump(tab)}>{label}<span aria-hidden="true">›</span></button>)}</div></section>
          </aside>
        </div>
      </main>
      <div className="profile-footer-gap" />
      <footer className="profile-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p></div></footer>
    </div>
  );
}
