import { useState, useEffect, type CSSProperties } from 'react';
import { api, tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import TeacherNavBar from './TeacherNavBar';
import './css/QuestionBankPage.css';


import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type QuestionBankProps = Pick<RemoteAppProps, 'onNavigate'>;

type QuestionItem = {
  id: string;
  code: string;
  shortTitle: string;
  lesson: string;
  difficulty: 'Dễ' | 'Vừa' | 'Khó';
  status: 'Đã duyệt' | 'Bản nháp';
  question: string;
  optA: string;
  optB: string;
  optC: string;
  optD: string;
  correctOpt: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  source: string;
  irtA: string;
  irtB: string;
  irtC: string;
};

const initialQuestions: QuestionItem[] = [
  {
    id: 'q1',
    code: 'NAV-001',
    shortTitle: 'Mục tiêu chủ yếu',
    lesson: 'Nava 1953',
    difficulty: 'Dễ',
    status: 'Đã duyệt',
    question: 'Mục tiêu chủ yếu của kế hoạch Nava (1953) là gì?',
    optA: 'Kết thúc chiến tranh bằng việc rút quân ngay.',
    optB: 'Giành thắng lợi quân sự quyết định để kết thúc chiến tranh trong danh dự.',
    optC: 'Chỉ tập trung phòng ngự ở Nam Bộ.',
    optD: 'Từ bỏ hoàn toàn các hoạt động quân sự.',
    correctOpt: 'B',
    explanation:
      'Kế hoạch Nava nhằm giành thắng lợi quân sự quyết định để kết thúc chiến tranh trong danh dự. Đây là mục tiêu đặt ra của Pháp, khác với kết quả thực tế khi kế hoạch bị phá sản.',
    source: 'SGK Lịch sử theo chương trình hiện hành • Học liệu Kế hoạch Nava đã duyệt. Chưa cung cấp số trang.',
    irtA: '1.20',
    irtB: '-0.80',
    irtC: '0.25',
  },
  {
    id: 'q2',
    code: 'NAV-002',
    shortTitle: 'Hai bước kế hoạch',
    lesson: 'Nava 1953',
    difficulty: 'Vừa',
    status: 'Đã duyệt',
    question: 'Nội dung cơ bản trong bước thứ nhất của kế hoạch Nava là gì?',
    optA: 'Tiến công chiến lược ở Bắc Bộ ngay trong mùa khô 1953-1954.',
    optB: 'Phòng ngự chiến lược ở Bắc Bộ, tấn công bình định Trung Bộ và Nam Đông Dương.',
    optC: 'Rút toàn bộ lực lượng về cố thủ vùng đồng bằng sông Hồng.',
    optD: 'Tập trung toàn bộ cơ động chiến lược lên Điện Biên Phủ.',
    correctOpt: 'B',
    explanation: 'Trong bước một (Thu Đông 1953 và Xuân 1954), Pháp chủ trương giữ thế phòng ngự ở Bắc Bộ để bình định miền Nam.',
    source: 'SGK Lịch sử 12 • Trang 148',
    irtA: '1.35',
    irtB: '0.10',
    irtC: '0.20',
  },
  {
    id: 'q3',
    code: 'NAV-003',
    shortTitle: 'Phân tán lực lượng',
    lesson: 'Nava 1953',
    difficulty: 'Vừa',
    status: 'Bản nháp',
    question: 'Cuộc tiến công chiến lược Đông Xuân 1953-1954 của ta đã buộc địch phải làm gì?',
    optA: 'Rút quân khỏi Điện Biên Phủ.',
    optB: 'Bị động phân tán lực lượng thành 5 nơi tập trung quân.',
    optC: 'Ký ngay hiệp định đình chiến.',
    optD: 'Từ bỏ hoàn toàn việc viện trợ từ Mỹ.',
    correctOpt: 'B',
    explanation: 'Ta mở các đòn tiến công vào những hướng chiến lược trọng yếu buộc quân Pháp phải phân tán khối cơ động từ 1 điểm thành 5 điểm.',
    source: 'Học liệu số hóa Bộ môn Lịch sử',
    irtA: '1.40',
    irtB: '0.25',
    irtC: '0.22',
  },
  {
    id: 'q4',
    code: 'NAV-004',
    shortTitle: 'Nava và Điện Biên',
    lesson: 'Nava 1953',
    difficulty: 'Khó',
    status: 'Đã duyệt',
    question: 'Điểm khác biệt căn bản giữa kế hoạch Nava ban đầu và thực tế Điện Biên Phủ là gì?',
    optA: 'Điện Biên Phủ không nằm trong kế hoạch ban đầu mà bị động xây dựng thành điểm quyết chiến.',
    optB: 'Pháp chủ động chọn Điện Biên Phủ từ đầu năm 1953.',
    optC: 'Mỹ không đồng ý xây dựng tập đoàn cứ điểm tại đây.',
    optD: 'Nava không tin tưởng vào khả năng phòng ngự của Điện Biên Phủ.',
    correctOpt: 'A',
    explanation: 'Điện Biên Phủ không hề có trong kế hoạch ban đầu của Nava; do ta tiến công Tây Bắc, Pháp mới vội vàng nhảy dù và biến nơi đây thành trung tâm điểm.',
    source: 'Tài liệu Hội thảo Khoa học Chiến thắng Điện Biên Phủ',
    irtA: '1.65',
    irtB: '0.95',
    irtC: '0.18',
  },
  {
    id: 'q5',
    code: 'DBP-003',
    shortTitle: 'Phương châm',
    lesson: 'Điện Biên Phủ',
    difficulty: 'Vừa',
    status: 'Đã duyệt',
    question: 'Quyết định lịch sử thay đổi phương châm tác chiến tại Điện Biên Phủ là gì?',
    optA: 'Từ "đánh chắc, tiến chắc" sang "đánh nhanh, thắng nhanh".',
    optB: 'Từ "đánh nhanh, thắng nhanh" sang "đánh chắc, tiến chắc".',
    optC: 'Từ bao vây sang phòng ngự trận địa.',
    optD: 'Từ tấn công du kích sang tổng lực tiến công toàn diện.',
    correctOpt: 'B',
    explanation: 'Đại tướng Võ Nguyên Giáp đã quyết định chuyển phương châm tác chiến nhằm bảo đảm "chắc thắng mới đánh".',
    source: 'Hồi ức Điện Biên Phủ - Điểm hẹn lịch sử',
    irtA: '1.50',
    irtB: '0.30',
    irtC: '0.20',
  },
  {
    id: 'q6',
    code: 'DBP-005',
    shortTitle: 'Đợt tổng công kích',
    lesson: 'Điện Biên Phủ',
    difficulty: 'Vừa',
    status: 'Đã duyệt',
    question: 'Đợt 3 của Chiến dịch Điện Biên Phủ diễn ra trong khoảng thời gian nào?',
    optA: 'Từ 13/3 đến 17/3/1954.',
    optB: 'Từ 30/3 đến 26/4/1954.',
    optC: 'Từ 1/5 đến 7/5/1954.',
    optD: 'Từ 10/5 đến 20/5/1954.',
    correctOpt: 'C',
    explanation: 'Đợt 3 từ ngày 1/5 đến 7/5/1954: Quân ta tổng công kích tiêu diệt toàn bộ tập đoàn cứ điểm, bắt sống tướng De Castries.',
    source: 'SGK Lịch sử 12 • Bài 11',
    irtA: '1.25',
    irtB: '0.15',
    irtC: '0.25',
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
  ['Trợ lý sư phạm', 'chat'],
  ['Lớp học & giao bài', 'classes'],
  ['Thư viện tư liệu', 'materials'],
];

export default function QuestionBankPage({ onNavigate }: QuestionBankProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [questions, setQuestions] = useState<QuestionItem[]>(initialQuestions);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterLesson, setFilterLesson] = useState('all');
  const [filterDifficulty, setFilterDifficulty] = useState('all');

  const currentUser = tokenStorage.getUser();

  useEffect(() => {
    async function loadQuestions() {
      try {
        const data = await api.getQuestions();
        if (data && data.length > 0) {
          const mapped: QuestionItem[] = data.map((q: any) => {
            const opts = q.options || [];
            const optA = opts.find((o: any) => o.option_key === 'A')?.content || '';
            const optB = opts.find((o: any) => o.option_key === 'B')?.content || '';
            const optC = opts.find((o: any) => o.option_key === 'C')?.content || '';
            const optD = opts.find((o: any) => o.option_key === 'D')?.content || '';
            const correct = opts.find((o: any) => o.is_correct)?.option_key || 'A';
            return {
              id: q.id,
              code: q.code,
              shortTitle: q.topic_title || 'Câu hỏi',
              lesson: q.topic_title || 'Lịch sử',
              difficulty: q.difficulty_level === 'EASY' ? 'Dễ' : (q.difficulty_level === 'HARD' ? 'Khó' : 'Vừa'),
              status: 'Đã duyệt',
              question: q.content,
              optA, optB, optC, optD,
              correctOpt: correct,
              explanation: q.explanation || '',
              source: q.source_reference || 'Ngân hàng đề CSDL',
              irtA: String(q.irt_a || 1.0),
              irtB: String(q.irt_b || 0.0),
              irtC: String(q.irt_c || 0.25)
            };
          });
          setQuestions(mapped);
          setSelectedQuestion(mapped[0]);
          setEditQuestion(mapped[0].question);
          setEditOptA(mapped[0].optA);
          setEditOptB(mapped[0].optB);
          setEditOptC(mapped[0].optC);
          setEditOptD(mapped[0].optD);
        }
      } catch (err) {
        console.warn('Lỗi tải câu hỏi từ DB:', err);
      }
    }
    loadQuestions();
  }, []);

  // Currently selected question for edit & preview
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionItem>(initialQuestions[0]);


  // Form edit fields
  const [editQuestion, setEditQuestion] = useState(initialQuestions[0].question);
  const [editOptA, setEditOptA] = useState(initialQuestions[0].optA);
  const [editOptB, setEditOptB] = useState(initialQuestions[0].optB);
  const [editOptC, setEditOptC] = useState(initialQuestions[0].optC);
  const [editOptD, setEditOptD] = useState(initialQuestions[0].optD);
  const [editCorrectOpt, setEditCorrectOpt] = useState<'A' | 'B' | 'C' | 'D'>(initialQuestions[0].correctOpt);
  const [editDifficulty, setEditDifficulty] = useState<'Dễ' | 'Vừa' | 'Khó'>(initialQuestions[0].difficulty);
  const [editExplanation, setEditExplanation] = useState(initialQuestions[0].explanation);
  const [editSource, setEditSource] = useState(initialQuestions[0].source);
  const [editIrtA, setEditIrtA] = useState(initialQuestions[0].irtA);
  const [editIrtB, setEditIrtB] = useState(initialQuestions[0].irtB);
  const [editIrtC, setEditIrtC] = useState(initialQuestions[0].irtC);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleSelectQuestion = (q: QuestionItem) => {
    setSelectedQuestion(q);
    setEditQuestion(q.question);
    setEditOptA(q.optA);
    setEditOptB(q.optB);
    setEditOptC(q.optC);
    setEditOptD(q.optD);
    setEditCorrectOpt(q.correctOpt);
    setEditDifficulty(q.difficulty);
    setEditExplanation(q.explanation);
    setEditSource(q.source);
    setEditIrtA(q.irtA);
    setEditIrtB(q.irtB);
    setEditIrtC(q.irtC);
  };

  const handleSaveQuestion = (statusToSave: 'Đã duyệt' | 'Bản nháp' = 'Đã duyệt') => {
    const updated: QuestionItem = {
      ...selectedQuestion,
      question: editQuestion,
      optA: editOptA,
      optB: editOptB,
      optC: editOptC,
      optD: editOptD,
      correctOpt: editCorrectOpt,
      difficulty: editDifficulty,
      explanation: editExplanation,
      source: editSource,
      irtA: editIrtA,
      irtB: editIrtB,
      irtC: editIrtC,
      status: statusToSave,
    };

    setQuestions((prev) => prev.map((item) => (item.id === selectedQuestion.id ? updated : item)));
    setSelectedQuestion(updated);
    showToast(statusToSave === 'Đã duyệt' ? '✓ Đã lưu và phê duyệt câu hỏi!' : '✓ Đã lưu câu hỏi vào bản nháp!');
  };

  const handleCreateNew = () => {
    const newId = 'q_' + Date.now();
    const newQ: QuestionItem = {
      id: newId,
      code: 'NAV-00' + (questions.length + 1),
      shortTitle: 'Câu hỏi mới',
      lesson: 'Nava 1953',
      difficulty: 'Vừa',
      status: 'Bản nháp',
      question: 'Nhập nội dung câu hỏi mới tại đây...',
      optA: 'Phương án A',
      optB: 'Phương án B',
      optC: 'Phương án C',
      optD: 'Phương án D',
      correctOpt: 'A',
      explanation: 'Lời giải chi tiết cho câu hỏi mới.',
      source: 'SGK Lịch sử 12 • Chương trình chuẩn',
      irtA: '1.20',
      irtB: '0.00',
      irtC: '0.20',
    };
    setQuestions([newQ, ...questions]);
    handleSelectQuestion(newQ);
    showToast('✓ Đã khởi tạo biểu mẫu câu hỏi mới!');
  };

  const filteredQuestions = questions.filter((q) => {
    const matchKeyword =
      !searchKeyword.trim() ||
      q.question.toLowerCase().includes(searchKeyword.toLowerCase()) ||
      q.code.toLowerCase().includes(searchKeyword.toLowerCase()) ||
      q.shortTitle.toLowerCase().includes(searchKeyword.toLowerCase());
    const matchLesson = filterLesson === 'all' || q.lesson === filterLesson;
    const matchDiff = filterDifficulty === 'all' || q.difficulty === filterDifficulty;
    return matchKeyword && matchLesson && matchDiff;
  });

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  return (
    <div
      className="bank-page"
      style={{
        '--bank-paper': `url(${paper})`,
        '--bank-pattern': `url(${pattern})`,
        '--bank-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="bank-masthead">
        <img className="bank-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="bank-masthead__motif" src={historyMotif} alt="" />
        <img className="bank-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="bank-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <TeacherNavBar activeTab="questions" onNavigate={onNavigate} />

      {/* ── Main Content Container ── */}
      <main className="bank-content">
        <p className="bank-breadcrumb">
          Trang chủ / Cổng giáo viên / Ngân hàng câu hỏi Lịch sử
        </p>
        <div className="bank-heading">
          <h2>Ngân hàng câu hỏi Lịch sử</h2>
          <p>120 câu mẫu • 16 chủ đề • Nội dung, đáp án và tham số IRT chỉ dành cho giáo viên.</p>
        </div>

        {toastMsg && <div className="bank-toast-feedback">{toastMsg}</div>}

        <div className="bank-layout">
          {/* ── Left Column ── */}
          <div className="bank-main-column">
            {/* ── Panel 1: QUẢN LÝ CÂU HỎI ── */}
            <section className="bank-panel bank-manage-panel">
              <h3 className="bank-panel__title">QUẢN LÝ CÂU HỎI</h3>
              <div className="bank-panel__body">
                {/* Search & Filter Row */}
                <div className="bank-filters-row">
                  <div className="bank-filter-item">
                    <label htmlFor="search-q" className="bank-label">
                      Tìm câu hỏi
                    </label>
                    <input
                      id="search-q"
                      type="text"
                      className="bank-input"
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      placeholder="Nhập từ khóa hoặc mã câu hỏi..."
                    />
                  </div>
                  <div className="bank-filter-item">
                    <label htmlFor="lesson-q" className="bank-label">
                      Bài học
                    </label>
                    <select
                      id="lesson-q"
                      className="bank-select"
                      value={filterLesson}
                      onChange={(e) => setFilterLesson(e.target.value)}
                    >
                      <option value="Nava 1953">Nava 1953 ▾</option>
                      <option value="Điện Biên Phủ">Điện Biên Phủ ▾</option>
                      <option value="all">Tất cả bài học ▾</option>
                    </select>
                  </div>
                  <div className="bank-filter-item">
                    <label htmlFor="diff-q" className="bank-label">
                      Độ khó
                    </label>
                    <select
                      id="diff-q"
                      className="bank-select"
                      value={filterDifficulty}
                      onChange={(e) => setFilterDifficulty(e.target.value)}
                    >
                      <option value="all">Tất cả ▾</option>
                      <option value="Dễ">Dễ</option>
                      <option value="Vừa">Vừa</option>
                      <option value="Khó">Khó</option>
                    </select>
                  </div>
                </div>

                {/* Buttons Row */}
                <div className="bank-actions-row">
                  <button
                    className="bank-button bank-button--solid"
                    onClick={handleCreateNew}
                  >
                    + Soạn câu hỏi
                  </button>
                  <button
                    className="bank-button bank-button--outline"
                    onClick={() => showToast('✓ Sẵn sàng mở trình nhập Excel chuẩn IRT!')}
                  >
                    Nhập Excel
                  </button>
                  <button
                    className="bank-button bank-button--outline"
                    onClick={() => showToast('✓ Sẵn sàng mở trình nhập Word dạng bảng!')}
                  >
                    Nhập Word
                  </button>
                  <button
                    className="bank-button bank-button--outline"
                    onClick={() => showToast('✓ Đã tải mẫu câu hỏi IRT chuẩn LMS!')}
                  >
                    Tải mẫu
                  </button>
                </div>

                {/* Table */}
                <div className="bank-table-wrap">
                  <table className="bank-table">
                    <thead>
                      <tr>
                        <th>Mã / Nội dung</th>
                        <th>Bài học</th>
                        <th>Độ khó</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredQuestions.map((q) => {
                        const isSelected = selectedQuestion.id === q.id;
                        return (
                          <tr
                            key={q.id}
                            className={isSelected ? 'is-selected-row' : ''}
                            onClick={() => handleSelectQuestion(q)}
                          >
                            <td className="bank-cell-code">
                              <strong>{q.code}</strong> • {q.shortTitle}
                            </td>
                            <td>{q.lesson}</td>
                            <td>{q.difficulty}</td>
                            <td>
                              <span
                                className={`bank-status-pill bank-status-pill--${
                                  q.status === 'Đã duyệt' ? 'approved' : 'draft'
                                }`}
                              >
                                {q.status}
                              </span>
                            </td>
                            <td>
                              <button
                                className="bank-link-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectQuestion(q);
                                }}
                              >
                                {q.status === 'Đã duyệt' ? 'Sửa / Xem' : 'Sửa / Duyệt'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredQuestions.length === 0 && (
                        <tr>
                          <td colSpan={5} className="bank-cell-empty">
                            Không tìm thấy câu hỏi phù hợp bộ lọc.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="bank-pagination-row">
                  <span>
                    Hiển thị {filteredQuestions.length}/120 câu • Trang 1 / 20 • &lt; Trước Sau &gt;
                  </span>
                </div>

                {/* Amber Note Box */}
                <div className="bank-alert-box">
                  Tệp nhập cần đủ 4 phương án, 1 đáp án chuẩn, lời giải và nguồn. Câu thiếu dữ liệu được
                  giữ ở bản nháp để giáo viên sửa.
                </div>
              </div>
            </section>

            {/* ── Panel 2: SOẠN / SỬA CÂU HỎI ── */}
            <section className="bank-panel bank-edit-panel">
              <h3 className="bank-panel__title">SOẠN / SỬA CÂU HỎI</h3>
              <div className="bank-panel__body">
                {/* Sub-header tags */}
                <div className="bank-subtags-row">
                  <span className="bank-code-badge">{selectedQuestion.code}</span>
                  <span
                    className={`bank-status-pill bank-status-pill--${
                      selectedQuestion.status === 'Đã duyệt' ? 'approved' : 'draft'
                    }`}
                  >
                    {selectedQuestion.status}
                  </span>
                </div>

                <div className="bank-form-group">
                  <label htmlFor="edit-question-text" className="bank-label">
                    Nội dung câu hỏi
                  </label>
                  <textarea
                    id="edit-question-text"
                    className="bank-textarea"
                    rows={3}
                    value={editQuestion}
                    onChange={(e) => setEditQuestion(e.target.value)}
                  />
                </div>

                {/* Option A & Option B */}
                <div className="bank-two-col-grid">
                  <div className="bank-form-group">
                    <label htmlFor="opt-a" className="bank-label">
                      Phương án A
                    </label>
                    <input
                      id="opt-a"
                      type="text"
                      className="bank-input"
                      value={editOptA}
                      onChange={(e) => setEditOptA(e.target.value)}
                    />
                  </div>
                  <div className="bank-form-group">
                    <label htmlFor="opt-b" className="bank-label">
                      Phương án B • Đáp án chuẩn
                    </label>
                    <input
                      id="opt-b"
                      type="text"
                      className="bank-input"
                      value={editOptB}
                      onChange={(e) => setEditOptB(e.target.value)}
                    />
                  </div>
                </div>

                {/* Option C & Option D */}
                <div className="bank-two-col-grid">
                  <div className="bank-form-group">
                    <label htmlFor="opt-c" className="bank-label">
                      Phương án C
                    </label>
                    <input
                      id="opt-c"
                      type="text"
                      className="bank-input"
                      value={editOptC}
                      onChange={(e) => setEditOptC(e.target.value)}
                    />
                  </div>
                  <div className="bank-form-group">
                    <label htmlFor="opt-d" className="bank-label">
                      Phương án D
                    </label>
                    <input
                      id="opt-d"
                      type="text"
                      className="bank-input"
                      value={editOptD}
                      onChange={(e) => setEditOptD(e.target.value)}
                    />
                  </div>
                </div>

                {/* Correct Option & Difficulty */}
                <div className="bank-two-col-grid">
                  <div className="bank-form-group">
                    <label htmlFor="correct-opt" className="bank-label">
                      Đáp án đúng
                    </label>
                    <select
                      id="correct-opt"
                      className="bank-select"
                      value={editCorrectOpt}
                      onChange={(e) => setEditCorrectOpt(e.target.value as any)}
                    >
                      <option value="A">A ▾</option>
                      <option value="B">B ▾</option>
                      <option value="C">C ▾</option>
                      <option value="D">D ▾</option>
                    </select>
                  </div>
                  <div className="bank-form-group">
                    <label htmlFor="edit-diff" className="bank-label">
                      Độ khó
                    </label>
                    <select
                      id="edit-diff"
                      className="bank-select"
                      value={editDifficulty}
                      onChange={(e) => setEditDifficulty(e.target.value as any)}
                    >
                      <option value="Dễ">Dễ ▾</option>
                      <option value="Vừa">Vừa ▾</option>
                      <option value="Khó">Khó ▾</option>
                    </select>
                  </div>
                </div>

                {/* Explanation */}
                <div className="bank-form-group">
                  <label htmlFor="edit-expl" className="bank-label">
                    Lời giải
                  </label>
                  <textarea
                    id="edit-expl"
                    className="bank-textarea"
                    rows={3}
                    value={editExplanation}
                    onChange={(e) => setEditExplanation(e.target.value)}
                  />
                </div>

                {/* Source */}
                <div className="bank-form-group">
                  <label htmlFor="edit-src" className="bank-label">
                    Nguồn SGK / Học liệu
                  </label>
                  <input
                    id="edit-src"
                    type="text"
                    className="bank-input"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                  />
                </div>

                {/* IRT 3-Parameter Logistic Model Row */}
                <div className="bank-three-col-grid">
                  <div className="bank-form-group">
                    <label htmlFor="irt-a" className="bank-label">
                      IRT • a (phân biệt)
                    </label>
                    <input
                      id="irt-a"
                      type="text"
                      className="bank-input"
                      value={editIrtA}
                      onChange={(e) => setEditIrtA(e.target.value)}
                    />
                  </div>
                  <div className="bank-form-group">
                    <label htmlFor="irt-b" className="bank-label">
                      IRT • b (độ khó)
                    </label>
                    <input
                      id="irt-b"
                      type="text"
                      className="bank-input"
                      value={editIrtB}
                      onChange={(e) => setEditIrtB(e.target.value)}
                    />
                  </div>
                  <div className="bank-form-group">
                    <label htmlFor="irt-c" className="bank-label">
                      IRT • c (đoán mò)
                    </label>
                    <input
                      id="irt-c"
                      type="text"
                      className="bank-input"
                      value={editIrtC}
                      onChange={(e) => setEditIrtC(e.target.value)}
                    />
                  </div>
                </div>

                <div className="bank-actions-row">
                  <button
                    className="bank-button bank-button--solid"
                    onClick={() => handleSaveQuestion('Đã duyệt')}
                  >
                    Lưu câu hỏi
                  </button>
                  <button
                    className="bank-button bank-button--outline"
                    onClick={() => {
                      const el = document.getElementById('preview-sec');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Xem trước
                  </button>
                  <button
                    className="bank-button bank-button--outline"
                    onClick={() => handleSaveQuestion('Bản nháp')}
                  >
                    Lưu bản nháp
                  </button>
                </div>

                <p className="bank-subtext-note">
                  Tham số IRT lưu trữ và hiệu chỉnh trực tiếp trong CSDL PostgreSQL.
                </p>
              </div>
            </section>

            {/* ── Panel 3: XEM TRƯỚC CÂU HỎI ── */}
            <section id="preview-sec" className="bank-panel bank-preview-panel">
              <h3 className="bank-panel__title">XEM TRƯỚC CÂU HỎI</h3>
              <div className="bank-panel__body">
                <strong className="bank-preview-question">{editQuestion}</strong>

                <div className="bank-preview-options">
                  <p className={editCorrectOpt === 'A' ? 'is-correct-opt' : ''}>
                    A. {editOptA}
                  </p>
                  <p className={editCorrectOpt === 'B' ? 'is-correct-opt' : ''}>
                    B. {editOptB}
                  </p>
                  <p className={editCorrectOpt === 'C' ? 'is-correct-opt' : ''}>
                    C. {editOptC}
                  </p>
                  <p className={editCorrectOpt === 'D' ? 'is-correct-opt' : ''}>
                    D. {editOptD}
                  </p>
                </div>

                <div className="bank-preview-badge">
                  Đáp án {editCorrectOpt} • Chỉ giáo viên xem
                </div>

                <p className="bank-preview-expl">
                  <strong>Lời giải:</strong> {editExplanation} Học sinh chỉ thấy lời giải sau khi nộp.
                </p>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="bank-sidebar">
            {/* Card: TÀI KHOẢN GIÁO VIÊN */}
            <section className="bank-panel bank-account">
              <h3 className="bank-panel__title">TÀI KHOẢN</h3>
              <div className="bank-panel__body">
                <strong>{currentUser?.full_name || 'Cô Trần Thu Hà'}</strong>
                <span className="bank-role-tag">{currentUser?.role || 'Giáo viên'}</span>
                <span className="bank-school-text">{currentUser?.email || 'THPT Chuyên • Lớp 12A1'}</span>
                <small className="bank-mock-date" style={{ color: '#2E7D32', fontWeight: 600 }}>Dữ liệu trực tiếp từ CSDL</small>
                <button
                  className="bank-button bank-button--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>


            {/* Card: PHÂN BỔ NGÂN HÀNG */}
            <section className="bank-panel bank-dist-panel">
              <h3 className="bank-panel__title">PHÂN BỔ NGÂN HÀNG</h3>
              <div className="bank-panel__body">
                <strong className="bank-dist-total">120 câu mẫu</strong>
                <p className="bank-dist-diffs">48 dễ • 48 vừa • 24 khó</p>
                <p className="bank-dist-periods">1945–1954: 60 câu</p>
                <p className="bank-dist-periods">1954–1975: 60 câu</p>
                <p className="bank-dist-note">
                  Đáp án chỉ hiển thị ở cổng giáo viên. Học sinh nhận câu hỏi qua CAT và xem giải thích
                  sau khi nộp.
                </p>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH (GIÁO VIÊN) */}
            <section className="bank-panel bank-quick-panel">
              <h3 className="bank-panel__title">TRUY CẬP NHANH</h3>
              <div className="bank-panel__body bank-quick-links">
                {teacherQuickLinks.map(([label, tabKey]) => (
                  <button
                    key={label}
                    className="bank-quick-btn"
                    onClick={() => go(tabKey)}
                  >
                    <span>{label}</span>
                    <span className="bank-quick-arrow" aria-hidden="true">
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
      <div className="bank-footer-gap" />
      <footer className="bank-footer">
        <div className="bank-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="bank-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="bank-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="bank-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="bank-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="bank-footer__disclaimer">Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p>
        </div>
      </footer>
    </div>
  );
}
