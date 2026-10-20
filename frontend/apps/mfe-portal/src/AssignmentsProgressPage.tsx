import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/AssignmentsProgressPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type AssignmentsProps = Pick<RemoteAppProps, 'onNavigate'>;

type Assignment = {
  id: string;
  name: string;
  deadline: string;
  status: string;
  statusType: 'new' | 'submitted' | 'overdue';
  actionLabel: string;
  actionRoute: string;
};

const initialAssignments: Assignment[] = [
  {
    id: 'a1',
    name: 'Ôn Nava 3 phút + CAT củng cố',
    deadline: '14/10/2026 • 21:00',
    status: 'Chưa làm • Mới giao',
    statusType: 'new',
    actionLabel: 'Làm bài →',
    actionRoute: 'review',
  },
  {
    id: 'a2',
    name: 'Điện Biên Phủ • CAT tuần trước',
    deadline: '11/10/2026 • 21:00',
    status: 'Đã nộp • 4/6 câu đúng',
    statusType: 'submitted',
    actionLabel: 'Xem kết quả →',
    actionRoute: 'cat-result',
  },
  {
    id: 'a3',
    name: 'Tây Bắc 1952 • Củng cố',
    deadline: '10/10/2026 • 21:00',
    status: 'Quá hạn • Chưa nộp',
    statusType: 'overdue',
    actionLabel: 'Làm bài bổ sung →',
    actionRoute: 'lessons',
  },
  {
    id: 'a4',
    name: 'Biên Giới Thu–Đông 1950',
    deadline: '08/10/2026 • 21:00',
    status: 'Đã nộp • Mastery 81%',
    statusType: 'submitted',
    actionLabel: 'Xem kết quả →',
    actionRoute: 'cat-result',
  },
];

type TopicMastery = {
  id: string;
  topic: string;
  mastery: string;
  level: string;
  levelType: 'green' | 'yellow' | 'red' | 'gray';
  nextStep: string;
};

const topicMasteries: TopicMastery[] = [
  { id: 't1', topic: 'Cách mạng Tháng Tám', mastery: '92%', level: 'Xanh • Vững', levelType: 'green', nextStep: 'Đọc lại ghi chú' },
  { id: 't2', topic: 'Toàn quốc kháng chiến', mastery: '88%', level: 'Xanh • Vững', levelType: 'green', nextStep: 'Ôn định kỳ' },
  { id: 't3', topic: 'Việt Bắc Thu–Đông', mastery: '84%', level: 'Xanh • Vững', levelType: 'green', nextStep: 'Ôn định kỳ' },
  { id: 't4', topic: 'Biên Giới Thu–Đông', mastery: '81%', level: 'Xanh • Vững', levelType: 'green', nextStep: 'Ôn định kỳ' },
  { id: 't5', topic: 'Tây Bắc', mastery: '68%', level: 'Vàng • Củng cố', levelType: 'yellow', nextStep: 'Làm bài bổ sung' },
  { id: 't6', topic: 'Kế hoạch Nava', mastery: '52%', level: 'Đỏ • Cần ôn', levelType: 'red', nextStep: 'Ôn 3 phút + CAT' },
  { id: 't7', topic: 'Điện Biên Phủ', mastery: '72%', level: 'Vàng • Củng cố', levelType: 'yellow', nextStep: 'Đọc lại ý nghĩa' },
  { id: 't8', topic: 'Hiệp định Genève', mastery: '—', level: 'Xám • Khóa', levelType: 'gray', nextStep: 'Nava và Điện Biên ≥60%' },
];

const progressChartData = [
  { date: '14/09', value: 48 },
  { date: '21/09', value: 51 },
  { date: '28/09', value: 55 },
  { date: '05/10', value: 58 },
  { date: '12/10', value: 72 },
];

const navItems = [
  ['Trang chủ', 'home'],
  ['Bản đồ', 'map'],
  ['Bài học', 'lessons'],
  ['Bài tập', 'assignments'],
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
  ['Bài tập & tiến độ', 'assignments'],
];

export default function AssignmentsProgressPage({ onNavigate }: AssignmentsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'new' | 'submitted' | 'overdue'>('all');
  const [showRequirementModal, setShowRequirementModal] = useState(false);

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      assignments: 'assignments',
      progress: 'assignments',
      review: 'review',
      scanner: 'scanner',
      chat: 'chat',
      notebook: 'notebook',
      profile: 'profile',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  const filteredAssignments = initialAssignments.filter((a) => {
    if (filterTab === 'all') return true;
    return a.statusType === filterTab;
  });

  return (
    <div
      className="assign-page"
      style={{
        '--assign-paper': `url(${paper})`,
        '--assign-pattern': `url(${pattern})`,
        '--assign-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="assign-masthead">
        <img className="assign-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="assign-masthead__motif" src={historyMotif} alt="" />
        <img className="assign-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="assign-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Navigation ── */}
      <nav className={`assign-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button
          className="assign-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="assign-nav__items">
          {navItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'assignments' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="assign-content">
        <p className="assign-breadcrumb">
          Trang chủ / Cổng học sinh / Bài tập &amp; tiến độ của Minh Anh
        </p>
        <div className="assign-heading">
          <h2>Bài tập &amp; tiến độ của Minh Anh</h2>
          <p>Lớp 12A1 • Theo dõi bài cô Trần Thu Hà giao và bước tiến của riêng em. Dữ liệu minh họa.</p>
        </div>

        <div className="assign-layout">
          {/* ── Left Column ── */}
          <div className="assign-main-column">
            {/* ── Panel 1: BÀI TẬP ĐƯỢC GIAO ── */}
            <section className="assign-panel assign-tasks-panel">
              <h3 className="assign-panel__title">BÀI TẬP ĐƯỢC GIAO</h3>
              <div className="assign-panel__body">
                {/* Filter Tabs */}
                <div className="assign-filter-pills">
                  <button
                    className={`assign-pill ${filterTab === 'all' ? 'is-active' : ''}`}
                    onClick={() => setFilterTab('all')}
                  >
                    Tất cả
                  </button>
                  <button
                    className={`assign-pill ${filterTab === 'new' ? 'is-active' : ''}`}
                    onClick={() => setFilterTab('new')}
                  >
                    Chưa làm
                  </button>
                  <button
                    className={`assign-pill ${filterTab === 'submitted' ? 'is-active' : ''}`}
                    onClick={() => setFilterTab('submitted')}
                  >
                    Đã nộp
                  </button>
                  <button
                    className={`assign-pill ${filterTab === 'overdue' ? 'is-active' : ''}`}
                    onClick={() => setFilterTab('overdue')}
                  >
                    Quá hạn
                  </button>
                </div>

                {/* Table of Tasks */}
                <div className="assign-table-wrap">
                  <table className="assign-table">
                    <thead>
                      <tr>
                        <th>Bài được giao</th>
                        <th>Hạn nộp</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAssignments.map((task) => (
                        <tr key={task.id}>
                          <td className="assign-task-title">
                            <strong>{task.name}</strong>
                          </td>
                          <td className="assign-task-deadline">{task.deadline}</td>
                          <td className="assign-task-status">
                            <span
                              className={`assign-status-text assign-status-text--${task.statusType}`}
                            >
                              {task.status}
                            </span>
                          </td>
                          <td className="assign-task-action">
                            <button
                              className="assign-action-btn"
                              onClick={() => go(task.actionRoute)}
                            >
                              {task.actionLabel}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Amber Priority Note Box */}
                <div className="assign-alert-box">
                  Bài ưu tiên: Ôn Kế hoạch Nava — mastery hiện 52%. Hoàn thành ôn tập rồi làm CAT lại để
                  cập nhật năng lực.
                </div>

                <div className="assign-actions-row">
                  <button
                    className="assign-button assign-button--solid"
                    onClick={() => go('review')}
                  >
                    Làm bài Nava
                  </button>
                  <button
                    className="assign-button assign-button--outline"
                    onClick={() => setShowRequirementModal((v) => !v)}
                  >
                    Xem yêu cầu bài tập
                  </button>
                </div>

                {showRequirementModal && (
                  <div className="assign-modal-card">
                    <strong>Yêu cầu bài tập từ cô Trần Thu Hà:</strong>
                    <p>• Hoàn thành đọc tóm tắt 3 phút về Kế hoạch Nava 1953.</p>
                    <p>• Làm tối thiểu 5 câu trắc nghiệm CAT củng cố kiến thức trước 21:00 ngày 14/10.</p>
                    <p>• Mục tiêu đạt độ thành thạo &ge; 70% để mở khóa bài học Điện Biên Phủ.</p>
                  </div>
                )}

                <p className="assign-footnote">
                  Hạn nộp 14/10 lúc 21:00 • CAT thường 5–7 câu, tối đa 10 • Chatbot tắt trong phiên kiểm tra.
                </p>
              </div>
            </section>

            {/* ── Panel 2: MỨC ĐỘ LÀM CHỦ TỪNG BÀI ── */}
            <section className="assign-panel assign-mastery-panel">
              <h3 className="assign-panel__title">MỨC ĐỘ LÀM CHỦ TỪNG BÀI</h3>
              <div className="assign-panel__body">
                {/* 3 Summary Stat Cards */}
                <div className="assign-stat-cards">
                  <div className="assign-stat-card">
                    <span className="assign-stat-value">4/8</span>
                    <strong className="assign-stat-title">Chủ đề vững</strong>
                    <span className="assign-stat-desc">Thời kỳ 1945–1954</span>
                  </div>
                  <div className="assign-stat-card">
                    <span className="assign-stat-value">72%</span>
                    <strong className="assign-stat-title">Điện Biên Phủ</strong>
                    <span className="assign-stat-desc">+14 điểm sau CAT</span>
                  </div>
                  <div className="assign-stat-card">
                    <span className="assign-stat-value">52%</span>
                    <strong className="assign-stat-title">Kế hoạch Nava</strong>
                    <span className="assign-stat-desc">Cần ôn ưu tiên</span>
                  </div>
                </div>

                {/* Topics Mastery Table */}
                <div className="assign-table-wrap">
                  <table className="assign-table">
                    <thead>
                      <tr>
                        <th>Chủ đề</th>
                        <th>Mastery</th>
                        <th>Mức độ</th>
                        <th>Bước tiếp theo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topicMasteries.map((tm) => (
                        <tr key={tm.id}>
                          <td className="assign-topic-name">
                            <strong>{tm.topic}</strong>
                          </td>
                          <td className="assign-topic-score">{tm.mastery}</td>
                          <td className="assign-topic-level">
                            <span className={`assign-level-tag assign-level-tag--${tm.levelType}`}>
                              {tm.level}
                            </span>
                          </td>
                          <td className="assign-topic-step">{tm.nextStep}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend Pills */}
                <div className="assign-legend-row">
                  <span className="assign-legend-pill assign-legend-pill--green">
                    &ge;80% • Vững
                  </span>
                  <span className="assign-legend-pill assign-legend-pill--yellow">
                    60–79% • Củng cố
                  </span>
                  <span className="assign-legend-pill assign-legend-pill--red">
                    &lt;60% • Cần ôn
                  </span>
                  <span className="assign-legend-pill assign-legend-pill--gray">
                    Khóa
                  </span>
                </div>

                <div className="assign-actions-row">
                  <button
                    className="assign-button assign-button--outline"
                    onClick={() => go('map')}
                  >
                    Mở bản đồ cá nhân
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 3: TIẾN BỘ THEO TUẦN ── */}
            <section className="assign-panel assign-progress-panel">
              <h3 className="assign-panel__title">TIẾN BỘ THEO TUẦN</h3>
              <div className="assign-panel__body">
                <p className="assign-progress-subhead">Điện Biên Phủ • 48% → 72%</p>

                {/* SVG Progress Chart */}
                <div className="assign-chart-container">
                  <svg
                    viewBox="0 0 680 220"
                    className="assign-chart-svg"
                    preserveAspectRatio="none"
                  >
                    {/* Grid lines */}
                    <line x1="40" y1="30" x2="650" y2="30" stroke="#e6dfd5" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="40" y1="80" x2="650" y2="80" stroke="#e6dfd5" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="40" y1="130" x2="650" y2="130" stroke="#e6dfd5" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="40" y1="170" x2="650" y2="170" stroke="#c9c4ba" strokeWidth="1.5" />

                    {/* Polyline: Values 48, 51, 55, 58, 72 */}
                    {/* x coords: 60, 200, 340, 480, 620 */}
                    {/* y mapping: 170 - (val / 100) * 160. 48% -> 93.2, 51% -> 88.4, 55% -> 82, 58% -> 77.2, 72% -> 54.8 */}
                    <polyline
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="60,118 200,108 340,96 480,86 620,40"
                    />

                    {/* Data Points and Value Labels */}
                    <g>
                      <circle cx="60" cy="118" r="5.5" fill="#c3423f" stroke="#ffffff" strokeWidth="2" />
                      <text x="60" y="102" textAnchor="middle" fill="#c3423f" fontSize="13" fontWeight="700">
                        48%
                      </text>
                      <text x="60" y="194" textAnchor="middle" fill="#746a5f" fontSize="12" fontWeight="600">
                        14/09
                      </text>

                      <circle cx="200" cy="108" r="5.5" fill="#c3423f" stroke="#ffffff" strokeWidth="2" />
                      <text x="200" y="92" textAnchor="middle" fill="#c3423f" fontSize="13" fontWeight="700">
                        51%
                      </text>
                      <text x="200" y="194" textAnchor="middle" fill="#746a5f" fontSize="12" fontWeight="600">
                        21/09
                      </text>

                      <circle cx="340" cy="96" r="5.5" fill="#c3423f" stroke="#ffffff" strokeWidth="2" />
                      <text x="340" y="80" textAnchor="middle" fill="#c3423f" fontSize="13" fontWeight="700">
                        55%
                      </text>
                      <text x="340" y="194" textAnchor="middle" fill="#746a5f" fontSize="12" fontWeight="600">
                        28/09
                      </text>

                      <circle cx="480" cy="86" r="5.5" fill="#c3423f" stroke="#ffffff" strokeWidth="2" />
                      <text x="480" y="70" textAnchor="middle" fill="#c3423f" fontSize="13" fontWeight="700">
                        58%
                      </text>
                      <text x="480" y="194" textAnchor="middle" fill="#746a5f" fontSize="12" fontWeight="600">
                        05/10
                      </text>

                      <circle cx="620" cy="40" r="6.5" fill="#c3423f" stroke="#ffffff" strokeWidth="2.5" />
                      <text x="620" y="24" textAnchor="middle" fill="#c3423f" fontSize="14" fontWeight="900">
                        72%
                      </text>
                      <text x="620" y="194" textAnchor="middle" fill="#746a5f" fontSize="12" fontWeight="600">
                        12/10
                      </text>
                    </g>
                  </svg>
                </div>

                <p className="assign-footnote">
                  Tăng 14 điểm ở lần CAT gần nhất: 58% → 72%. Hoàn thành ôn 3/3 chưa tự nâng mastery; cần CAT lại để đo tiến bộ.
                </p>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="assign-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="assign-panel assign-account">
              <h3 className="assign-panel__title">TÀI KHOẢN</h3>
              <div className="assign-panel__body">
                <strong>Nguyễn Minh Anh</strong>
                <span className="assign-role-tag">Học sinh</span>
                <span className="assign-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="assign-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="assign-button assign-button--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: THÔNG BÁO */}
            <section className="assign-panel assign-notice-panel">
              <h3 className="assign-panel__title">THÔNG BÁO</h3>
              <div className="assign-panel__body">
                <span className="assign-notice-tag">Mới • 12/10</span>

                <div className="assign-notice-item">
                  <strong>Cô Hà vừa giao ôn Nava</strong>
                  <p>Hạn 14/10 • 21:00. Dành cho nhóm đỏ/vàng của chủ đề.</p>
                </div>

                <div className="assign-notice-item">
                  <strong>Bài Tây Bắc đã quá hạn</strong>
                  <p>Em có thể làm bổ sung theo hướng dẫn giáo viên.</p>
                </div>

                <div className="assign-notice-item">
                  <strong>Điện Biên Phủ tiến bộ</strong>
                  <p>Mastery tăng 14 điểm sau CAT.</p>
                </div>
              </div>
            </section>

            {/* Card: TUẦN NÀY */}
            <section className="assign-panel assign-week-panel">
              <h3 className="assign-panel__title">TUẦN NÀY</h3>
              <div className="assign-panel__body">
                <p className="assign-week-instruction">
                  Ưu tiên một chủ đề yếu trước khi mở nhánh mới.
                </p>
                <button
                  className="assign-button assign-button--outline"
                  onClick={() => go('review')}
                >
                  Ôn Nava 3 phút
                </button>
                <small className="assign-week-disclaimer">
                  Thông tin chỉ thuộc hồ sơ cá nhân của em.
                </small>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="assign-panel assign-quick-panel">
              <h3 className="assign-panel__title">TRUY CẬP NHANH</h3>
              <div className="assign-panel__body assign-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button
                    key={label}
                    className="assign-quick-btn"
                    onClick={() => go(tabKey)}
                  >
                    <span>{label}</span>
                    <span className="assign-quick-arrow" aria-hidden="true">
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
      <div className="assign-footer-gap" />
      <footer className="assign-footer">
        <div className="assign-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="assign-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="assign-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="assign-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="assign-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="assign-footer__disclaimer">Giao diện minh họa cho hoạt động học tập</p>
        </div>
      </footer>
    </div>
  );
}
