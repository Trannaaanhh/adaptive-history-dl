import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/TeacherAiAssistantPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type AssistantProps = Pick<RemoteAppProps, 'onNavigate'>;

type ScheduleSession = {
  id: string;
  time: string;
  goal: string;
  activity: string;
  assessment: string;
};

const initialSchedule: ScheduleSession[] = [
  {
    id: 's1',
    time: 'Tuần 1 • Buổi 1',
    goal: 'Hiểu bối cảnh và mục tiêu Nava',
    activity: 'Đọc bài + 5 ý trọng tâm + sơ đồ',
    assessment: '3 câu củng cố',
  },
  {
    id: 's2',
    time: 'Tuần 1 • Buổi 2',
    goal: 'Phân biệt hai bước triển khai',
    activity: 'So sánh mốc thời gian + thảo luận',
    assessment: '4 câu dễ',
  },
  {
    id: 's3',
    time: 'Tuần 2 • Buổi 1',
    goal: 'Liên hệ Đông–Xuân và Điện Biên',
    activity: 'Bài học + phân tích quan hệ',
    assessment: '4 câu vừa',
  },
  {
    id: 's4',
    time: 'Tuần 2 • Buổi 2',
    goal: 'Củng cố, đánh giá lại năng lực',
    activity: '2 câu vận dụng + CAT',
    assessment: 'Mục tiêu mastery ≥60%',
  },
];

type QuestionRow = {
  id: string;
  num: number;
  difficulty: 'Dễ' | 'Vừa' | 'Khó';
  content: string;
  answerExplanation: string;
};

const initialQuestions: QuestionRow[] = [
  {
    id: 'q1',
    num: 1,
    difficulty: 'Dễ',
    content: 'Kế hoạch Nava ra đời năm nào? A. 1950; B. 1951; C. 1953; D. 1954.',
    answerExplanation: 'C. Kế hoạch được triển khai năm 1953.',
  },
  {
    id: 'q2',
    num: 2,
    difficulty: 'Dễ',
    content:
      'Mục tiêu chủ yếu? A. Rút ngay; B. Thắng lợi quyết định; C. Chỉ phòng ngự; D. Bỏ chiến tranh.',
    answerExplanation: 'B. Giành thắng lợi quân sự quyết định.',
  },
  {
    id: 'q3',
    num: 3,
    difficulty: 'Dễ',
    content: 'Kế hoạch có mấy bước? A. 1; B. 2; C. 3; D. 4.',
    answerExplanation: 'B. Hai bước theo thời kỳ tác chiến.',
  },
  {
    id: 'q4',
    num: 4,
    difficulty: 'Dễ',
    content: 'Ai đề ra kế hoạch? A. Nava; B. De Castries; C. Giáp; D. Hồ Chí Minh.',
    answerExplanation: 'A. Tổng chỉ huy Pháp Henri Navarre.',
  },
  {
    id: 'q5',
    num: 5,
    difficulty: 'Vừa',
    content:
      'Bước 1 ở miền Bắc? A. Tổng công kích; B. Rút quân; C. Phòng ngự; D. Ngừng chiến.',
    answerExplanation: 'C. Giữ thế phòng ngự trong thu-đông 1953, xuân 1954.',
  },
  {
    id: 'q6',
    num: 6,
    difficulty: 'Vừa',
    content:
      'Bước 2 dự kiến khi nào? A. 1945; B. 1950; C. Xuân 1953; D. Thu-đông 1954.',
    answerExplanation: 'D. Chuyển ra Bắc tiến công chiến lược.',
  },
  {
    id: 'q7',
    num: 7,
    difficulty: 'Vừa',
    content:
      'Chủ trương của ta? A. Phân tán địch; B. Chờ rút quân; C. Ngừng đánh; D. Bỏ vùng giải phóng.',
    answerExplanation: 'A. Buộc địch phân tán lực lượng.',
  },
  {
    id: 'q8',
    num: 8,
    difficulty: 'Vừa',
    content:
      'Điện Biên Phủ tác động gì? A. Củng cố Nava; B. Phá sản Nava; C. Không liên quan; D. Mở đầu Nava.',
    answerExplanation: 'B. Chiến thắng làm phá sản kế hoạch.',
  },
  {
    id: 'q9',
    num: 9,
    difficulty: 'Khó',
    content:
      'Mâu thuẫn trong Nava? A. Tập trung–phân tán; B. Hòa bình–hợp tác; C. Đổ–giữ biển; D. Kinh tế–thuế.',
    answerExplanation: 'A. Tập trung quân nhưng phải phân tán để giữ địa bàn.',
  },
  {
    id: 'q10',
    num: 10,
    difficulty: 'Khó',
    content:
      'Liên hệ đúng? A. Genève trước Nava; B. Nava thành công; C. Điện Biên tạo cơ sở Genève; D. Không có quan hệ.',
    answerExplanation: 'C. Thắng lợi quân sự tạo điều kiện thuận lợi cho đàm phán.',
  },
];

const teacherNavItems = [
  ['Trang chủ', 'home'],
  ['Báo cáo', 'heatmap'],
  ['Sự kiện', 'dag'],
  ['Câu hỏi', 'bank'],
  ['Lớp học', 'classes'],
  ['Tư liệu', 'materials'],
];

const teacherQuickLinks = [
  ['Tổng quan & báo cáo', 'heatmap'],
  ['Cây sự kiện', 'dag'],
  ['Ngân hàng câu hỏi', 'bank'],
  ['Trợ lý sư phạm', 'assistant'],
  ['Lớp học & giao bài', 'classes'],
  ['Thư viện tư liệu', 'materials'],
];

export default function TeacherAiAssistantPage({ onNavigate }: AssistantProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [promptText, setPromptText] = useState(
    'Lập lộ trình 2 tuần ôn Kế hoạch Nava cho nhóm đỏ/vàng lớp 12A1. Tạo đề 10 câu trắc nghiệm: 4 dễ – 4 vừa – 2 khó, mỗi câu 4 phương án, có đáp án và lời giải từ nguồn chuẩn.'
  );
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  const handleGenerateDraft = () => {
    showToast('✓ AI đã phân tích chẩn đoán lớp 12A1 và hoàn thành bản nháp!');
  };

  const handleApproveDraft = () => {
    setIsApproved(true);
    showToast('✓ Đã phê duyệt bản nháp! Có thể chuyển sang giao bài cho nhóm đỏ/vàng.');
  };

  return (
    <div
      className="tutor-assist-page"
      style={{
        '--ta-paper': `url(${paper})`,
        '--ta-pattern': `url(${pattern})`,
        '--ta-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="tutor-assist-masthead">
        <img className="tutor-assist-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="tutor-assist-masthead__motif" src={historyMotif} alt="" />
        <img className="tutor-assist-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="tutor-assist-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Teacher Navigation ── */}
      <nav className={`tutor-assist-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng giáo viên">
        <button
          className="tutor-assist-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="tutor-assist-nav__items">
          {teacherNavItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'classes' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="tutor-assist-content">
        <p className="tutor-assist-breadcrumb">
          Trang chủ / Cổng giáo viên / Trợ lý sư phạm • Soạn nháp có kiểm chứng
        </p>
        <div className="tutor-assist-heading">
          <h2>Trợ lý sư phạm • Soạn nháp có kiểm chứng</h2>
          <p>Tạo lộ trình và đề kiểm tra từ chẩn đoán của lớp. Giáo viên chỉnh sửa và phê duyệt trước khi giao.</p>
        </div>

        {toastMsg && <div className="tutor-assist-toast">{toastMsg}</div>}

        <div className="tutor-assist-layout">
          {/* ── Left Column ── */}
          <div className="tutor-assist-main-column">
            {/* ── Panel 1: YÊU CẦU TRỢ LÝ ── */}
            <section className="tutor-assist-panel tutor-assist-req-panel">
              <h3 className="tutor-assist-panel__title">YÊU CẦU TRỢ LÝ</h3>
              <div className="tutor-assist-panel__body">
                <div className="tutor-assist-form-group">
                  <label htmlFor="req-prompt" className="tutor-assist-label">
                    Mô tả yêu cầu bằng văn bản
                  </label>
                  <textarea
                    id="req-prompt"
                    className="tutor-assist-textarea"
                    rows={3}
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                  />
                </div>

                <div className="tutor-assist-actions-row">
                  <button
                    className="tutor-assist-btn tutor-assist-btn--solid"
                    onClick={handleGenerateDraft}
                  >
                    Tạo bản nháp
                  </button>
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => {
                      setIsListeningVoice((v) => !v);
                      showToast(isListeningVoice ? 'Đã dừng thu âm.' : 'Đang lắng nghe yêu cầu bằng giọng nói...');
                    }}
                  >
                    <span>🎙️</span> {isListeningVoice ? 'Đang nghe...' : 'Nhập bằng giọng nói'}
                  </button>
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => {
                      setIsPlayingAudio((v) => !v);
                      showToast(isPlayingAudio ? 'Đã dừng đọc.' : 'Đang phát âm thanh yêu cầu...');
                    }}
                  >
                    <span>{isPlayingAudio ? '⏸' : '▶'}</span> Nghe yêu cầu
                  </button>
                </div>

                {/* Amber Guardrail Note */}
                <div className="tutor-assist-alert-box">
                  AI output chỉ là bản nháp. Không tự xuất bản, không tự giao bài và không thay đổi nội dung đã duyệt.
                </div>
              </div>
            </section>

            {/* ── Panel 2: PREVIEW LỘ TRÌNH 2 TUẦN ── */}
            <section className="tutor-assist-panel tutor-assist-schedule-panel">
              <h3 className="tutor-assist-panel__title">PREVIEW LỘ TRÌNH 2 TUẦN</h3>
              <div className="tutor-assist-panel__body">
                <div className="tutor-assist-badge-row">
                  <span className={`tutor-assist-status-pill ${isApproved ? 'is-approved' : 'is-draft'}`}>
                    {isApproved ? '✓ Đã phê duyệt' : 'Bản nháp • Chưa phê duyệt'}
                  </span>
                  <span className="tutor-assist-target-pill">
                    30 học sinh đỏ / vàng
                  </span>
                </div>

                {/* Table of 2-week schedule */}
                <div className="tutor-assist-table-wrap">
                  <table className="tutor-assist-table">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Mục tiêu</th>
                        <th>Hoạt động</th>
                        <th>Đánh giá</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialSchedule.map((s) => (
                        <tr key={s.id}>
                          <td className="tutor-assist-cell-time">
                            <strong>{s.time}</strong>
                          </td>
                          <td>{s.goal}</td>
                          <td>{s.activity}</td>
                          <td className="tutor-assist-cell-eval">{s.assessment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="tutor-assist-table-note">
                  Đây là lộ trình ôn tập 2 tuần của lớp, không phải kế hoạch triển khai kỹ thuật 12 tuần.
                </p>

                <div className="tutor-assist-actions-row">
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => showToast('Mở trình chỉnh sửa thời lượng và mục tiêu từng buổi.')}
                  >
                    Chỉnh sửa lộ trình
                  </button>
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => showToast('Đã thêm 1 hoạt động củng cố bổ sung vào tuần 2.')}
                  >
                    Thêm hoạt động
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 3: PREVIEW ĐỀ 10 CÂU ── */}
            <section className="tutor-assist-panel tutor-assist-exam-panel">
              <h3 className="tutor-assist-panel__title">PREVIEW ĐỀ 10 CÂU</h3>
              <div className="tutor-assist-panel__body">
                <p className="tutor-assist-exam-subhead">
                  Mỗi dòng hiển thị câu hỏi, 4 phương án và lời giải. Nội dung cần được giáo viên rà soát trước duyệt.
                </p>

                {/* Table of 10 generated questions */}
                <div className="tutor-assist-table-wrap">
                  <table className="tutor-assist-table">
                    <thead>
                      <tr>
                        <th style={{ width: '15%' }}>Câu / Độ khó</th>
                        <th style={{ width: '45%' }}>Nội dung &amp; phương án</th>
                        <th style={{ width: '40%' }}>Đáp án / Lời giải</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialQuestions.map((q) => (
                        <tr key={q.id}>
                          <td className="tutor-assist-cell-qnum">
                            <strong>{q.num} • {q.difficulty}</strong>
                          </td>
                          <td className="tutor-assist-cell-qtext">{q.content}</td>
                          <td className="tutor-assist-cell-qans">{q.answerExplanation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="tutor-assist-source-note">
                  Nguồn đối chiếu: SGK Lịch sử và bài học Kế hoạch Nava, Điện Biên Phủ đã duyệt. Không gắn số trang chưa được cung cấp.
                </p>

                <div className="tutor-assist-actions-row">
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => showToast('Mở cửa sổ tinh chỉnh câu hỏi và đáp án.')}
                  >
                    Chỉnh sửa câu hỏi
                  </button>
                  <button
                    className="tutor-assist-btn tutor-assist-btn--solid"
                    onClick={handleApproveDraft}
                  >
                    Phê duyệt bản nháp
                  </button>
                  <button
                    className="tutor-assist-btn tutor-assist-btn--outline"
                    onClick={() => go('classes')}
                  >
                    Chuyển sang giao bài
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="tutor-assist-sidebar">
            {/* Card: TÀI KHOẢN GIÁO VIÊN */}
            <section className="tutor-assist-panel tutor-assist-account">
              <h3 className="tutor-assist-panel__title">TÀI KHOẢN</h3>
              <div className="tutor-assist-panel__body">
                <strong>Trần Thu Hà</strong>
                <span className="tutor-assist-role-tag">Giáo viên</span>
                <span className="tutor-assist-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="tutor-assist-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="tutor-assist-btn tutor-assist-btn--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: NGỮ CẢNH LỚP */}
            <section className="tutor-assist-panel tutor-assist-context-panel">
              <h3 className="tutor-assist-panel__title">NGỮ CẢNH LỚP</h3>
              <div className="tutor-assist-panel__body">
                <strong className="tutor-assist-context-title">12A1 • Kế hoạch Nava</strong>
                <p className="tutor-assist-context-stats">14 đỏ • 16 vàng</p>
                <p className="tutor-assist-context-error">
                  Lỗi chính: nhầm mục tiêu với kết quả, chưa rõ hai bước triển khai.
                </p>
                <div className="tutor-assist-review-pill">
                  {isApproved ? '✓ Đã sẵn sàng giao bài' : 'Chờ giáo viên duyệt'}
                </div>
                <p className="tutor-assist-context-hint">
                  Sau duyệt, lộ trình và câu hỏi mới có thể dùng để giao bài.
                </p>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH (GIÁO VIÊN) */}
            <section className="tutor-assist-panel tutor-assist-quick-panel">
              <h3 className="tutor-assist-panel__title">TRUY CẬP NHANH</h3>
              <div className="tutor-assist-panel__body tutor-assist-quick-links">
                {teacherQuickLinks.map(([label, tabKey]) => (
                  <button
                    key={label}
                    className="tutor-assist-quick-btn"
                    onClick={() => go(tabKey)}
                  >
                    <span>{label}</span>
                    <span className="tutor-assist-quick-arrow" aria-hidden="true">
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
      <div className="tutor-assist-footer-gap" />
      <footer className="tutor-assist-footer">
        <div className="tutor-assist-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="tutor-assist-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="tutor-assist-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="tutor-assist-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="tutor-assist-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="tutor-assist-footer__disclaimer">Giao diện minh họa cho hoạt động học tập</p>
        </div>
      </footer>
    </div>
  );
}
