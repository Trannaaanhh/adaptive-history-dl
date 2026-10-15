import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/TeacherClassOverviewPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type OverviewProps = Pick<RemoteAppProps, 'onNavigate'>;

type HeatmapRow = {
  id: string;
  name: string;
  august: number; // Tháng Tám
  border: number; // Biên Giới
  northwest: number; // Tây Bắc
  nava: number; // Nava
  dienBien: number; // Điện Biên
};

const initialHeatmapData: HeatmapRow[] = [
  { id: 'hs-1', name: 'Nguyễn Minh Anh', august: 92, border: 81, northwest: 68, nava: 52, dienBien: 72 },
  { id: 'hs-2', name: 'Trần Quốc Huy', august: 85, border: 76, northwest: 62, nava: 44, dienBien: 61 },
  { id: 'hs-3', name: 'Phạm Đức Long', august: 75, border: 63, northwest: 55, nava: 39, dienBien: 54 },
  { id: 'hs-4', name: 'Đỗ Thanh An', august: 88, border: 82, northwest: 71, nava: 65, dienBien: 76 },
  { id: 'hs-5', name: 'Bùi Hà My', august: 91, border: 84, northwest: 74, nava: 67, dienBien: 79 },
  { id: 'hs-6', name: 'Lê Ngọc Mai', august: 96, border: 92, northwest: 87, nava: 81, dienBien: 90 },
];

type SupportStudentItem = {
  id: string;
  name: string;
  score: string;
  tier: 'red' | 'yellow';
  diagnosis: string;
  recommendation: string;
};

const supportStudents: SupportStudentItem[] = [
  {
    id: 's1',
    name: 'Nguyễn Minh Anh',
    score: '52% • Đỏ',
    tier: 'red',
    diagnosis: 'Nhầm mục tiêu với kết quả',
    recommendation: 'Ôn 3 phút + CAT',
  },
  {
    id: 's2',
    name: 'Trần Quốc Huy',
    score: '44% • Đỏ',
    tier: 'red',
    diagnosis: 'Chưa rõ hai bước',
    recommendation: 'Sơ đồ và câu dễ',
  },
  {
    id: 's3',
    name: 'Phạm Đức Long',
    score: '39% • Đỏ',
    tier: 'red',
    diagnosis: 'Thiếu bối cảnh năm 1953',
    recommendation: 'Đọc lại bài',
  },
  {
    id: 's4',
    name: 'Đỗ Thanh An',
    score: '65% • Vàng',
    tier: 'yellow',
    diagnosis: 'Liên hệ Đông–Xuân còn yếu',
    recommendation: 'Câu vận dụng vừa',
  },
  {
    id: 's5',
    name: 'Bùi Hà My',
    score: '67% • Vàng',
    tier: 'yellow',
    diagnosis: 'Nhầm thời điểm bước 2',
    recommendation: 'Bảng thời gian',
  },
];

type NavaIssueItem = {
  id: string;
  issue: string;
  count: string;
  action: string;
};

const navaIssues: NavaIssueItem[] = [
  {
    id: 'ni-1',
    issue: 'Nhầm mục tiêu đặt ra và kết quả thực tế',
    count: '18/40',
    action: 'So sánh mục tiêu / kết quả',
  },
  {
    id: 'ni-2',
    issue: 'Chưa phân biệt hai bước triển khai',
    count: '14/40',
    action: 'Sơ đồ mốc 1953–1954',
  },
  {
    id: 'ni-3',
    issue: 'Chưa hiểu tập trung – phân tán quân',
    count: '11/40',
    action: 'Liên hệ Đông–Xuân và Điện Biên',
  },
];

export function TeacherClassOverviewPage({ onNavigate }: OverviewProps) {
  const [activeNav, setActiveNav] = useState<'trang-chu' | 'bao-cao' | 'su-kien' | 'cau-hoi' | 'lop-hoc' | 'tu-lieu'>('bao-cao');
  const [navOpen, setNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [classFilter, setClassFilter] = useState('12A1 • THPT Nguyễn Du •');
  const [timeFilter, setTimeFilter] = useState('05–12/10/2026 •');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  };

  const getScoreClass = (score: number) => {
    if (score >= 80) return 'teacher-overview-heatmap-cell--green';
    if (score >= 60) return 'teacher-overview-heatmap-cell--amber';
    return 'teacher-overview-heatmap-cell--red';
  };

  const handleCellClick = (studentName: string, topic: string, score: number) => {
    showToast(`Học sinh: ${studentName} • Chủ đề: ${topic} (${score}%). Nhấp để xem lỗi và lịch sử CAT.`);
  };

  const handleExportExcel = () => {
    showToast('Đang kết xuất báo cáo Excel tổng quan lớp 12A1...');
  };

  const handleExportPdf = () => {
    showToast('Đang kết xuất tài liệu PDF tổng quan & phân tích năng lực...');
  };

  const handleRefresh = () => {
    showToast('Đã làm mới dữ liệu báo cáo và heatmap thời gian thực!');
  };

  const handleAssignRedYellow = () => {
    showToast('Đang mở 1-Click giao bài tập củng cố Kế hoạch Nava cho 30 học sinh đỏ & vàng...');
    onNavigate?.('classes');
  };

  const cssVariables = {
    '--tc-paper': `url(${paper})`,
    '--tc-pattern': `url(${pattern})`,
    '--tc-motif': `url(${historyMotif})`,
    '--tc-drum': `url(${drum})`,
    '--tc-monument': `url(${monument})`,
    '--tc-footer': `url(${footerPattern})`,
  } as CSSProperties;

  return (
    <div className="teacher-overview-page" style={cssVariables}>
      {toastMessage && (
        <div className="teacher-overview-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {/* ── Masthead Banner ── */}
      <header className="teacher-overview-masthead">
        <img className="teacher-overview-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="teacher-overview-masthead__motif" src={historyMotif} alt="Họa tiết chìm" />
        <img className="teacher-overview-masthead__drum" src={drum} alt="Trống đồng Đông Sơn" />
        <div className="teacher-overview-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Main Tab Navigation Bar ── */}
      <nav className={`teacher-overview-nav ${navOpen ? 'is-open' : ''}`} aria-label="Điều hướng Cổng Giáo viên">
        <button
          type="button"
          className="teacher-overview-nav__toggle"
          onClick={() => setNavOpen(!navOpen)}
          aria-expanded={navOpen}
        >
          {navOpen ? '✕ Đóng menu' : '☰ Danh mục Cổng Giáo viên'}
        </button>
        <div className="teacher-overview-nav__items">
          <button
            type="button"
            className={activeNav === 'trang-chu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('trang-chu');
              onNavigate?.('classes');
            }}
          >
            Trang chủ
          </button>
          <button
            type="button"
            className={activeNav === 'bao-cao' ? 'is-current' : ''}
            onClick={() => setActiveNav('bao-cao')}
          >
            Báo cáo
          </button>
          <button
            type="button"
            className={activeNav === 'su-kien' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('su-kien');
              showToast('Chuyển tới quản lý Cây sự kiện lịch sử (DAG)');
            }}
          >
            Sự kiện
          </button>
          <button
            type="button"
            className={activeNav === 'cau-hoi' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('cau-hoi');
              onNavigate?.('bank');
            }}
          >
            Câu hỏi
          </button>
          <button
            type="button"
            className={activeNav === 'lop-hoc' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('lop-hoc');
              onNavigate?.('classes');
            }}
          >
            Lớp học
          </button>
          <button
            type="button"
            className={activeNav === 'tu-lieu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('tu-lieu');
              onNavigate?.('library');
            }}
          >
            Tư liệu
          </button>
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="teacher-overview-content">
        <div className="teacher-overview-breadcrumb">
          Trang chủ / Cổng giáo viên / Tổng quan lớp & báo cáo học tập
        </div>

        <div className="teacher-overview-heading">
          <h2>Tổng quan lớp & báo cáo học tập</h2>
          <p>
            Lớp 12A1 • 40 học sinh • Chẩn đoán theo chủ đề, không dùng mastery để xếp loại học sinh. Dữ liệu minh họa.
          </p>
        </div>

        <div className="teacher-overview-layout">
          {/* Main Column */}
          <div className="teacher-overview-main-column">
            {/* Panel 1: TỔNG QUAN LỚP */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">TỔNG QUAN LỚP</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-filter-grid">
                  <div className="teacher-overview-field">
                    <label>Lớp học</label>
                    <input
                      type="text"
                      className="teacher-overview-input"
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                    />
                  </div>
                  <div className="teacher-overview-field">
                    <label>Khoảng thời gian</label>
                    <input
                      type="text"
                      className="teacher-overview-input"
                      value={timeFilter}
                      onChange={(e) => setTimeFilter(e.target.value)}
                    />
                  </div>
                </div>

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleExportExcel}
                  >
                    Xuất Excel
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleExportPdf}
                  >
                    Xuất PDF
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleRefresh}
                  >
                    Làm mới báo cáo
                  </button>
                </div>

                <div className="teacher-overview-stats-grid">
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">75%</div>
                    <div className="teacher-overview-stat-title">Hoàn thành bài tuần trước</div>
                    <div className="teacher-overview-stat-sub">30/40 học sinh</div>
                  </div>
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">68%</div>
                    <div className="teacher-overview-stat-title">Mastery trung bình</div>
                    <div className="teacher-overview-stat-sub">Tổng hợp 8 chủ đề</div>
                  </div>
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">+6đ</div>
                    <div className="teacher-overview-stat-title">Tiến bộ tuần</div>
                    <div className="teacher-overview-stat-sub">62% → 68%</div>
                  </div>
                </div>

                <div className="teacher-overview-subhead">Phân bổ năng lực • Kế hoạch Nava</div>
                <div className="teacher-overview-pills">
                  <span className="teacher-overview-pill teacher-overview-pill--green">Xanh ≥80% • 10 HS</span>
                  <span className="teacher-overview-pill teacher-overview-pill--amber">Vàng 60–79% • 16 HS</span>
                  <span className="teacher-overview-pill teacher-overview-pill--red">Đỏ &lt;60% • 14 HS</span>
                </div>

                <p className="teacher-overview-note">
                  30 học sinh đỏ/vàng cần củng cố Nava. Các nhóm thay đổi theo chủ đề và lần CAT mới nhất.
                </p>
              </div>
            </section>

            {/* Panel 2: HEATMAP HỌC SINH × CHỦ ĐỀ */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">HEATMAP HỌC SINH × CHỦ ĐỀ</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-heatmap-wrap">
                  <table className="teacher-overview-heatmap-table">
                    <thead>
                      <tr>
                        <th>Học sinh</th>
                        <th>Tháng Tám</th>
                        <th>Biên Giới</th>
                        <th>Tây Bắc</th>
                        <th>Nava</th>
                        <th>Điện Biên</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialHeatmapData.map((row) => (
                        <tr key={row.id}>
                          <td>{row.name}</td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.august)}`}
                              onClick={() => handleCellClick(row.name, 'Tháng Tám', row.august)}
                            >
                              {row.august}%
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.border)}`}
                              onClick={() => handleCellClick(row.name, 'Biên Giới', row.border)}
                            >
                              {row.border}%
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.northwest)}`}
                              onClick={() => handleCellClick(row.name, 'Tây Bắc', row.northwest)}
                            >
                              {row.northwest}%
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.nava)}`}
                              onClick={() => handleCellClick(row.name, 'Nava', row.nava)}
                            >
                              {row.nava}%
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.dienBien)}`}
                              onClick={() => handleCellClick(row.name, 'Điện Biên', row.dienBien)}
                            >
                              {row.dienBien}%
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend */}
                <div className="teacher-overview-legend">
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#dcfce7', border: '1px solid #86efac' }} />
                    <span>Vững</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#fef9c3', border: '1px solid #fde047' }} />
                    <span>Củng cố</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#fee2e2', border: '1px solid #fca5a5' }} />
                    <span>Cần ôn</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#f3f4f6', border: '1px solid #e5e7eb' }} />
                    <span>Khóa / Chưa đo</span>
                  </div>
                </div>

                <p className="teacher-overview-note">
                  6/40 học sinh minh họa • Chọn ô đỏ xem lỗi và lịch sử CAT của chủ đề.
                </p>
              </div>
            </section>

            {/* Panel 3: HỌC SINH CẦN HỖ TRỢ */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">HỌC SINH CẦN HỖ TRỢ</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-table-wrap">
                  <table className="teacher-overview-table">
                    <thead>
                      <tr>
                        <th>Học sinh</th>
                        <th>Chủ đề Nava</th>
                        <th>Chẩn đoán</th>
                        <th>Gợi ý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supportStudents.map((item) => (
                        <tr key={item.id}>
                          <td><strong>{item.name}</strong></td>
                          <td>
                            <span
                              className={`teacher-overview-pill ${
                                item.tier === 'red'
                                  ? 'teacher-overview-pill--red'
                                  : 'teacher-overview-pill--amber'
                              }`}
                            >
                              {item.score}
                            </span>
                          </td>
                          <td>{item.diagnosis}</td>
                          <td>{item.recommendation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--solid"
                    onClick={handleAssignRedYellow}
                  >
                    Giao bài nhóm đỏ / vàng
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={() => showToast('Hiển thị đầy đủ danh sách 30 học sinh cần hỗ trợ...')}
                  >
                    Xem đủ 30 học sinh
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 4: CHẨN ĐOÁN KẾ HOẠCH NAVA */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">CHẨN ĐOÁN KẾ HOẠCH NAVA</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-table-wrap">
                  <table className="teacher-overview-table">
                    <thead>
                      <tr>
                        <th>Lỗi thường gặp</th>
                        <th>Số HS minh họa</th>
                        <th>Biện pháp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {navaIssues.map((issue) => (
                        <tr key={issue.id}>
                          <td><strong>{issue.issue}</strong></td>
                          <td>{issue.count}</td>
                          <td>{issue.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="teacher-overview-callout">
                  Một học sinh có thể mắc nhiều lỗi. Dùng trợ lý soạn nháp lộ trình 2 tuần, giáo viên duyệt trước khi giao.
                </div>

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={() => onNavigate?.('assistant')}
                  >
                    Mở trợ lý sư phạm
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 5: TIẾN BỘ THEO TUẦN */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">TIẾN BỘ THEO TUẦN</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-chart-box">
                  <div className="teacher-overview-chart-title">Mastery trung bình</div>

                  {/* SVG Line Chart */}
                  <svg
                    className="teacher-overview-chart-svg"
                    viewBox="0 0 650 140"
                    preserveAspectRatio="none"
                    aria-label="Biểu đồ tiến bộ mastery theo tuần"
                  >
                    {/* Grid lines */}
                    <line x1="40" y1="20" x2="610" y2="20" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="55" x2="610" y2="55" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="90" x2="610" y2="90" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="115" x2="610" y2="115" stroke="#e2ded5" strokeWidth="1" />

                    {/* Trend line: 14/09 (48% -> y=88), 21/09 (54% -> y=76), 28/09 (59% -> y=66), 05/10 (62% -> y=60), 12/10 (68% -> y=46) */}
                    <polyline
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="75,88 200,76 330,66 460,60 580,46"
                    />

                    {/* Nodes and Labels */}
                    {/* 14/09 - 48% */}
                    <circle cx="75" cy="88" r="3.5" fill="#c3423f" />
                    <text x="75" y="78" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">48%</text>
                    <text x="75" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">14/09</text>

                    {/* 21/09 - 54% */}
                    <circle cx="200" cy="76" r="3.5" fill="#c3423f" />
                    <text x="200" y="66" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">54%</text>
                    <text x="200" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">21/09</text>

                    {/* 28/09 - 59% */}
                    <circle cx="330" cy="66" r="3.5" fill="#c3423f" />
                    <text x="330" y="56" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">59%</text>
                    <text x="330" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">28/09</text>

                    {/* 05/10 - 62% */}
                    <circle cx="460" cy="60" r="3.5" fill="#c3423f" />
                    <text x="460" y="50" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">62%</text>
                    <text x="460" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">05/10</text>

                    {/* 12/10 - 68% */}
                    <circle cx="580" cy="46" r="3.5" fill="#c3423f" />
                    <text x="580" y="36" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">68%</text>
                    <text x="580" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">12/10</text>
                  </svg>
                </div>

                <p className="teacher-overview-note">
                  Mastery trung bình lớp từ 62% lên 68% trong tuần. Đối chiếu cùng nhóm học sinh và chủ đề trước khi điền giới.
                </p>
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="teacher-overview-sidebar">
            {/* Card: TÀI KHOẢN */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">TÀI KHOẢN</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-account">
                  <strong>Trần Thu Hà</strong>
                  <span className="teacher-overview-role-tag">Giáo viên</span>
                  <span className="teacher-overview-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                  <span className="teacher-overview-mock-date">Dữ liệu minh họa • 12/10/2026</span>
                  <button
                    type="button"
                    className="teacher-overview-btn--sidebar"
                    onClick={() => onNavigate?.('profile')}
                  >
                    Hồ sơ & bảo mật
                  </button>
                </div>
              </div>
            </div>

            {/* Card: ƯU TIÊN TUẦN NÀY */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">ƯU TIÊN TUẦN NÀY</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-priority-name">Kế hoạch Nava</div>
                <div className="teacher-overview-priority-stat">14 đỏ • 16 vàng</div>
                <p className="teacher-overview-priority-desc">
                  Bài ôn mới: 0/30 đã nộp. Hạn 14/10 lúc 21:00.
                </p>
                <button
                  type="button"
                  className="teacher-overview-btn--sidebar"
                  onClick={() => onNavigate?.('classes')}
                >
                  Theo dõi bài giao
                </button>
              </div>
            </div>

            {/* Card: TRUY CẬP NHANH */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">TRUY CẬP NHANH</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-quicklinks">
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => showToast('Đang ở màn hình Tổng quan & báo cáo')}
                  >
                    <span>Tổng quan & báo cáo</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => showToast('Mở Cây sự kiện lịch sử (DAG)...')}
                  >
                    <span>Cây sự kiện</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('bank')}
                  >
                    <span>Ngân hàng câu hỏi</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('assistant')}
                  >
                    <span>Trợ lý sư phạm</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('classes')}
                  >
                    <span>Lớp học & giao bài</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('library')}
                  >
                    <span>Thư viện tư liệu</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="teacher-overview-footer">
        <div className="teacher-overview-footer__inner">
          <div className="teacher-overview-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 & 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="teacher-overview-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default TeacherClassOverviewPage;
