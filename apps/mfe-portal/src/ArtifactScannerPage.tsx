import { useState, useRef, type ChangeEvent, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/ArtifactScannerPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import tank390 from '../../shell/src/assets/figma-home/tank-390.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ScannerProps = Pick<RemoteAppProps, 'onNavigate'>;

type ArtifactSuggestion = {
  name: string;
  year: string;
  location: string;
  summary: string;
};

const suggestedArtifacts: ArtifactSuggestion[] = [
  {
    name: 'Hầm De Castries',
    year: '1954',
    location: 'Điện Biên Phủ',
    summary: 'Sở chỉ huy của tướng De Castries, nơi cờ đỏ sao vàng tung bay lúc 17h30 ngày 07/05/1954.',
  },
  {
    name: 'Pháo cao xạ 37mm',
    year: '1954',
    location: 'Chiến trường Điện Biên Phủ',
    summary: 'Khẩu pháo gắn liền với gương anh dũng hy sinh chèn lưng cứu pháo của anh hùng Tô Vĩnh Diện.',
  },
  {
    name: 'Địa đạo Củ Chi',
    year: '1948–1968',
    location: 'TP. Hồ Chí Minh',
    summary: 'Hệ thống đường ngầm kiên cố, thành đồng kháng chiến bảo vệ căn cứ cách mạng miền Nam.',
  },
  {
    name: 'Tàu không số',
    year: '1961–1975',
    location: 'Đường Hồ Chí Minh trên biển',
    summary: 'Đoàn tàu bí mật vận chuyển hàng vạn tấn vũ khí tiếp tế cho chiến trường miền Nam.',
  },
  {
    name: 'Gậy Trường Sơn',
    year: '1965–1975',
    location: 'Đường mòn Hồ Chí Minh',
    summary: 'Biểu tượng ý chí kiên cường của thanh niên Việt Nam xẻ dọc Trường Sơn đi cứu nước.',
  },
];

const navItems = [
  ['Trang chủ', 'home'],
  ['Bản đồ', 'map'],
  ['Bài học', 'lessons'],
  ['Bài tập', 'cat'],
  ['Gia sư', 'chat'],
  ['Sổ tay', 'notebook'],
];

const quickLinks = [
  ['Bản đồ tri thức', 'map'],
  ['Bài học & CAT', 'lessons'],
  ['Ôn tập 3 phút', 'review'],
  ['Quét ảnh tư liệu', 'scanner'],
  ['Gia sư & nhập vai', 'chat'],
  ['Sổ tay học tập', 'notebook'],
  ['Bài tập & tiến độ', 'cat-result'],
];

export default function ArtifactScannerPage({ onNavigate }: ScannerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentImage, setCurrentImage] = useState<string>(tank390);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [showFullTranscript, setShowFullTranscript] = useState(false);
  const [activeArtifact, setActiveArtifact] = useState({
    title: 'Xe tăng 390',
    date: '30/04/1975 • Dinh Độc Lập',
    description:
      'Xe tăng 390 gắn với sự kiện tiến vào Dinh Độc Lập trong Chiến dịch Hồ Chí Minh, đánh dấu thắng lợi ngày 30/4/1975.',
    meta: 'Niên đại sự kiện: 1975. Địa danh: Sài Gòn, nay là Thành phố Hồ Chí Minh. Chủ đề: Đại thắng mùa Xuân 1975.',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      review: 'review',
      scanner: 'scanner',
      chat: 'chat',
      notebook: 'map',
      profile: 'profile',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      setCurrentImage(imageUrl);
    }
  };

  const selectSuggestion = (item: ArtifactSuggestion) => {
    setActiveArtifact({
      title: item.name,
      date: `${item.year} • ${item.location}`,
      description: item.summary,
      meta: `Niên đại sự kiện: ${item.year}. Địa danh: ${item.location}. Hồ sơ số hóa lịch sử.`,
    });
    setSavedToNotebook(false);
  };

  const resetToDefault = () => {
    setCurrentImage(tank390);
    setActiveArtifact({
      title: 'Xe tăng 390',
      date: '30/04/1975 • Dinh Độc Lập',
      description:
        'Xe tăng 390 gắn với sự kiện tiến vào Dinh Độc Lập trong Chiến dịch Hồ Chí Minh, đánh dấu thắng lợi ngày 30/4/1975.',
      meta: 'Niên đại sự kiện: 1975. Địa danh: Sài Gòn, nay là Thành phố Hồ Chí Minh. Chủ đề: Đại thắng mùa Xuân 1975.',
    });
    setSavedToNotebook(false);
  };

  return (
    <div
      className="scanner-page"
      style={{
        '--scanner-paper': `url(${paper})`,
        '--scanner-pattern': `url(${pattern})`,
        '--scanner-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="scanner-masthead">
        <img className="scanner-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="scanner-masthead__motif" src={historyMotif} alt="" />
        <img className="scanner-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="scanner-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Navigation (Đồng nhất hệ thống) ── */}
      <nav className={`scanner-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button
          className="scanner-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="scanner-nav__items">
          {navItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'scanner' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container (Nền giấy tự nhiên) ── */}
      <main className="scanner-content">
        <p className="scanner-breadcrumb">Trang chủ / Cổng học sinh / Quét ảnh • Khám phá hiện vật</p>
        <div className="scanner-heading">
          <h2>Quét ảnh • Khám phá hiện vật</h2>
          <p>Đưa hiện vật hoặc ảnh tư liệu vào khung, chụp và đối chiếu thông tin lịch sử.</p>
        </div>

        <div className="scanner-layout">
          {/* ── Left Column ── */}
          <div className="scanner-main-column">
            {/* ── Panel 1: CAMERA & TẢI ẢNH ── */}
            <section className="scanner-panel scanner-camera-panel">
              <h3 className="scanner-panel__title">CAMERA &amp; TẢI ẢNH</h3>
              <div className="scanner-panel__body">
                {/* Viewfinder frame */}
                <div className="scanner-viewfinder">
                  <img
                    className="scanner-preview-img"
                    src={currentImage}
                    alt="Khung hình hiện vật lịch sử"
                  />
                  {/* Focus Box */}
                  <div className="scanner-crop-frame">
                    <span className="scanner-crop-corner top-left" />
                    <span className="scanner-crop-corner top-right" />
                    <span className="scanner-crop-corner bottom-left" />
                    <span className="scanner-crop-corner bottom-right" />
                    <p className="scanner-crop-hint">Đặt hiện vật trong khung • Kéo góc để cắt ảnh</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="scanner-actions">
                  <button
                    className="scanner-button scanner-button--solid"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <span className="rec-dot" aria-hidden="true">●</span> Chụp ảnh
                  </button>
                  <button
                    className="scanner-button scanner-button--outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Tải ảnh lên
                  </button>
                  <button
                    className="scanner-button scanner-button--outline"
                    onClick={() => {
                      /* simulate crop & analyze */
                    }}
                  >
                    Cắt &amp; phân tích ảnh
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                  />
                </div>

                <p className="scanner-format-note">
                  JPG, PNG • Tối đa 10 MB. Tránh ảnh mờ, thiếu sáng hoặc chứa thông tin cá nhân.
                </p>

                {/* Yellow Notice Box */}
                <div className="scanner-alert-box">
                  Trình duyệt sẽ xin quyền sử dụng camera. Chọn "Cho phép" để chụp. Không có camera hoặc đã từ chối? Tải ảnh lên vẫn dùng được đầy đủ.
                </div>
              </div>
            </section>

            {/* ── Panel 2: KẾT QUẢ NHẬN DIỆN ── */}
            <section className="scanner-panel scanner-result-panel">
              <h3 className="scanner-panel__title">KẾT QUẢ NHẬN DIỆN</h3>
              <div className="scanner-panel__body">
                <div className="scanner-result-card">
                  <img
                    className="scanner-result-thumb"
                    src={currentImage}
                    alt={activeArtifact.title}
                  />
                  <div className="scanner-result-info">
                    <h4 className="scanner-result-name">{activeArtifact.title}</h4>
                    <span className="scanner-result-sub">{activeArtifact.date}</span>
                    <p className="scanner-result-desc">{activeArtifact.description}</p>
                    <p className="scanner-result-meta">{activeArtifact.meta}</p>
                    <button
                      className="scanner-button scanner-button--solid scanner-button--lesson"
                      onClick={() => go('lessons')}
                    >
                      Mở bài học liên quan
                    </button>
                  </div>
                </div>

                <div className="scanner-badge-row">
                  <span className="scanner-badge scanner-badge--match">
                    Đã tìm thấy tư liệu liên quan
                  </span>
                </div>

                <p className="scanner-ai-note">Kết quả AI cần đối chiếu với hồ sơ tư liệu đã duyệt.</p>

                <p className="scanner-source-note">
                  Nguồn đối chiếu: hồ sơ hiện vật Bảo tàng Lịch sử Quân sự Việt Nam và tư liệu Dinh Độc Lập. Không suy luận thông tin chưa có trong nguồn.
                </p>
              </div>
            </section>

            {/* ── Panel 3: THUYẾT MINH HIỆN VẬT ── */}
            <section className="scanner-panel scanner-audio-panel">
              <h3 className="scanner-panel__title">THUYẾT MINH HIỆN VẬT</h3>
              <div className="scanner-panel__body">
                {/* Audio player bar */}
                <div className="scanner-player-bar">
                  <button
                    className="scanner-button scanner-button--solid scanner-button--play"
                    onClick={() => setIsPlayingAudio((v) => !v)}
                  >
                    <span aria-hidden="true">{isPlayingAudio ? '⏸' : '▶'}</span>
                    <span>{isPlayingAudio ? 'Tạm dừng' : 'Phát audio'}</span>
                  </button>

                  <div className="scanner-track-wrap">
                    <div className="scanner-track-bar">
                      <div className="scanner-track-progress" style={{ width: isPlayingAudio ? '45%' : '20%' }}>
                        <span className="scanner-track-dot" />
                      </div>
                    </div>
                  </div>

                  <span className="scanner-player-time">00:38 / 03:12</span>
                  <span className="scanner-player-speed">1x</span>
                </div>

                {/* Narration quote */}
                <p className="scanner-quote-text">
                  "Xe tăng 390 là một trong những hiện vật tiêu biểu gắn với ngày 30/4/1975. Hãy đặt hiện vật vào bối cảnh của cuộc tổng tiến công mùa Xuân..."
                </p>

                {showFullTranscript && (
                  <div className="scanner-full-transcript">
                    <p>
                      Đúng 11 giờ 30 phút ngày 30/4/1975, chiếc xe tăng mang số hiệu 390 thuộc Đại đội 4, Tiểu đoàn 1, Lữ đoàn Tăng - Thiết giáp 203 đã húc đổ cổng chính Dinh Độc Lập, đánh dấu thời khắc toàn thắng của Chiến dịch Hồ Chí Minh lịch sử, giải phóng hoàn toàn miền Nam, thống nhất đất nước.
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="scanner-actions">
                  <button
                    className="scanner-button scanner-button--outline"
                    onClick={() => setShowFullTranscript((v) => !v)}
                  >
                    {showFullTranscript ? 'Thu gọn thuyết minh' : 'Xem bản thuyết minh'}
                  </button>
                  <button
                    className="scanner-button scanner-button--outline"
                    onClick={() => setSavedToNotebook(true)}
                  >
                    {savedToNotebook ? '✓ Đã lưu sổ tay' : 'Lưu vào sổ tay'}
                  </button>
                  <button
                    className="scanner-button scanner-button--outline"
                    onClick={resetToDefault}
                  >
                    Quét ảnh khác
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="scanner-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="scanner-panel scanner-account">
              <h3 className="scanner-panel__title">TÀI KHOẢN</h3>
              <div className="scanner-panel__body">
                <strong>Nguyễn Minh Anh</strong>
                <span className="scanner-role-tag">Học sinh</span>
                <span className="scanner-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="scanner-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="scanner-button scanner-button--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: GỢI Ý QUÉT ẢNH */}
            <section className="scanner-panel scanner-suggestions">
              <h3 className="scanner-panel__title">GỢI Ý QUÉT ẢNH</h3>
              <div className="scanner-panel__body">
                <div className="scanner-suggestion-list">
                  {suggestedArtifacts.map((item) => (
                    <button
                      key={item.name}
                      className="scanner-suggestion-item"
                      onClick={() => selectSuggestion(item)}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
                <p className="scanner-suggestion-note">
                  Nếu chưa nhận diện được, thử chụp rõ hơn hoặc tìm kiếm theo tên hiện vật.
                </p>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="scanner-panel scanner-quick-panel">
              <h3 className="scanner-panel__title">TRUY CẬP NHANH</h3>
              <div className="scanner-panel__body scanner-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button key={label} className="scanner-quick-btn" onClick={() => go(tabKey)}>
                    <span>{label}</span>
                    <span className="scanner-quick-arrow" aria-hidden="true">
                      →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <div className="scanner-footer-gap" />
      <footer className="scanner-footer">
        <div className="scanner-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="scanner-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="scanner-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="scanner-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="scanner-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="scanner-footer__disclaimer">Giao diện minh họa cho hoạt động học tập</p>
        </div>
      </footer>
    </div>
  );
}
