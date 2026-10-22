import { useState, useEffect, type CSSProperties } from 'react';
import { api, tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import './css/ReviewThreeMinPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ReviewProps = Pick<RemoteAppProps, 'onNavigate'>;

type KeyPoint = {
  label: string;
  content: string;
};

const defaultPoints: KeyPoint[] = [
  {
    label: 'Bối cảnh',
    content: 'Năm 1953, Pháp và Mỹ triển khai kế hoạch Nava nhằm xoay chuyển tình thế chiến tranh.',
  },
  {
    label: 'Mục tiêu',
    content: 'Giành thắng lợi quân sự quyết định, kết thúc chiến tranh trong danh dự.',
  },
  {
    label: 'Bước thứ nhất',
    content: 'Thu–đông 1953 và xuân 1954: giữ thế phòng ngự ở miền Bắc, tiến công ở miền Nam.',
  },
  {
    label: 'Bước thứ hai',
    content: 'Thu–đông 1954: chuyển lực lượng ra Bắc, thực hiện tiến công chiến lược.',
  },
  {
    label: 'Kết quả',
    content: 'Cuộc tiến công Đông–Xuân 1953–1954 và chiến thắng Điện Biên Phủ làm phá sản kế hoạch.',
  },
];

type ReinforceQuestion = {
  id: number;
  question: string;
  chosen: string;
  result: string;
  explanation: string;
};

const questions: ReinforceQuestion[] = [
  {
    id: 1,
    question: 'Mục tiêu chủ yếu của kế hoạch Nava là gì?',
    chosen: 'Thắng lợi quân sự quyết định',
    result: 'Đúng',
    explanation: 'Đây là mục tiêu, không phải kết quả thực tế.',
  },
  {
    id: 2,
    question: 'Kế hoạch có mấy bước chính?',
    chosen: 'Hai bước',
    result: 'Đúng',
    explanation: 'Phòng ngự/tiến công phân kỳ rồi chuyển ra Bắc.',
  },
  {
    id: 3,
    question: 'Chiến thắng nào làm phá sản kế hoạch?',
    chosen: 'Điện Biên Phủ 1954',
    result: 'Đúng',
    explanation: 'Tạo điều kiện cho Hiệp định Genève.',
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

export default function ReviewThreeMinPage({ onNavigate }: ReviewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [points, setPoints] = useState<KeyPoint[]>(defaultPoints);
  const currentUser = tokenStorage.getUser();

  useEffect(() => {
    async function loadPack() {
      try {
        const pack = await api.getReviewPack();
        if (pack && pack.key_facts) {
          setPoints([
            { label: 'Chủ đề', content: pack.topic_title },
            { label: 'Mốc thời gian', content: pack.key_facts[0] || '1953 - 1954' },
            { label: 'Phương châm', content: pack.key_facts[1] || 'Đánh chắc tiến chắc' },
            { label: 'Kết quả', content: pack.key_facts[2] || 'Chiến thắng vang dội' },
            { label: 'Ý nghĩa', content: pack.key_facts[3] || 'Làm tan rã chủ nghĩa thực dân' }
          ]);
        }
      } catch (err) {
        console.warn('Lỗi nạp gói ôn tập:', err);
      }
    }
    loadPack();
  }, []);

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      review: 'review',
      chat: 'chat',

      notebook: 'map',
      profile: 'profile',
      scanner: 'map',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  const scrollToPoints = () => {
    document.getElementById('focus-points')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      className="review-page"
      style={{
        '--review-paper': `url(${paper})`,
        '--review-pattern': `url(${pattern})`,
        '--review-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="review-masthead">
        <img className="review-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="review-masthead__motif" src={historyMotif} alt="" />
        <img className="review-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="review-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <PortalNavBar activeTab="cat" onNavigate={go} />

      {/* ── Main Content (Nền giấy tự nhiên không bị hộp trắng) ── */}
      <main className="review-content">
        <p className="review-breadcrumb">Trang chủ / Cổng học sinh / Ôn tập 3 phút • Kế hoạch Nava</p>
        <div className="review-heading">
          <h2>Ôn tập 3 phút • Kế hoạch Nava</h2>
          <p>Tập trung đúng lỗ hổng của em: phân biệt mục tiêu, các bước triển khai và kết quả của kế hoạch.</p>
        </div>

        <div className="review-layout">
          {/* ── Left Column ── */}
          <div className="review-main-column">
            {/* ── Panel 1: 5 Ý TRỌNG TÂM ── */}
            <section id="focus-points" className="review-panel review-focus-panel">
              <h3 className="review-panel__title">5 Ý TRỌNG TÂM</h3>
              <div className="review-panel__body">
                {/* Meta row badges */}
                <div className="review-meta-row">
                  <span className="review-badge review-badge--mastery">Mastery hiện tại 52%</span>
                  <span className="review-badge review-badge--timer">◷ 03:00 • Ôn tập nhanh</span>
                  <span className="review-badge review-badge--done">Đã đọc 5/5 ý</span>
                </div>

                {/* Yellow detection box */}
                <div className="review-alert-box">
                  Lỗ hổng được phát hiện từ câu 4 và 6 của CAT: em đang nhầm mục tiêu của Pháp với kết quả thực tế sau Điện Biên Phủ.
                </div>

                {/* 5 Points List */}
                <div className="review-points-list">
                  {points.map((item) => (
                    <div key={item.label} className="review-point-row">
                      <strong className="review-point-label">{item.label}</strong>
                      <span className="review-point-content">{item.content}</span>
                    </div>
                  ))}
                </div>


                {/* Flow Diagram */}
                <div className="review-flow-diagram">
                  <div className="review-flow-step">Mục tiêu Pháp</div>
                  <span className="review-flow-arrow" aria-hidden="true">→</span>
                  <div className="review-flow-step">Hai bước triển khai</div>
                  <span className="review-flow-arrow" aria-hidden="true">→</span>
                  <div className="review-flow-step">Ta phân tán lực lượng địch</div>
                  <span className="review-flow-arrow" aria-hidden="true">→</span>
                  <div className="review-flow-step">Nava phá sản</div>
                </div>

                <p className="review-source-note">
                  Nguồn: SGK Lịch sử và nội dung Kế hoạch Nava do giáo viên phê duyệt.
                </p>
              </div>
            </section>

            {/* ── Panel 2: 3 CÂU CỦNG CỐ ── */}
            <section className="review-panel review-quiz-panel">
              <h3 className="review-panel__title">3 CÂU CỦNG CỐ</h3>
              <div className="review-panel__body">
                {/* Progress tag */}
                <div className="review-meta-row">
                  <span className="review-badge review-badge--done">Tiến độ 3/3 • Đã nộp</span>
                </div>

                {/* Table Header */}
                <div className="review-table-header">
                  <span>Câu hỏi</span>
                  <span className="col-sep">•</span>
                  <span>Em chọn</span>
                  <span className="col-sep">•</span>
                  <span>Kết quả &amp; giải thích</span>
                </div>

                {/* Table Rows */}
                <div className="review-table-list">
                  {questions.map((q) => (
                    <div key={q.id} className="review-table-row">
                      <span className="row-col-q">{q.question}</span>
                      <span className="row-col-pipe">|</span>
                      <span className="row-col-ans">{q.chosen}</span>
                      <span className="row-col-pipe">|</span>
                      <span className="row-col-eval">
                        <b className="eval-correct">✓ {q.result}.</b> {q.explanation}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Success alert */}
                <div className="review-success-box">
                  Hoàn thành! Em trả lời đúng 3/3 câu củng cố. Kiểm tra lại để cập nhật mastery; kết quả ôn tập không tự thay đổi điểm CAT.
                </div>

                {/* Actions */}
                <div className="review-actions">
                  <button className="review-button review-button--solid" onClick={() => go('cat')}>
                    Kiểm tra lại Nava
                  </button>
                  <button className="review-button review-button--outline" onClick={() => go('map')}>
                    Quay lại bản đồ
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 3: NẾU EM CHƯA ĐẠT ── */}
            <section className="review-panel review-remedial-panel">
              <h3 className="review-panel__title">NẾU EM CHƯA ĐẠT</h3>
              <div className="review-panel__body">
                <p className="review-remedial-text">
                  Đúng dưới 3/3? Đọc lại ý tương ứng với câu sai, nghe phần thuyết minh và thử lại bộ câu củng cố. Chỉ khi đủ 3/3 mới ghi nhận hoàn thành ôn tập.
                </p>
                <div className="review-actions">
                  <button className="review-button review-button--outline" onClick={scrollToPoints}>
                    Ôn lại 5 ý trọng tâm
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="review-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="review-panel review-account">
              <h3 className="review-panel__title">TÀI KHOẢN</h3>
              <div className="review-panel__body">
                <strong>{currentUser?.full_name || 'Học sinh'}</strong>
                <span className="review-role-tag">{currentUser?.role || 'Học sinh'}</span>
                <span className="review-school-text">{currentUser?.email || 'THPT Chuyên • Lớp 12A1'}</span>
                <small className="review-mock-date" style={{ color: '#2E7D32', fontWeight: 600 }}>Dữ liệu trực tiếp từ CSDL</small>
                <button className="review-button review-button--account" onClick={() => go('profile')}>
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>


            {/* Card: MẸO GHI NHỚ */}
            <section className="review-panel review-mnemonic">
              <h3 className="review-panel__title">MẸO GHI NHỚ</h3>
              <div className="review-panel__body">
                <strong className="review-mnemonic-title">Mục tiêu ≠ Kết quả</strong>
                <p className="review-mnemonic-desc">
                  Pháp muốn giành thắng lợi quyết định; thực tế kế hoạch bị phá sản sau Điện Biên Phủ.
                </p>
                <p className="review-mnemonic-timeline">
                  Nava 1953 → Đông–Xuân 1953–1954 → Điện Biên Phủ 1954.
                </p>
                <button
                  className="review-button review-button--audio"
                  onClick={() => setIsPlayingAudio((v) => !v)}
                >
                  <span aria-hidden="true">{isPlayingAudio ? '⏸' : '▶'}</span>
                  <span>{isPlayingAudio ? 'Đang phát...' : 'Nghe tóm tắt'}</span>
                </button>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="review-panel review-quick-panel">
              <h3 className="review-panel__title">TRUY CẬP NHANH</h3>
              <div className="review-panel__body review-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button key={label} className="review-quick-btn" onClick={() => go(tabKey)}>
                    <span>{label}</span>
                    <span className="review-quick-arrow" aria-hidden="true">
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
      <div className="review-footer-gap" />
      <footer className="review-footer">
        <div className="review-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="review-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="review-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="review-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="review-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="review-footer__disclaimer">Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p>
        </div>
      </footer>
    </div>
  );
}
