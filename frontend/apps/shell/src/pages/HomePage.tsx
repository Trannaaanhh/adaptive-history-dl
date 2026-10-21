import { useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Camera, ChevronRight, Map, Menu, X } from 'lucide-react';
import { SectionPanel } from '../components/SectionPanel';
import './HomePage.css';

import paper from '../assets/figma-home/paper.png';
import pattern from '../assets/figma-home/pattern.png';
import historyMotif from '../assets/figma-home/history-motif.png';
import drum from '../assets/figma-home/drum.png';
import monument from '../assets/figma-home/monument.png';
import dienBienPhu from '../assets/figma-home/dien-bien-phu.png';
import timeline from '../assets/figma-home/timeline.png';
import tank from '../assets/figma-home/tank-390.png';
import footerPattern from '../assets/figma-home/footer-pattern.png';
import navDetail from '../assets/figma-home/nav-detail.svg';

type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';
type HomePageProps = { onOpenPortal: (role: Role) => void; onOpenLogin: () => void };

const navItems = [
  ['Trang chủ', 'home'], ['Chương trình', 'curriculum'], ['Bài nổi bật', 'featured'],
  ['Tư liệu', 'artifacts'], ['Cổng học tập', 'portals'], ['Đăng nhập', 'login'],
] as const;

const articles = [
  ['Kế hoạch Nava 1953', 'Bối cảnh và mục tiêu của kế hoạch quân sự'],
  ['Tây Bắc 1952', 'Mở rộng vùng giải phóng và thế chủ động'],
  ['Hiệp định Genève 1954', 'Một dấu mốc trên con đường hòa bình'],
  ['Chiến dịch Hồ Chí Minh', 'Những ngày cuối của mùa Xuân 1975'],
];

const periods = [
  { year: '1945–1954', events: ['Cách mạng Tháng Tám 1945', 'Toàn quốc kháng chiến 1946', 'Việt Bắc 1947 & Biên Giới 1950', 'Tây Bắc 1952 & Kế hoạch Nava', 'Điện Biên Phủ & Genève 1954'] },
  { year: '1954–1975', events: ['Đồng Khởi & Ấp Bắc', 'Chiến tranh Đặc biệt & Mậu Thân', 'Điện Biên Phủ trên không', 'Paris 1973 & Tây Nguyên 1975', 'Chiến dịch Hồ Chí Minh'] },
];

const artifacts = ['Hầm De Castries • Điện Biên', 'Pháo cao xạ 37mm • Kháng chiến', 'Địa đạo Củ Chi • Thành đồng', 'Tàu không số • Đường Hồ Chí Minh trên biển', 'Gậy Trường Sơn • Hành trình tiếp viện'];

export default function HomePage({ onOpenPortal, onOpenLogin }: HomePageProps) {
  const [modal, setModal] = useState<{ title: string; description: string; login?: boolean } | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [loginMessage, setLoginMessage] = useState('');
  const [imageName, setImageName] = useState('');

  const openInfo = (title: string, description: string) => setModal({ title, description });
  const openLogin = () => { setLoginMessage(''); setModal({ title: 'Đăng nhập cổng học tập', description: 'Đăng nhập theo vai trò được cấp.', login: true }); };
  const handleNav = (target: string) => {
    setMobileNav(false);
    if (target === 'login') { onOpenLogin(); return; }
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const handleLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginMessage('Biểu mẫu giao diện đã được kiểm tra. Đăng nhập chưa kết nối dịch vụ xác thực.');
  };

  return (
    <div className="history-home" id="home" style={{ '--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})` } as CSSProperties}>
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

      <nav className={`history-nav ${mobileNav ? 'is-open' : ''}`} aria-label="Điều hướng chính">
        <button className="history-nav__toggle" onClick={() => setMobileNav(!mobileNav)} aria-expanded={mobileNav} aria-label={mobileNav ? 'Đóng điều hướng' : 'Mở điều hướng'}>
          {mobileNav ? <X /> : <Menu />}<span>Điều hướng</span>
        </button>
        <div className="history-nav__items">
          {navItems.map(([label, target], index) => (
            <button className={`history-nav__item ${index === 0 ? 'is-active' : ''}`} key={target} onClick={() => handleNav(target)}>
              {index === 0 && <img src={navDetail} alt="" />}{label}
            </button>
          ))}
        </div>
      </nav>

      <main className="history-content">
        <p className="history-breadcrumb">Trang chủ / Cổng học tập / Khám phá hành trình Lịch sử Việt Nam</p>
        <div className="history-intro">
          <h2>Khám phá hành trình Lịch sử Việt Nam</h2>
          <p>Học theo năng lực, kết nối sự kiện và tìm hiểu lịch sử qua tư liệu được kiểm chứng.</p>
        </div>

        <div className="history-layout">
          <div className="history-main-column">
            <SectionPanel id="featured" title="Bài học nổi bật" className="featured-panel" >
              <div className="history-feature-grid">
                <article className="history-feature">
                  <img className="history-photo history-photo--feature" src={dienBienPhu} alt="Tư liệu minh họa chiến dịch Điện Biên Phủ" />
                  <h3>Điện Biên Phủ 1954 — bước ngoặt của cuộc kháng chiến</h3>
                  <p>56 ngày đêm chiến đấu, từ 13/03 đến 07/05/1954. Tìm hiểu bối cảnh, diễn biến và ý nghĩa của chiến thắng.</p>
                  <div className="history-actions">
                    <button className="history-button history-button--solid" onClick={() => openInfo('Điện Biên Phủ 1954', 'Tìm hiểu bối cảnh, diễn biến 56 ngày đêm và ý nghĩa của chiến thắng Điện Biên Phủ.')}>Khám phá bài học</button>
                    <button className="history-button history-button--outline" onClick={() => onOpenPortal('STUDENT')}><Map size={18} /> Xem bản đồ tri thức</button>
                  </div>
                </article>
                <div className="history-article-list" aria-label="Bài học liên quan">
                  {articles.map(([title, description]) => <button key={title} className="history-article" onClick={() => openInfo(title, description + '. Nội dung đang được giới thiệu trong giao diện mẫu.') }>
                    <span className="history-tag">Bài học • Lịch sử Việt Nam</span><strong>{title}</strong><span>{description} <ChevronRight size={16} /></span>
                  </button>)}
                </div>
              </div>
            </SectionPanel>

            <SectionPanel id="curriculum" title="Chương trình lịch sử" className="curriculum-panel" >
              <div className="history-feature-grid history-feature-grid--curriculum">
                <div className="history-feature">
                  <img className="history-photo history-photo--feature" src={timeline} alt="Hình minh họa chương trình lịch sử" />
                  <h3>Hai thời kỳ — một dòng chảy lịch sử</h3>
                  <p>Từ Cách mạng Tháng Tám đến Đại thắng mùa Xuân. 16 chủ đề giúp em hiểu mối liên hệ giữa bối cảnh, nguyên nhân và kết quả của mỗi sự kiện.</p>
                  <button className="history-button history-button--outline" onClick={() => openInfo('Chương trình lịch sử', 'Chương trình gồm 2 thời kỳ, 16 chủ đề và các mốc sự kiện từ năm 1945 đến 1975.')}>Xem toàn bộ chương trình <ArrowRight size={17} /></button>
                </div>
                <div className="history-periods">
                  {periods.map((period) => <div key={period.year} className="history-period"><h3>{period.year}</h3><ul>{period.events.map((event) => <li key={event}>{event}</li>)}</ul></div>)}
                  <span className="history-tag history-tag--green">120 câu hỏi kiểm tra mẫu</span>
                </div>
              </div>
            </SectionPanel>

            <SectionPanel id="adaptive" title="Học tập thích ứng" className="adaptive-panel" >
              <div className="history-steps">
                {[
                  ['01', 'Khám phá bản đồ', 'Biết mình đang ở đâu'],
                  ['02', 'Học & kiểm tra CAT', 'Độ khó theo năng lực'],
                  ['03', 'Ôn đúng phần yếu', 'Củng cố trong 3 phút'],
                ].map(([number, title, note]) => <div className="history-step" key={number}><strong>{number}</strong><b>{title}</b><span>{note}</span></div>)}
              </div>
              <p className="history-adaptive-copy">Không học theo một lộ trình cứng nhắc. Bản đồ cá nhân gợi ý bài tiếp theo khi kiến thức tiên quyết đạt từ 60%. Gia sư hỗ trợ theo quyền do giáo viên cấp.</p>
              <div className="history-actions">
                <button className="history-button history-button--solid" onClick={() => onOpenPortal('STUDENT')}>Bắt đầu học tập</button>
                <button className="history-button history-button--outline" onClick={openLogin}>Đăng ký học sinh</button>
              </div>
            </SectionPanel>

            <SectionPanel id="artifacts" title="Tư liệu & dấu ấn lịch sử" className="artifacts-panel" >
              <div className="history-feature-grid">
                <article className="history-feature">
                  <img className="history-photo history-photo--feature" src={tank} alt="Tư liệu về xe tăng 390" />
                  <h3>Xe tăng 390 — dấu ấn ngày 30/4/1975</h3>
                  <p>Khám phá hiện vật, nghe thuyết minh và kết nối với bài học Chiến dịch Hồ Chí Minh. Quét ảnh để tìm tư liệu liên quan.</p>
                  <div className="history-actions">
                    <button className="history-button history-button--solid" onClick={() => openInfo('Xe tăng 390', 'Tư liệu hiện vật gắn với ngày 30/4/1975 và Chiến dịch Hồ Chí Minh.')}>Khám phá tư liệu</button>
                    <label className="history-button history-button--outline history-upload"><Camera size={17} /> Quét ảnh<input type="file" accept="image/*" onChange={(event) => setImageName(event.target.files?.[0]?.name ?? '')} /></label>
                  </div>
                  {imageName && <p className="history-upload-note">Đã chọn ảnh: {imageName} • Tệp chỉ được chọn ở giao diện này.</p>}
                </article>
                <div className="history-library"><h3>Thư viện mở</h3><ul>{artifacts.map((item) => <li key={item}><button onClick={() => openInfo(item.split(' • ')[0], 'Tư liệu tham khảo trong thư viện lịch sử.')}>{item}</button></li>)}</ul><p>Ảnh, audio và video có thông tin nguồn. Nội dung AI luôn đi kèm nguồn kiểm chứng.</p><button className="history-button history-button--outline" onClick={() => openInfo('Thư viện tư liệu', 'Danh mục giới thiệu tư liệu lịch sử; nội dung và nguồn sẽ được mở rộng theo từng bài học.')}>Xem thư viện</button></div>
              </div>
            </SectionPanel>
          </div>

          <aside className="history-sidebar">
            <SectionPanel id="portals" title="Cổng học tập">
              <h3 className="history-side-heading">Chọn không gian của bạn</h3>
              {([
                ['Học sinh', 'Bản đồ • CAT • Gia sư', 'STUDENT'],
                ['Giáo viên', 'Lớp học • Nội dung • Báo cáo', 'TEACHER'],
                ['Quản trị viên', 'Tài khoản • Hệ thống • AI', 'ADMIN'],
              ] as const).map(([role, description, key]) => <div className="history-portal" key={key}><strong>{role}</strong><span>{description}</span><button className="history-button history-button--solid" onClick={() => onOpenPortal(key)}>Vào cổng {role.toLowerCase()}</button></div>)}
              <p className="history-caption">Đăng nhập để tự điều hướng theo vai trò được cấp.</p>
            </SectionPanel>
            <SectionPanel id="sources" title="Nguồn học liệu">
              <h3 className="history-side-heading">Học từ nguồn chuẩn</h3>
              <ul className="history-source-list"><li>Chương trình môn Lịch sử • Bộ GD&amp;ĐT</li><li>SGK Lịch sử đã được giáo viên phê duyệt</li><li>Bảo tàng Lịch sử Quốc gia</li><li>Bảo tàng Chiến thắng Điện Biên Phủ</li></ul>
              <button className="history-button history-button--outline" onClick={() => handleNav('artifacts')}>Xem thư viện</button>
            </SectionPanel>
            <SectionPanel id="people" title="Nhân vật lịch sử">
              <ul className="history-people">{['Hồ Chí Minh', 'Võ Nguyên Giáp', 'Bế Văn Đàn', 'Tô Vĩnh Diện', 'Võ Thị Sáu'].map((person) => <li key={person}><button onClick={() => openInfo(person, 'Tìm hiểu tư liệu lịch sử và thông tin có nguồn kiểm chứng về nhân vật.')}>{person} <ChevronRight size={16} /></button></li>)}</ul>
              <p className="history-caption">Nhập vai là mô phỏng AI, không phải lời nói nguyên bản của nhân vật.</p>
            </SectionPanel>
            <SectionPanel id="guide" title="Hướng dẫn">
              <ul className="history-guide"><li>Tạo tài khoản bằng mã lớp</li><li>Đọc bài và mở tư liệu</li><li>Làm CAT để cập nhật mastery</li><li>Ôn lại bài còn yếu</li><li>Lưu ý hay vào sổ tay</li></ul>
              <button className="history-button history-button--outline" onClick={() => openInfo('Hướng dẫn học tập', 'Chọn cổng theo vai trò, khám phá bài học, mở tư liệu và luyện tập theo chủ đề.')}>Đọc hướng dẫn</button>
            </SectionPanel>
            <SectionPanel title="Chương trình" className="history-program-summary">
              <p>2 thời kỳ</p><p>16 chủ đề</p><p>120 câu hỏi mẫu</p><span>Nội dung cho việc học và dạy Lịch sử Việt Nam.</span>
            </SectionPanel>
          </aside>
        </div>
      </main>

      <div className="history-footer-gap" />
      <footer className="history-footer" style={{ '--footer-pattern': `url(${footerPattern})` } as CSSProperties}>
        <div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p className="history-footer__links"><button onClick={() => openInfo('Hướng dẫn sử dụng', 'Hướng dẫn sử dụng cổng học tập.')}>Hướng dẫn sử dụng</button><span>|</span><button onClick={() => openInfo('Điều khoản', 'Điều khoản sử dụng cổng học tập.')}>Điều khoản</button><span>|</span><button onClick={() => openInfo('Chính sách bảo mật', 'Thông tin chính sách bảo mật của cổng học tập.')}>Chính sách bảo mật</button></p></div>
        <div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p></div>
      </footer>

      {modal && <div className="history-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="history-modal" role="dialog" aria-modal="true" aria-labelledby="history-modal-title"><button className="history-modal__close" onClick={() => setModal(null)} aria-label="Đóng"><X /></button><span className="history-tag">HÀNH TRÌNH LỊCH SỬ VIỆT NAM</span><h2 id="history-modal-title">{modal.title}</h2><p>{modal.description}</p>{modal.login ? <form className="history-login-form" onSubmit={handleLogin}><label>Email<input type="email" required placeholder="ten@truong.edu.vn" /></label><label>Mật khẩu<input type="password" required minLength={6} placeholder="Nhập mật khẩu" /></label><button className="history-button history-button--solid" type="submit">Tiếp tục</button>{loginMessage && <p className="history-login-message" role="status">{loginMessage}</p>}</form> : <button className="history-button history-button--solid" onClick={() => setModal(null)}><BookOpen size={17} /> Đã hiểu</button>}</section></div>}
    </div>
  );
}
