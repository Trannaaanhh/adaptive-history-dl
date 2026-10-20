import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/CatResultPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ResultProps = Pick<RemoteAppProps, 'onNavigate'>;

type QuestionResult = {
  number: number;
  topic: string;
  difficulty: string;
  result: 'Đúng' | 'Sai';
  time: string;
  chosen: string;
  correct: string;
};

const results: QuestionResult[] = [
  { number: 1, topic: 'Thời gian chiến dịch', difficulty: 'Dễ', result: 'Đúng', time: '32 giây', chosen: 'B', correct: 'B' },
  { number: 2, topic: 'Tập đoàn cứ điểm', difficulty: 'Vừa', result: 'Đúng', time: '41 giây', chosen: 'C', correct: 'C' },
  { number: 3, topic: 'Phương châm tác chiến', difficulty: 'Vừa', result: 'Đúng', time: '52 giây', chosen: 'A', correct: 'A' },
  { number: 4, topic: 'Mục tiêu Nava', difficulty: 'Khó', result: 'Sai', time: '65 giây', chosen: 'D', correct: 'B' },
  { number: 5, topic: 'Diễn biến đợt 3', difficulty: 'Vừa', result: 'Đúng', time: '38 giây', chosen: 'C', correct: 'C' },
  { number: 6, topic: 'Nava và Điện Biên Phủ', difficulty: 'Khó', result: 'Sai', time: '44 giây', chosen: 'A', correct: 'D' },
];

const masteryHistory = [
  { date: '14/09', value: 48 },
  { date: '21/09', value: 55 },
  { date: '28/09', value: 59 },
  { date: '05/10', value: 59 },
  { date: '12/10', value: 72 },
];

const navItems = [
  ['Trang chủ', 'home'],
  ['Bản đồ', 'map'],
  ['Bài học', 'lessons'],
  ['Bài tập', 'cat-result'],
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

export default function CatResultPage({ onNavigate }: ResultProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      assignments: 'assignments',
      review: 'review',
      chat: 'chat',
      notebook: 'notebook',
      profile: 'profile',
      scanner: 'scanner',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  /* ── Chart calculations ── */
  const chartW = 660;
  const chartH = 200;
  const padL = 40;
  const padR = 40;
  const padT = 35;
  const padB = 40;
  const dataW = chartW - padL - padR;
  const dataH = chartH - padT - padB;
  const minVal = 40;
  const maxVal = 80;
  const toX = (i: number) => padL + (i / (masteryHistory.length - 1)) * dataW;
  const toY = (v: number) => padT + dataH - ((v - minVal) / (maxVal - minVal)) * dataH;
  const linePath = masteryHistory.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.value)}`).join(' ');

  return (
    <div
      className="result-page"
      style={{
        '--result-paper': `url(${paper})`,
        '--result-pattern': `url(${pattern})`,
        '--result-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="result-masthead">
        <img className="result-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="result-masthead__motif" src={historyMotif} alt="" />
        <img className="result-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="result-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Navigation (Đồng nhất 100% với CatExamPage & LessonDetailPage) ── */}
      <nav className={`result-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button
          className="result-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="result-nav__items">
          {navItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'cat-result' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content (Nền giấy parchment tự nhiên, không bị hộp trắng) ── */}
      <main className="result-content">
        <p className="result-breadcrumb">Trang chủ / Cổng học sinh / Kết quả kiểm tra · Điện Biên Phủ</p>
        <div className="result-heading">
          <h2>Kết quả kiểm tra · Điện Biên Phủ</h2>
          <p>Phiên CAT-2410 · Hoàn thành 12/10/2026, 08:42 · Dữ liệu minh họa</p>
        </div>

        <div className="result-layout">
          {/* ── Left Column ── */}
          <div className="result-main-column">
            {/* ── Panel 1: KẾT QUẢ CỦA EM ── */}
            <section className="result-panel result-summary">
              <h3 className="result-panel__title">KẾT QUẢ CỦA EM</h3>
              <div className="result-panel__body">
                <div className="result-stats">
                  <article className="result-stat">
                    <b>72%</b>
                    <strong>Mastery</strong>
                    <span>Trước CAT: 58% • +14 điểm</span>
                  </article>
                  <article className="result-stat">
                    <b>4/6</b>
                    <strong>Câu trả lời đúng</strong>
                    <span>2 câu cần củng cố</span>
                  </article>
                  <article className="result-stat">
                    <b>04:32</b>
                    <strong>Tổng thời gian</strong>
                    <span>6 câu • Dừng đủ độ tin cậy</span>
                  </article>
                </div>

                <div className="result-badge-row">
                  <span className="result-mastery-tag">Điện Biên Phủ: Củng cố • 60–79%</span>
                </div>

                <div className="result-info-box">
                  Bản đồ đã cập nhật: Điện Biên Phủ 72%. Kế hoạch Nava vẫn ở 52%; Hiệp định Genève còn khóa vì điều kiện Nava chưa đạt ≥60%.
                </div>

                <div className="result-actions">
                  <button className="result-button result-button--solid" onClick={() => go('map')}>
                    Quay lại bản đồ
                  </button>
                  <button className="result-button result-button--outline" onClick={() => go('review')}>
                    Ôn Kế hoạch Nava
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 2: CHI TIẾT TỪNG CÂU ── */}
            <section className="result-panel result-detail">
              <h3 className="result-panel__title">CHI TIẾT TỪNG CÂU</h3>
              <div className="result-panel__body">
                {/* Header bar */}
                <div className="result-table-header">
                  <span>Câu / Nội dung</span>
                  <span className="col-divider">•</span>
                  <span>Độ khó</span>
                  <span className="col-divider">•</span>
                  <span>Kết quả</span>
                  <span className="col-divider">•</span>
                  <span>Thời gian</span>
                  <span className="col-divider">•</span>
                  <span>Em chọn / Đúng</span>
                </div>

                {/* Rows */}
                <div className="result-table-list">
                  {results.map((q) => (
                    <div key={q.number} className={`result-table-row ${q.result === 'Sai' ? 'is-wrong-row' : ''}`}>
                      <span className="row-col-content">
                        <strong>{q.number}</strong> • {q.topic}
                      </span>
                      <span className="row-col-sep">|</span>
                      <span className="row-col-diff">{q.difficulty}</span>
                      <span className="row-col-sep">|</span>
                      <span className={`row-col-res ${q.result === 'Đúng' ? 'is-correct' : 'is-wrong'}`}>
                        {q.result}
                      </span>
                      <span className="row-col-sep">|</span>
                      <span className="row-col-time">{q.time}</span>
                      <span className="row-col-sep">|</span>
                      <span className="row-col-answer">
                        {q.chosen} / {q.correct}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Explanations */}
                <div className="result-explanations">
                  <h4>Lời giải câu 4 • Mục tiêu Kế hoạch Nava</h4>
                  <p>
                    Đáp án B. Kế hoạch Nava nhằm giành thắng lợi quân sự quyết định để kết thúc chiến tranh trong danh dự;
                    không phải là một kế hoạch chấp nhận thất bại và rút quân ngay.
                  </p>

                  <h4>Lời giải câu 6 • Mối liên hệ</h4>
                  <p>
                    Đáp án D. Chiến thắng Điện Biên Phủ làm phá sản kế hoạch Nava, góp phần quyết định vào việc ký Hiệp định Genève.
                  </p>

                  <p className="result-source">
                    Các câu đúng: mốc 13/03–07/05/1954; tập đoàn cứ điểm ở Điện Biên; đánh chắc, tiến chắc để bảo đảm thắng lợi;
                    đợt 3 kết thúc với tổng công kích ngày 07/05. Nguồn: SGK Lịch sử và học liệu giáo viên đã duyệt.
                  </p>
                </div>
              </div>
            </section>

            {/* ── Panel 3: TIẾN ĐỘ & BƯỚC TIẾP THEO ── */}
            <section className="result-panel result-progress">
              <h3 className="result-panel__title">TIẾN ĐỘ &amp; BƯỚC TIẾP THEO</h3>
              <div className="result-panel__body">
                <p className="result-chart-title">Mastery Điện Biên Phủ qua 5 lần học</p>

                <div className="result-chart-wrap">
                  <svg
                    className="result-chart"
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    preserveAspectRatio="xMidYMid meet"
                    role="img"
                    aria-label="Biểu đồ tiến độ mastery"
                  >
                    {[40, 50, 60, 70, 80].map((v) => (
                      <line
                        key={v}
                        x1={padL}
                        y1={toY(v)}
                        x2={padL + dataW}
                        y2={toY(v)}
                        stroke="rgba(116, 111, 102, .2)"
                        strokeWidth="1"
                      />
                    ))}

                    <path
                      d={linePath}
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />

                    {masteryHistory.map((p, i) => (
                      <g key={i}>
                        <circle cx={toX(i)} cy={toY(p.value)} r="4.5" fill="#c3423f" />
                        <circle
                          cx={toX(i)}
                          cy={toY(p.value)}
                          r="7.5"
                          fill="none"
                          stroke="rgba(195, 66, 63, .25)"
                          strokeWidth="2"
                        />
                        <text
                          x={toX(i)}
                          y={toY(p.value) - 12}
                          textAnchor="middle"
                          fill="#c3423f"
                          fontSize="13"
                          fontWeight="700"
                          fontFamily="Roboto, sans-serif"
                        >
                          {p.value}%
                        </text>
                        <text
                          x={toX(i)}
                          y={padT + dataH + 22}
                          textAnchor="middle"
                          fill="#746a5f"
                          fontSize="12"
                          fontFamily="Roboto, sans-serif"
                        >
                          {p.date}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                <p className="result-analysis">
                  Em nắm tốt thời gian và diễn biến. Phần còn yếu là mục tiêu Kế hoạch Nava và mối liên hệ giữa kế hoạch này với Điện Biên Phủ.
                </p>

                <div className="result-actions">
                  <button className="result-button result-button--solid" onClick={() => go('review')}>
                    Ôn 3 phút ngay
                  </button>
                  <button className="result-button result-button--outline" onClick={() => go('lessons')}>
                    Đọc lại bối cảnh
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="result-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="result-panel result-account">
              <h3 className="result-panel__title">TÀI KHOẢN</h3>
              <div className="result-panel__body">
                <strong>Nguyễn Minh Anh</strong>
                <span className="result-role-tag">Học sinh</span>
                <span className="result-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="result-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button className="result-button result-button--account" onClick={() => go('profile')}>
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: GỢI Ý CÁ NHÂN */}
            <section className="result-panel result-suggestion">
              <h3 className="result-panel__title">GỢI Ý CÁ NHÂN</h3>
              <div className="result-panel__body">
                <strong>Kế hoạch Nava</strong>
                <span className="result-mastery-weak">Mastery 52%</span>
                <p className="result-suggestion-note">
                  Nhằm lẫn mục tiêu kế hoạch với kết quả chiến dịch.
                </p>
                <p className="result-suggestion-detail">
                  Ôn 5 ý trọng tâm, hoàn thành 3 câu củng cố rồi kiểm tra lại để cập nhật mastery.
                </p>
                <button className="result-button result-button--solid result-button--full" onClick={() => go('review')}>
                  Vào ôn tập
                </button>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="result-panel result-quick-panel">
              <h3 className="result-panel__title">TRUY CẬP NHANH</h3>
              <div className="result-panel__body result-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button key={label} className="result-quick-btn" onClick={() => go(tabKey)}>
                    <span>{label}</span>
                    <span className="result-quick-arrow" aria-hidden="true">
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
      <div className="result-footer-gap" />
      <footer className="result-footer">
        <div className="result-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="result-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="result-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="result-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="result-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="result-footer__disclaimer">Giao diện minh họa cho hoạt động học tập</p>
        </div>
      </footer>
    </div>
  );
}
