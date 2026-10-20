import { useEffect, useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/CatExamPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type CatProps = Pick<RemoteAppProps, 'onNavigate'>;
type Choice = { id: string; text: string };
type Question = { prompt: string; difficulty: string; choices: Choice[]; answer: string; explanation: string };

const questions: Question[] = [
  { prompt: 'Sau Cách mạng tháng Tám năm 1945, nước Việt Nam Dân chủ Cộng hòa phải đối mặt với những khó khăn nào?', difficulty: 'Dễ', answer: 'B', explanation: 'Chính quyền cách mạng còn non trẻ, kinh tế kiệt quệ và nhiều thế lực đe dọa nền độc lập.', choices: [{ id: 'A', text: 'Đất nước đã hoàn toàn ổn định và không còn lực lượng ngoại xâm.' }, { id: 'B', text: 'Chính quyền non trẻ, nạn đói và nguy cơ xâm lược từ nhiều phía.' }, { id: 'C', text: 'Nền kinh tế phát triển mạnh, đời sống nhân dân được nâng cao.' }, { id: 'D', text: 'Các nước đã công nhận ngay nền độc lập của Việt Nam.' }] },
  { prompt: 'Chiến dịch Việt Bắc Thu–Đông năm 1947 làm thất bại kế hoạch nào của thực dân Pháp?', difficulty: 'Vừa', answer: 'C', explanation: 'Chiến thắng Việt Bắc làm phá sản chiến lược đánh nhanh thắng nhanh của Pháp.', choices: [{ id: 'A', text: 'Kế hoạch Rơ-ve nhằm kết thúc chiến tranh trong danh dự.' }, { id: 'B', text: 'Kế hoạch Nava tập trung quân ở Điện Biên Phủ.' }, { id: 'C', text: 'Chiến lược đánh nhanh thắng nhanh, muốn tiêu diệt cơ quan đầu não kháng chiến.' }, { id: 'D', text: 'Kế hoạch mở rộng chiến tranh ra toàn Đông Dương.' }] },
  { prompt: 'Vì sao Bộ Chỉ huy chiến dịch Điện Biên Phủ quyết định chuyển phương châm từ “đánh nhanh, thắng nhanh” sang “đánh chắc, tiến chắc”?', difficulty: 'Vừa', answer: 'A', explanation: 'Phương châm mới giúp bảo đảm chắc thắng sau khi đánh giá tương quan lực lượng, hệ thống phòng ngự và điều kiện thực tế của chiến dịch.', choices: [{ id: 'A', text: 'Để bảo đảm chắc thắng sau khi đánh giá tương quan lực lượng và hệ thống phòng ngự của địch.' }, { id: 'B', text: 'Vì tập đoàn cứ điểm đã hoàn toàn mất khả năng tiếp tế ngay từ đầu chiến dịch.' }, { id: 'C', text: 'Để rút toàn bộ lực lượng khỏi Điện Biên Phủ và chuyển hướng tiến công.' }, { id: 'D', text: 'Vì Hội nghị Genève đã kết thúc và yêu cầu ngừng tác chiến.' }] },
  { prompt: 'Đợt tiến công thứ nhất của chiến dịch Điện Biên Phủ tập trung vào các cứ điểm nào?', difficulty: 'Vừa', answer: 'B', explanation: 'Đợt 1 từ ngày 13 đến 17/03/1954 tập trung tiêu diệt các cứ điểm Him Lam, Độc Lập và Bản Kéo ở phía Bắc.', choices: [{ id: 'A', text: 'Các cứ điểm phía Đông và trung tâm Mường Thanh.' }, { id: 'B', text: 'Him Lam, Độc Lập và Bản Kéo ở phân khu Bắc.' }, { id: 'C', text: 'Toàn bộ phân khu Nam và sân bay Hồng Cúm.' }, { id: 'D', text: 'Các cứ điểm ngoại vi phía Tây và đường sang Lào.' }] },
  { prompt: 'Thắng lợi Điện Biên Phủ năm 1954 có ý nghĩa quốc tế nổi bật nào?', difficulty: 'Khó', answer: 'D', explanation: 'Chiến thắng cổ vũ mạnh mẽ phong trào giải phóng dân tộc trên thế giới và góp phần làm tan rã chủ nghĩa thực dân cũ.', choices: [{ id: 'A', text: 'Chấm dứt ngay mọi cuộc chiến tranh trên thế giới.' }, { id: 'B', text: 'Đưa Việt Nam trở thành thành viên sáng lập Liên hợp quốc.' }, { id: 'C', text: 'Kết thúc hoàn toàn mọi xung đột ở Đông Dương trong năm 1954.' }, { id: 'D', text: 'Cổ vũ phong trào giải phóng dân tộc và góp phần làm tan rã chủ nghĩa thực dân cũ.' }] },
];

const quickLinks = [['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'lessons'], ['Ôn tập 3 phút', 'review'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Bài tập & tiến độ', 'cat-result']];

export default function CatExamPage({ onNavigate }: CatProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(2);
  const [selected, setSelected] = useState('A');
  const [submitted, setSubmitted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(134);
  const [answered, setAnswered] = useState(2);
  const [feedback, setFeedback] = useState('');
  const question = questions[questionIndex];
  const isFinished = questionIndex >= questions.length;
  const activeQuestion = isFinished ? questions[questions.length - 1] : question;
  const go = (tab: string) => {
    const routes: Record<string, string> = { home: 'map', map: 'map', lessons: 'lessons', cat: 'cat', 'cat-result': 'cat-result', review: 'review', chat: 'chat', notebook: 'map', profile: 'profile' };
    onNavigate?.(routes[tab] ?? tab);
  };

  useEffect(() => {
    if (paused || submitted || isFinished || seconds <= 0) return;
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [paused, submitted, isFinished, seconds]);

  const submitAnswer = () => {
    if (!selected) {
      setFeedback('Chọn một phương án trước khi nộp.');
      return;
    }
    setSubmitted(true);
    setAnswered(value => Math.max(value, questionIndex + 1));
    setFeedback(selected === activeQuestion.answer ? `Chính xác. ${activeQuestion.explanation}` : `Chưa chính xác. ${activeQuestion.explanation}`);
  };

  const nextQuestion = () => {
    if (questionIndex >= questions.length - 1) {
      setQuestionIndex(questions.length);
      setFeedback('Phiên kiểm tra đã hoàn thành. Kết quả mẫu đã được tổng hợp.');
      return;
    }
    setQuestionIndex(value => value + 1);
    setSelected('');
    setSubmitted(false);
    setSeconds(134);
    setFeedback('');
  };

  const formatTime = (time: number) => `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;

  return <div className="cat-page" style={{ '--cat-paper': `url(${paper})`, '--cat-pattern': `url(${pattern})`, '--cat-footer': `url(${footerPattern})` } as CSSProperties}>
    <header className="cat-masthead">
      <img className="cat-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
      <img className="cat-masthead__motif" src={historyMotif} alt="" />
      <img className="cat-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
      <div className="cat-masthead__inner"><p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span></div>
    </header>
    <nav className={`cat-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
      <button className="cat-nav__toggle" onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen}><span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng</button>
      <div className="cat-nav__items">{[['Trang chủ', 'home'], ['Bản đồ', 'map'], ['Bài học', 'lessons'], ['Bài tập', 'cat'], ['Gia sư', 'chat'], ['Sổ tay', 'notebook']].map(([label, tab]) => <button className={tab === 'cat' ? 'is-current' : ''} key={tab} onClick={() => go(tab)}>{label}</button>)}</div>
    </nav>

    <main className="cat-content">
      <p className="cat-breadcrumb">Trang chủ / Cổng học sinh / Kiểm tra thích ứng · Điện Biên Phủ</p>
      <div className="cat-heading"><h2>Kiểm tra thích ứng · Điện Biên Phủ</h2><p>Chọn một phương án phù hợp nhất. Đáp án và lời giải chỉ xuất hiện sau khi nộp.</p></div>
      <div className="cat-layout">
        <div className="cat-main-column">
          <section className="cat-panel cat-question-panel">
            <h3 className="cat-panel__title">Câu hỏi đang làm</h3>
            <div className="cat-panel__body">
              {!isFinished ? <>
                <div className="cat-question-meta"><span>Câu {questionIndex + 1} · Phiên CAT-2410</span><span>Độ khó: {activeQuestion.difficulty}</span><span className="cat-timer" aria-live="polite">◷ {formatTime(seconds)}</span></div>
                <h4 className="cat-question-prompt">{activeQuestion.prompt}</h4>
                <div className="cat-options" role="radiogroup" aria-label="Các phương án trả lời">
                  {activeQuestion.choices.map(choice => {
                    const chosen = selected === choice.id;
                    const correct = submitted && choice.id === activeQuestion.answer;
                    const wrong = submitted && chosen && choice.id !== activeQuestion.answer;
                    return <button key={choice.id} className={`cat-option ${chosen ? 'is-selected' : ''} ${correct ? 'is-correct' : ''} ${wrong ? 'is-wrong' : ''}`} role="radio" aria-checked={chosen} disabled={submitted} onClick={() => { setSelected(choice.id); setFeedback(''); }}>
                      <span className="cat-option__key"><i aria-hidden="true">{chosen ? '●' : '○'}</i> {choice.id}</span><span>{choice.text}</span>
                    </button>;
                  })}
                </div>
                <div className="cat-actions">
                  {!submitted ? <><button className="cat-button cat-button--primary" onClick={submitAnswer}>Nộp đáp án</button><button className="cat-button" onClick={() => setPaused(value => !value)}>{paused ? 'Tiếp tục' : 'Tạm dừng'}</button></> : <button className="cat-button cat-button--primary" onClick={nextQuestion}>{questionIndex === questions.length - 1 ? 'Hoàn thành phiên' : 'Câu tiếp theo'}</button>}
                  {paused && <span className="cat-paused" role="status">Phiên kiểm tra đang tạm dừng.</span>}
                </div>
                {feedback && <p className={`cat-feedback ${submitted ? (selected === activeQuestion.answer ? 'is-correct' : 'is-wrong') : ''}`} role="status">{feedback}</p>}
              </> : <div className="cat-complete"><span aria-hidden="true">✓</span><h4>Đã hoàn thành phiên kiểm tra</h4><p>{feedback}</p><div style={{display:'flex',gap:12,flexWrap:'wrap'}}><button className="cat-button cat-button--primary" onClick={() => go('cat-result')}>Xem kết quả kiểm tra</button><button className="cat-button" onClick={() => go('map')}>Xem bản đồ tri thức</button></div></div>}
            </div>
          </section>

          <section className="cat-panel cat-progress-panel">
            <h3 className="cat-panel__title">Tiến độ phiên kiểm tra</h3>
            <div className="cat-panel__body">
              <p className="cat-progress-line">{Array.from({ length: 5 }, (_, index) => <span key={index} className={index < answered ? 'is-done' : index === questionIndex && !isFinished ? 'is-current' : ''}>{index < answered ? '✓' : index === questionIndex && !isFinished ? '●' : '○'} Câu {index + 1} {index < answered ? 'đã nộp' : index === questionIndex && !isFinished ? 'đang làm' : 'chưa làm'}</span>)}</p>
              <div className="cat-progress-tip">Trả lời đúng → tăng độ khó; trả lời sai → hạ độ khó. Thường 5–7 câu, tối đa 10 câu. Phiên dừng khi đủ độ tin cậy hoặc đạt giới hạn.</div>
              <p className="cat-progress-note">Không cần quay lại câu đã nộp. Kết quả tổng hợp giúp cập nhật mastery trên bản đồ tri thức của em.</p>
            </div>
          </section>
        </div>

        <aside className="cat-sidebar">
          <section className="cat-panel cat-account"><h3 className="cat-panel__title">Tài khoản</h3><div className="cat-panel__body"><strong>Nguyễn Minh Anh</strong><b>Học sinh</b><span>THPT Nguyễn Du · Lớp 12A1</span><small>Dữ liệu minh họa · 12/10/2026</small><button className="cat-button" onClick={() => go('profile')}>Hồ sơ &amp; bảo mật</button></div></section>
          <section className="cat-panel cat-rules"><h3 className="cat-panel__title">Lưu ý kiểm tra</h3><div className="cat-panel__body"><ul><li>Đọc kỹ bối cảnh và mốc thời gian.</li><li>Chỉ chọn một phương án.</li><li>Không sử dụng gia sư trong khi làm bài.</li></ul><p>Kết nối bị gián đoạn? Câu đã nộp được giữ trong phiên. Tiếp tục khi kết nối trở lại.</p></div></section>
          <section className="cat-panel"><h3 className="cat-panel__title">Truy cập nhanh</h3><div className="cat-panel__body cat-quick-links">{quickLinks.map(([label, tab]) => <button key={label} onClick={() => go(tab)}>{label}<span aria-hidden="true">→</span></button>)}</div></section>
        </aside>
      </div>
    </main>
    <div className="cat-footer-gap" />
    <footer className="cat-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử · 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng · Một hành trình tri thức</h3><p>Học sinh · Giáo viên · Quản trị viên</p><p>Giao diện minh họa cho hoạt động học tập</p></div></footer>
  </div>;
}
