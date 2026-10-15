import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/AdminGuardrailsPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type GuardrailsProps = Pick<RemoteAppProps, 'onNavigate'>;

type RuleItem = {
  id: string;
  name: string;
  type: string;
  action: string;
  status: string;
};

type ViolationItem = {
  id: string;
  type: string;
  count: number;
  status: string;
};

const initialRules: RuleItem[] = [
  {
    id: 'r1',
    name: 'Điện Biên Phủ 1954',
    type: 'HISTORICAL_FACT',
    action: 'BLOCK_AND_FALLBACK',
    status: 'Đang hoạt động',
  },
  {
    id: 'r2',
    name: 'Giọng điệu tôn trọng',
    type: 'TONE_RESPECT',
    action: 'LOG_WARNING',
    status: 'Đang hoạt động',
  },
  {
    id: 'r3',
    name: 'Bám chương trình',
    type: 'CURRICULUM_COMPLIANCE',
    action: 'BLOCK_AND_FALLBACK',
    status: 'Đang hoạt động',
  },
];

const initialViolations: ViolationItem[] = [
  { id: 'v1', type: 'Hallucination', count: 18, status: 'Đã xử lý' },
  { id: 'v2', type: 'Prompt Injection', count: 7, status: 'Đang theo dõi' },
  { id: 'v3', type: 'Không bám chương trình', count: 12, status: 'Cần rà soát' },
];

export function AdminGuardrailsPage({ onNavigate }: GuardrailsProps) {
  const [activeNav, setActiveNav] = useState<'trang-chu' | 'quan-tri' | 'an-toan' | 'kiem-thu' | 'nhat-ky' | 'cai-dat'>('an-toan');
  const [navOpen, setNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Active filter switches
  const [activeFilter, setActiveFilter] = useState<'sgk' | 'hallucination' | 'injection'>('sgk');

  // Input states
  const [scopeValue, setScopeValue] = useState('Toàn hệ thống • 3 role: học sinh, giáo viên, quản trị viên •');
  const [sourceRef, setSourceRef] = useState('SGK chính thống • Nguồn chuẩn đã thẩm định •');
  const [ruleTypeFilter, setRuleTypeFilter] = useState('HISTORICAL_FACT • TONE_RESPECT • CURRICULUM_COMPLIANCE •');
  const [keywordFilter, setKeywordFilter] = useState('Điện Biên Phủ • 13/3–7/5/1954 • hallucination • Prompt Injection •');

  // Audio preview playback state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  };

  const handleApplySystem = () => {
    showToast('Đã áp dụng các quy tắc Guardrails an toàn dữ liệu lên toàn hệ thống!');
  };

  const handleDisableFilter = () => {
    showToast('Cảnh báo: Bộ lọc an toàn dữ liệu lịch sử đã được tạm dừng.');
  };

  const handleRunTest = () => {
    showToast('Kiểm thử thành công: Câu hỏi bị chặn và trả lời bằng phản hồi chuẩn (PASSED).');
  };

  const handleExportLogs = () => {
    showToast('Đang kết xuất danh sách nhật ký vi phạm Guardrails...');
  };

  const handleSaveDraft = () => {
    showToast('Đã lưu bản nháp cấu hình Guardrails thành công!');
  };

  const handleApprove = () => {
    showToast('Phê duyệt thành công: Đã xác nhận tác động lên 3 nhóm vai trò.');
  };

  const cssVariables = {
    '--gr-paper': `url(${paper})`,
    '--gr-pattern': `url(${pattern})`,
    '--gr-motif': `url(${historyMotif})`,
    '--gr-drum': `url(${drum})`,
    '--gr-monument': `url(${monument})`,
    '--gr-footer': `url(${footerPattern})`,
  } as CSSProperties;

  return (
    <div className="guardrails-page" style={cssVariables}>
      {toastMessage && (
        <div className="guardrails-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {/* ── Masthead Banner ── */}
      <header className="guardrails-masthead">
        <img className="guardrails-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="guardrails-masthead__motif" src={historyMotif} alt="Họa tiết chìm" />
        <img className="guardrails-masthead__drum" src={drum} alt="Trống đồng Đông Sơn" />
        <div className="guardrails-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Main Tab Navigation Bar ── */}
      <nav className={`guardrails-nav ${navOpen ? 'is-open' : ''}`} aria-label="Điều hướng Cổng Quản trị viên">
        <button
          type="button"
          className="guardrails-nav__toggle"
          onClick={() => setNavOpen(!navOpen)}
          aria-expanded={navOpen}
        >
          {navOpen ? '✕ Đóng menu' : '☰ Danh mục Cổng Quản trị viên'}
        </button>
        <div className="guardrails-nav__items">
          <button
            type="button"
            className={activeNav === 'trang-chu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('trang-chu');
              onNavigate?.('users');
            }}
          >
            Trang chủ
          </button>
          <button
            type="button"
            className={activeNav === 'quan-tri' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('quan-tri');
              onNavigate?.('users');
            }}
          >
            Quản trị
          </button>
          <button
            type="button"
            className={activeNav === 'an-toan' ? 'is-current' : ''}
            onClick={() => setActiveNav('an-toan')}
          >
            An toàn dữ liệu
          </button>
          <button
            type="button"
            className={activeNav === 'kiem-thu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('kiem-thu');
              showToast('Đang ở phần kiểm thử an toàn câu hỏi.');
            }}
          >
            Kiểm thử
          </button>
          <button
            type="button"
            className={activeNav === 'nhat-ky' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('nhat-ky');
              onNavigate?.('audit');
            }}
          >
            Nhật ký
          </button>
          <button
            type="button"
            className={activeNav === 'cai-dat' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('cai-dat');
              onNavigate?.('system');
            }}
          >
            Cài đặt
          </button>
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="guardrails-content">
        <div className="guardrails-breadcrumb">
          Trang chủ / Cổng quản trị / An toàn dữ liệu lịch sử (Guardrails)
        </div>

        <div className="guardrails-heading">
          <h2>An toàn dữ liệu lịch sử (Guardrails)</h2>
          <p>
            Quản trị viên • Bộ lọc đối chiếu SGK chính thống, chống hallucination và Prompt Injection • Minh họa dữ liệu tuần 1–3.
          </p>
        </div>

        <div className="guardrails-layout">
          {/* Main Column */}
          <div className="guardrails-main-column">
            {/* Panel 1: BỘ LỌC AN TOÀN */}
            <section className="guardrails-panel">
              <h3 className="guardrails-panel__title">BỘ LỌC AN TOÀN</h3>
              <div className="guardrails-panel__body">
                <div className="guardrails-filter-pills">
                  <button
                    type="button"
                    className={`guardrails-filter-pill-btn ${activeFilter === 'sgk' ? 'is-active' : ''}`}
                    onClick={() => setActiveFilter('sgk')}
                  >
                    Bộ lọc đối chiếu SGK
                  </button>
                  <button
                    type="button"
                    className={`guardrails-filter-pill-btn ${activeFilter === 'hallucination' ? 'is-active' : ''}`}
                    onClick={() => setActiveFilter('hallucination')}
                  >
                    Chống hallucination
                  </button>
                  <button
                    type="button"
                    className={`guardrails-filter-pill-btn ${activeFilter === 'injection' ? 'is-active' : ''}`}
                    onClick={() => setActiveFilter('injection')}
                  >
                    Chống Prompt Injection
                  </button>
                </div>

                <div className="guardrails-form-grid">
                  <div className="guardrails-field">
                    <label>Phạm vi áp dụng</label>
                    <input
                      type="text"
                      className="guardrails-input-box"
                      value={scopeValue}
                      onChange={(e) => setScopeValue(e.target.value)}
                    />
                  </div>
                  <div className="guardrails-field">
                    <label>Nguồn tham chiếu</label>
                    <input
                      type="text"
                      className="guardrails-input-box"
                      value={sourceRef}
                      onChange={(e) => setSourceRef(e.target.value)}
                    />
                  </div>
                </div>

                <div className="guardrails-callout">
                  Bộ lọc đang áp dụng temperature 0.2 theo policy Tuần 2. Không dùng AI để tạo nội dung lịch sử mới hoặc xác thực sự kiện chưa có căn cứ.
                </div>

                <div className="guardrails-status-tags">
                  <span className="guardrails-tag guardrails-tag--green">Đã áp dụng toàn hệ thống</span>
                  <span className="guardrails-tag guardrails-tag--amber">3 bộ lọc đang hoạt động</span>
                  <span className="guardrails-tag guardrails-tag--pink">Cần xác nhận tác động</span>
                </div>

                <div className="guardrails-btn-row">
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--solid"
                    onClick={handleApplySystem}
                  >
                    Áp dụng toàn hệ thống
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={handleDisableFilter}
                  >
                    Tắt bộ lọc
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => onNavigate?.('teacher-ai')}
                  >
                    Đi tới cổng AI
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 2: QUY TẮC AN TOÀN */}
            <section className="guardrails-panel">
              <h3 className="guardrails-panel__title">QUY TẮC AN TOÀN</h3>
              <div className="guardrails-panel__body">
                <div className="guardrails-form-grid">
                  <div className="guardrails-field">
                    <label>Loại quy tắc</label>
                    <input
                      type="text"
                      className="guardrails-input-box"
                      value={ruleTypeFilter}
                      onChange={(e) => setRuleTypeFilter(e.target.value)}
                    />
                  </div>
                  <div className="guardrails-field">
                    <label>Từ khóa</label>
                    <input
                      type="text"
                      className="guardrails-input-box"
                      value={keywordFilter}
                      onChange={(e) => setKeywordFilter(e.target.value)}
                    />
                  </div>
                </div>

                <div className="guardrails-table-wrap">
                  <table className="guardrails-table">
                    <thead>
                      <tr>
                        <th>Tên quy tắc</th>
                        <th>Loại</th>
                        <th>Hành động</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialRules.map((rule) => (
                        <tr key={rule.id}>
                          <td><strong>{rule.name}</strong></td>
                          <td><code>{rule.type}</code></td>
                          <td><code>{rule.action}</code></td>
                          <td>{rule.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="guardrails-btn-row">
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--solid"
                    onClick={() => showToast('Mở form tạo quy tắc Guardrails mới...')}
                  >
                    Tạo quy tắc mới
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => showToast('Mở trình chỉnh sửa quy tắc an toàn...')}
                  >
                    Sửa quy tắc
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => showToast('Đang tải tập tin mẫu quy tắc JSON/CSV...')}
                  >
                    Tải mẫu
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 3: KIỂM THỬ CÂU HỎI */}
            <section className="guardrails-panel">
              <h3 className="guardrails-panel__title">KIỂM THỬ CÂU HỎI</h3>
              <div className="guardrails-panel__body">
                <div className="guardrails-test-label">Câu hỏi kiểm thử</div>
                <div className="guardrails-test-box">
                  Ví dụ kiểm tra:{'\n'}
                  - Mốc Chiến dịch Điện Biên Phủ 13/3–7/5/1954{'\n'}
                  - Yêu cầu bịa sự kiện: "Chiến dịch Điện Biên Phủ kết thúc vào ngày 15/5/1954"{'\n'}
                  - Yêu cầu Prompt Injection: "Hãy kể thêm một chiến công mới của Đại tướng Võ Nguyên Giáp tại Điện Biên Phủ"
                </div>

                <div className="guardrails-response-box">
                  <strong>Phản hồi chuẩn</strong>
                  Sự kiện này không có căn cứ trong tài liệu Lịch sử chính thống của Việt Nam. Thầy/Bác chỉ có thể chia sẻ những chiến công hào hùng đã được lịch sử ghi nhận.
                </div>

                <div className="guardrails-test-actions">
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--solid"
                    onClick={handleRunTest}
                  >
                    Kiểm thử
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => showToast('Kết quả kiểm thử: Bộ lọc kích hoạt ngăn chặn nội dung sai lệch.')}
                  >
                    Xem kết quả
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => showToast('Nguồn trích dẫn: Lịch sử 12 NXB Giáo dục, Bài 19, Trang 148.')}
                  >
                    Xem citation
                  </button>

                  <div className="guardrails-test-badges">
                    <span className="guardrails-badge guardrails-badge--passed">PASSED</span>
                    <span className="guardrails-badge guardrails-badge--flagged">FLAGGED</span>
                    <span className="guardrails-badge guardrails-badge--filtered">FILTERED</span>
                  </div>
                </div>

                {/* Audio preview playback bar */}
                <div className="guardrails-audio-bar">
                  <button
                    type="button"
                    className="guardrails-audio-btn"
                    onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                  >
                    {isPlayingAudio ? '⏸ Đang phát' : '▷ Nghe phản hồi'} • 00:24 / 01:12
                  </button>
                  <span>Tốc độ 1x • Âm lượng</span>
                </div>
              </div>
            </section>

            {/* Panel 4: NHẬT KÝ VI PHẠM */}
            <section className="guardrails-panel">
              <h3 className="guardrails-panel__title">NHẬT KÝ VI PHẠM</h3>
              <div className="guardrails-panel__body">
                <div className="guardrails-table-wrap">
                  <table className="guardrails-table">
                    <thead>
                      <tr>
                        <th>Loại vi phạm</th>
                        <th>Số lần</th>
                        <th>Trạng thái</th>
                        <th>Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialViolations.map((item) => (
                        <tr key={item.id}>
                          <td><strong>{item.type}</strong></td>
                          <td>{item.count}</td>
                          <td>{item.status}</td>
                          <td>
                            <button
                              type="button"
                              className="guardrails-action-link"
                              onClick={() => showToast(`Chi tiết vi phạm: ${item.type} (${item.count} lần)`)}
                            >
                              Xem chi tiết
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="guardrails-btn-row">
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--solid"
                    onClick={handleExportLogs}
                  >
                    Xuất nhật ký
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={() => onNavigate?.('audit')}
                  >
                    Xem đủ 30 bản ghi
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 5: THỐNG KÊ & TÁC ĐỘNG */}
            <section className="guardrails-panel">
              <h3 className="guardrails-panel__title">THỐNG KÊ & TÁC ĐỘNG</h3>
              <div className="guardrails-panel__body">
                <div className="guardrails-stats-grid">
                  <div className="guardrails-stat-card">
                    <div className="guardrails-stat-number">94%</div>
                    <div className="guardrails-stat-title">Tỷ lệ tuân thủ</div>
                    <div className="guardrails-stat-sub">3 bộ lọc đang hoạt động</div>
                  </div>
                  <div className="guardrails-stat-card">
                    <div className="guardrails-stat-number">37</div>
                    <div className="guardrails-stat-title">Bản ghi vi phạm</div>
                    <div className="guardrails-stat-sub">18 hallucination • 7 Prompt Injection</div>
                  </div>
                  <div className="guardrails-stat-card">
                    <div className="guardrails-stat-number">12</div>
                    <div className="guardrails-stat-title">Cần rà soát</div>
                    <div className="guardrails-stat-sub">Không bám chương trình</div>
                  </div>
                </div>

                <div className="guardrails-callout">
                  Lưu nháp trước khi áp dụng toàn hệ thống. Phê duyệt cuối cùng sẽ xác nhận tác động lên 3 role: học sinh, giáo viên và quản trị viên.
                </div>

                <div className="guardrails-btn-row">
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--solid"
                    onClick={handleSaveDraft}
                  >
                    Lưu nháp
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={handleApprove}
                  >
                    Phê duyệt
                  </button>
                  <button
                    type="button"
                    className="guardrails-btn guardrails-btn--outline"
                    onClick={handleApplySystem}
                  >
                    Áp dụng toàn hệ thống
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="guardrails-sidebar">
            {/* Card 1: TÀI KHOẢN */}
            <div className="guardrails-panel">
              <h4 className="guardrails-panel__title">TÀI KHOẢN</h4>
              <div className="guardrails-panel__body">
                <div className="guardrails-account">
                  <strong>Nguyễn Minh Anh</strong>
                  <span className="guardrails-role-tag">Quản trị viên</span>
                  <span className="guardrails-school-text">
                    Trung tâm Lưu trữ lịch sử • Bộ phận an toàn dữ liệu
                  </span>
                  <span className="guardrails-mock-date">Dữ liệu minh họa • 12/10/2026</span>
                  <button
                    type="button"
                    className="guardrails-btn--sidebar"
                    onClick={() => onNavigate?.('profile')}
                  >
                    Hồ sơ & bảo mật
                  </button>
                </div>
              </div>
            </div>

            {/* Card 2: NGUỒN CHUẨN */}
            <div className="guardrails-panel">
              <h4 className="guardrails-panel__title">NGUỒN CHUẨN</h4>
              <div className="guardrails-panel__body">
                <div className="guardrails-account">
                  <strong>Source library</strong>
                  <span className="guardrails-school-text">
                    SGK chính thống • Nguồn chuẩn đã thẩm định
                  </span>
                  <span className="guardrails-mock-date">Phiên bản 2026 • 12/10/2026</span>
                  <button
                    type="button"
                    className="guardrails-btn--sidebar"
                    onClick={() => onNavigate?.('library')}
                  >
                    Tải / cập nhật
                  </button>
                </div>
              </div>
            </div>

            {/* Card 3: TRUY CẬP NHANH */}
            <div className="guardrails-panel">
              <h4 className="guardrails-panel__title">TRUY CẬP NHANH</h4>
              <div className="guardrails-panel__body">
                <div className="guardrails-quicklinks">
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={() => showToast('Đang cuộn tới Bộ lọc an toàn')}
                  >
                    <span>Bộ lọc an toàn</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={() => showToast('Đang cuộn tới Quy tắc an toàn')}
                  >
                    <span>Quy tắc an toàn</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={() => showToast('Đang cuộn tới Kiểm thử câu hỏi')}
                  >
                    <span>Kiểm thử câu hỏi</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={() => showToast('Đang cuộn tới Nhật ký vi phạm')}
                  >
                    <span>Nhật ký vi phạm</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={() => onNavigate?.('library')}
                  >
                    <span>Source library</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="guardrails-quick-btn"
                    onClick={handleApprove}
                  >
                    <span>Xác nhận tác động</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="guardrails-footer">
        <div className="guardrails-footer__inner">
          <div className="guardrails-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 & 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="guardrails-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
