import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/TeacherMediaLibraryPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';
import tank390Img from '../../shell/src/assets/figma-home/tank-390.png';
import dienBienPhuImg from '../../shell/src/assets/figma-home/dien-bien-phu.png';

type MediaLibraryProps = Pick<RemoteAppProps, 'onNavigate'>;

type MediaItem = {
  id: string;
  title: string;
  dateLocation: string;
  mediaType: 'Ảnh' | 'Video' | 'Audio';
  era: '1945–1954' | '1954–1975';
  approvalStatus: 'Đã duyệt' | 'Chờ duyệt';
  embeddingStatus: 'Sẵn sàng' | 'Đang xử lý' | 'Lỗi' | 'Chưa xử lý';
  imgSrc?: string;
  description: string;
  facts: string;
  audioDuration: string;
  quoteSnippet: string;
};

const initialMediaList: MediaItem[] = [
  {
    id: 'm1',
    title: 'Xe tăng 390',
    dateLocation: '30/04/1975 • Dinh Độc Lập',
    mediaType: 'Ảnh',
    era: '1954–1975',
    approvalStatus: 'Đã duyệt',
    embeddingStatus: 'Sẵn sàng',
    imgSrc: tank390Img,
    description: 'Xe tăng 390 gắn với sự kiện tiến vào Dinh Độc Lập trong Chiến dịch Hồ Chí Minh, đánh dấu thắng lợi ngày 30/4/1975.',
    facts: 'Niên đại sự kiện: 1975. Địa danh: Sài Gòn, nay là Thành phố Hồ Chí Minh. Chủ đề: Đại thắng mùa Xuân 1975.',
    audioDuration: '00:38 / 03:12',
    quoteSnippet: 'Xe tăng 390 là một trong những hiện vật tiêu biểu gắn với ngày 30/4/1975. Hãy đặt hiện vật vào bối cảnh của cuộc tổng tiến công mùa Xuân...',
  },
  {
    id: 'm2',
    title: 'Hầm De Castries',
    dateLocation: '1954 • Điện Biên Phủ',
    mediaType: 'Ảnh',
    era: '1945–1954',
    approvalStatus: 'Chờ duyệt',
    embeddingStatus: 'Đang xử lý',
    imgSrc: dienBienPhuImg,
    description: 'Sở chỉ huy tập đoàn cứ điểm Điện Biên Phủ nơi tướng De Castries và toàn bộ ban tham mưu Pháp bị bắt sống lúc 17h30 ngày 07/05/1954.',
    facts: 'Niên đại: 1954. Địa danh: Mường Thanh, Điện Biên. Chủ đề: Chiến dịch Điện Biên Phủ.',
    audioDuration: '00:00 / 02:45',
    quoteSnippet: 'Căn hầm kiên cố ngầm dưới lòng đất chứng kiến khoảnh khắc lá cờ Quyết chiến Quyết thắng tung bay trên nóc hầm...',
  },
  {
    id: 'm3',
    title: 'Pháo cao xạ 37mm',
    dateLocation: '1954 • Tô Vĩnh Diện',
    mediaType: 'Ảnh',
    era: '1945–1954',
    approvalStatus: 'Đã duyệt',
    embeddingStatus: 'Lỗi',
    description: 'Khẩu pháo cao xạ 37mm số hiệu 510681 gắn liền với tấm gương anh hùng Tô Vĩnh Diện lấy thân chèn pháo tại dốc Chuối năm 1954.',
    facts: 'Niên đại: 1954. Địa danh: Điện Biên. Chủ đề: Kéo pháo vào trận địa.',
    audioDuration: '00:15 / 02:10',
    quoteSnippet: 'Khẩu pháo đã bắn rơi 3 máy bay địch và bảo vệ an toàn cho bộ đội ta trong các trận đánh then chốt...',
  },
  {
    id: 'm4',
    title: 'Địa đạo Củ Chi',
    dateLocation: '1960–1975 • Củ Chi',
    mediaType: 'Video',
    era: '1954–1975',
    approvalStatus: 'Đã duyệt',
    embeddingStatus: 'Sẵn sàng',
    description: 'Hệ thống công sự ngầm dài hơn 200km trong lòng đất đất thép thành đồng, biểu tượng cho nghệ thuật chiến tranh nhân dân kiên cường.',
    facts: 'Niên đại: 1960–1975. Địa danh: Củ Chi, Sài Gòn. Chủ đề: Vành đai diệt Mỹ.',
    audioDuration: '01:12 / 04:30',
    quoteSnippet: 'Mạng lưới địa đạo gồm nhiều tầng hầm, bệnh xá, kho vũ khí và bếp Hoàng Cầm không khói...',
  },
  {
    id: 'm5',
    title: 'Tàu không số',
    dateLocation: '1972 • Quảng Trị',
    mediaType: 'Ảnh',
    era: '1954–1975',
    approvalStatus: 'Chờ duyệt',
    embeddingStatus: 'Chưa xử lý',
    description: 'Đoàn tàu bí mật vận chuyển vũ khí trên Đường Hồ Chí Minh trên biển, chi viện đắc lực cho chiến trường miền Nam kháng chiến.',
    facts: 'Niên đại: 1961–1975. Địa danh: Bến Tre, Cà Mau, Quảng Trị. Chủ đề: Đường biển chiến lược.',
    audioDuration: '00:00 / 03:05',
    quoteSnippet: 'Hàng ngàn tấn vũ khí, đạn dược đã cập bến an toàn dưới sự mưu trí của những chiến sĩ cảm tử vượt qua vòng vây phong tỏa...',
  },
  {
    id: 'm6',
    title: 'Gậy Trường Sơn',
    dateLocation: '1959–1975 • Đường Trường Sơn',
    mediaType: 'Audio',
    era: '1954–1975',
    approvalStatus: 'Đã duyệt',
    embeddingStatus: 'Sẵn sàng',
    description: 'Biểu tượng ý chí "Xẻ dọc Trường Sơn đi cứu nước", gắn liền với kỷ vật gậy hành quân của người lính trẻ trên con đường huyền thoại.',
    facts: 'Niên đại: 1959–1975. Địa danh: Dãy Trường Sơn. Chủ đề: Đường Hồ Chí Minh.',
    audioDuration: '00:45 / 03:50',
    quoteSnippet: 'Thanh tre mộc mạc khắc lời thề son sắt, cùng bước chân bộ đội tiến về miền Nam giải phóng...',
  },
];

export default function TeacherMediaLibraryPage({ onNavigate }: MediaLibraryProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>('m1');
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [playSpeed, setPlaySpeed] = useState<string>('1x');

  const selectedItem = initialMediaList.find((m) => m.id === selectedId) || initialMediaList[0];

  const teacherNavItems = [
    ['Trang chủ', 'home'],
    ['Báo cáo', 'report'],
    ['Sự kiện', 'dag'],
    ['Câu hỏi', 'bank'],
    ['Lớp học', 'classes'],
    ['Tư liệu', 'library'],
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  const toggleSpeed = () => {
    if (playSpeed === '1x') setPlaySpeed('1.25x');
    else if (playSpeed === '1.25x') setPlaySpeed('1.5x');
    else setPlaySpeed('1x');
  };

  return (
    <div
      className="media-lib-page"
      style={{
        '--ml-paper': `url(${paper})`,
        '--ml-pattern': `url(${pattern})`,
        '--ml-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="media-lib-masthead">
        <img className="media-lib-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="media-lib-masthead__motif" src={historyMotif} alt="" />
        <img className="media-lib-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="media-lib-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Teacher Navigation ── */}
      <nav className={`media-lib-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng giáo viên">
        <button
          className="media-lib-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="media-lib-nav__items">
          {teacherNavItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'library' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="media-lib-content">
        <p className="media-lib-breadcrumb">
          Trang chủ / Cổng quản trị / Thư viện tư liệu
        </p>
        <div className="media-lib-heading">
          <h2>Thư viện tư liệu</h2>
          <p>Quản lý, thẩm định và tái lập chỉ mục cho ảnh, video và audio. Giáo viên đóng góp, quản trị duyệt và học sinh sử dụng ở trang riêng.</p>
        </div>

        {toastMsg && <div className="media-lib-toast">{toastMsg}</div>}

        <div className="media-lib-layout">
          {/* ── Left Column (4 Panels) ── */}
          <div className="media-lib-main-column">
            {/* ── Panel 1: TỔNG QUAN KHO ── */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">TỔNG QUAN KHO</h3>
              <div className="media-lib-panel__body">
                <div className="media-lib-stats-grid">
                  <div className="media-lib-stat-card">
                    <div className="media-lib-stat-number">128</div>
                    <div className="media-lib-stat-title">Tư liệu đã duyệt</div>
                    <div className="media-lib-stat-sub">42 ảnh, 31 video, 55 audio</div>
                  </div>
                  <div className="media-lib-stat-card">
                    <div className="media-lib-stat-number" style={{ color: '#d97706' }}>18</div>
                    <div className="media-lib-stat-title">Chờ thẩm định</div>
                    <div className="media-lib-stat-sub">6 ảnh, 4 video, 8 audio</div>
                  </div>
                  <div className="media-lib-stat-card">
                    <div className="media-lib-stat-number" style={{ color: '#dc2626' }}>12</div>
                    <div className="media-lib-stat-title">Embedding lỗi</div>
                    <div className="media-lib-stat-sub">Cần kiểm tra lại dữ liệu</div>
                  </div>
                </div>

                <div className="media-lib-pills-row">
                  <span className="media-lib-pill media-lib-pill--green">Đã duyệt • 128</span>
                  <span className="media-lib-pill media-lib-pill--amber">Chờ duyệt • 18</span>
                  <span className="media-lib-pill media-lib-pill--red">Embedding lỗi • 12</span>
                </div>

                <p className="media-lib-note">
                  3 vai trò chính: học sinh xem/quét, giáo viên đóng góp/thẩm định, quản trị quản lý kho và chỉ mục.
                </p>
              </div>
            </section>

            {/* ── Panel 2: DANH SÁCH TƯ LIỆU ── */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">DANH SÁCH TƯ LIỆU</h3>
              <div className="media-lib-panel__body">
                <div className="media-lib-table-wrap">
                  <table className="media-lib-table">
                    <thead>
                      <tr>
                        <th style={{ width: '38%' }}>Tư liệu</th>
                        <th style={{ width: '12%' }}>Loại</th>
                        <th style={{ width: '18%' }}>Thời kỳ</th>
                        <th style={{ width: '16%' }}>Tình trạng</th>
                        <th style={{ width: '16%' }}>Embedding</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialMediaList.map((item) => {
                        const isSelected = item.id === selectedId;
                        return (
                          <tr
                            key={item.id}
                            className={isSelected ? 'is-selected' : ''}
                            onClick={() => setSelectedId(item.id)}
                          >
                            <td>
                              <div className="media-lib-item-cell">
                                {item.imgSrc ? (
                                  <img className="media-lib-thumb" src={item.imgSrc} alt={item.title} />
                                ) : (
                                  <div
                                    className={`media-lib-thumb media-lib-thumb--placeholder ${
                                      item.mediaType === 'Audio' ? 'media-lib-thumb--red' : ''
                                    }`}
                                  >
                                    {item.mediaType}
                                  </div>
                                )}
                                <div className="media-lib-item-info">
                                  <strong>{item.title}</strong>
                                  <span>{item.dateLocation}</span>
                                </div>
                              </div>
                            </td>
                            <td>{item.mediaType}</td>
                            <td>{item.era}</td>
                            <td>
                              <span
                                className={`media-lib-status-pill ${
                                  item.approvalStatus === 'Đã duyệt'
                                    ? 'media-lib-status-pill--approved'
                                    : 'media-lib-status-pill--pending'
                                }`}
                              >
                                {item.approvalStatus}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`media-lib-status-pill ${
                                  item.embeddingStatus === 'Sẵn sàng'
                                    ? 'media-lib-status-pill--ready'
                                    : item.embeddingStatus === 'Đang xử lý'
                                    ? 'media-lib-status-pill--processing'
                                    : item.embeddingStatus === 'Lỗi'
                                    ? 'media-lib-status-pill--error'
                                    : 'media-lib-status-pill--unprocessed'
                                }`}
                              >
                                {item.embeddingStatus}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ── Panel 3: TẢI LÊN ĐÓNG GÓP ── */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">TẢI LÊN ĐÓNG GÓP</h3>
              <div className="media-lib-panel__body">
                <div className="media-lib-actions-row">
                  <button
                    className="media-lib-btn media-lib-btn--solid"
                    onClick={() => showToast('Mở cửa sổ tải lên hiện vật / tư liệu đa phương tiện.')}
                  >
                    Tải lên đóng góp
                  </button>
                  <button
                    className="media-lib-btn media-lib-btn--outline"
                    onClick={() => showToast('Mở tài liệu hướng dẫn chuẩn hóa tư liệu số.')}
                  >
                    Xem hướng dẫn
                  </button>
                </div>

                <div className="media-lib-pills-row">
                  <span className="media-lib-pill media-lib-pill--green">Ảnh • Video • Audio</span>
                  <span className="media-lib-pill media-lib-pill--amber">1945–1954 • 1954–1975</span>
                  <span className="media-lib-pill media-lib-pill--red">Chờ thẩm định</span>
                </div>

                <p className="media-lib-note">
                  JPG, PNG, MP4, MP3 • Tối đa 50 MB. Nguồn rõ ràng, không chứa thông tin cá nhân và phù hợp với bài học liên kết.
                </p>

                <div className="media-lib-alert-amber">
                  Tư liệu mới sẽ được tạo bản sao trong CSDL artifact_embeddings và topic_multimedia. Quản trị có thể tái lập chỉ mục khi cần.
                </div>
              </div>
            </section>

            {/* ── Panel 4: CHI TIẾT TƯ LIỆU ── */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">CHI TIẾT TƯ LIỆU</h3>
              <div className="media-lib-panel__body">
                <div className="media-lib-detail-grid">
                  <div>
                    {selectedItem.imgSrc ? (
                      <img
                        className="media-lib-detail-img"
                        src={selectedItem.imgSrc}
                        alt={selectedItem.title}
                      />
                    ) : (
                      <div
                        className="media-lib-detail-img"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#ede6d8',
                          color: '#746a5f',
                          fontWeight: 700,
                        }}
                      >
                        {selectedItem.mediaType}: {selectedItem.title}
                      </div>
                    )}
                  </div>
                  <div className="media-lib-detail-meta">
                    <h4>{selectedItem.title}</h4>
                    <p className="media-lib-detail-date">{selectedItem.dateLocation}</p>
                    <p className="media-lib-detail-desc">{selectedItem.description}</p>
                    <p className="media-lib-detail-facts">{selectedItem.facts}</p>
                    <button
                      className="media-lib-btn media-lib-btn--solid"
                      onClick={() => go('lessons')}
                    >
                      Mở bài học liên quan
                    </button>
                  </div>
                </div>

                {/* Audio player box */}
                <div className="media-lib-audio-box">
                  <button
                    className="media-lib-audio-play-btn"
                    onClick={() => {
                      setIsPlayingAudio(!isPlayingAudio);
                      showToast(isPlayingAudio ? 'Đã tạm dừng âm thanh' : 'Đang phát âm thanh thuyết minh');
                    }}
                  >
                    <span>{isPlayingAudio ? '⏸ Tạm dừng' : '▶ Phát audio'}</span>
                  </button>
                  <span className="media-lib-audio-time">
                    • {isPlayingAudio ? '01:05 / 03:12' : selectedItem.audioDuration}
                  </span>
                  <button className="media-lib-audio-rate" onClick={toggleSpeed}>
                    {playSpeed}
                  </button>
                </div>

                <div className="media-lib-quote">
                  "{selectedItem.quoteSnippet}"
                </div>

                <div className="media-lib-actions-row">
                  <button
                    className="media-lib-btn media-lib-btn--outline"
                    onClick={() => showToast('Hiển thị toàn văn bản thuyết minh chi tiết')}
                  >
                    Xem bản thuyết minh
                  </button>
                  <button
                    className="media-lib-btn media-lib-btn--outline"
                    onClick={() => showToast('✓ Đã lưu tư liệu vào sổ tay học tập cá nhân!')}
                  >
                    Lưu vào sổ tay
                  </button>
                  <button
                    className="media-lib-btn media-lib-btn--outline"
                    onClick={() => go('scanner')}
                  >
                    Quét ảnh khác
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="media-lib-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="media-lib-panel media-lib-account">
              <h3 className="media-lib-panel__title">TÀI KHOẢN</h3>
              <div className="media-lib-panel__body">
                <strong>Trần Thu Hà</strong>
                <span className="media-lib-role-tag">Quản trị viên</span>
                <span className="media-lib-school-text">Quản lý kho • Thẩm định • Chỉ mục</span>
                <small className="media-lib-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="media-lib-btn--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: ƯU TIÊN TUẦN NÀY */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">ƯU TIÊN TUẦN NÀY</h3>
              <div className="media-lib-panel__body">
                <p className="media-lib-priority-name">Quản lý kho</p>
                <p className="media-lib-priority-stats">18 chờ duyệt • 12 lỗi embedding</p>
                <p className="media-lib-priority-desc">
                  3 tư liệu mới cần thẩm định trước 14/10. Chỉ mục sẽ được cập nhật sau khi duyệt.
                </p>
                <button
                  className="media-lib-btn media-lib-btn--outline"
                  style={{ width: '100%' }}
                  onClick={() => showToast('Chuyển tới bảng theo dõi chi tiết kho tư liệu.')}
                >
                  Theo dõi bài giao
                </button>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="media-lib-panel">
              <h3 className="media-lib-panel__title">TRUY CẬP NHANH</h3>
              <div className="media-lib-panel__body">
                <div className="media-lib-quicklinks">
                  <button className="media-lib-quick-btn" onClick={() => go('heatmap')}>
                    <span>Tổng quan &amp; báo cáo</span> <span>→</span>
                  </button>
                  <button className="media-lib-quick-btn" onClick={() => go('dag')}>
                    <span>Cây sự kiện</span> <span>→</span>
                  </button>
                  <button className="media-lib-quick-btn" onClick={() => go('bank')}>
                    <span>Ngân hàng câu hỏi</span> <span>→</span>
                  </button>
                  <button className="media-lib-quick-btn" onClick={() => go('assistant')}>
                    <span>Trợ lý sư phạm</span> <span>→</span>
                  </button>
                  <button className="media-lib-quick-btn" onClick={() => go('classes')}>
                    <span>Lớp học &amp; giao bài</span> <span>→</span>
                  </button>
                  <button className="media-lib-quick-btn is-active" onClick={() => go('library')}>
                    <span>Thư viện tư liệu</span> <span>→</span>
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="media-lib-footer">
        <div className="media-lib-footer__inner">
          <div className="media-lib-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="media-lib-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
