import { useEffect, useState, type CSSProperties } from 'react';
import { api, tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import './css/CatExamPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type CatProps = Pick<RemoteAppProps, 'onNavigate'>;

const quickLinks = [
  ['Bản đồ tri thức', 'map'],
  ['Bài học & CAT', 'lessons'],
  ['Ôn tập 3 phút', 'review'],
  ['Quét ảnh tư liệu', 'scanner'],
  ['Gia sư & nhập vai', 'chat'],
  ['Sổ tay học tập', 'notebook'],
  ['Bài tập & tiến độ', 'cat-result']
];

export default function CatExamPage({ onNavigate }: CatProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [stepNumber, setStepNumber] = useState(1);
  const [currentQuestion, setCurrentQuestion] = useState<any>(null);
  const [nextQ, setNextQ] = useState<any>(null);
  const [selectedOptId, setSelectedOptId] = useState<string>('');
  const [submitted, setSubmitted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(120);
  const [answered, setAnswered] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [isFinished, setIsFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const currentUser = tokenStorage.getUser();

  const go = (tab: string) => {
    const routes: Record<string, string> = { 
      home: 'map', map: 'map', lessons: 'lessons', cat: 'cat', 
      'cat-result': 'cat-result', review: 'review', chat: 'chat', 
      notebook: 'notebook', profile: 'profile' 
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  // Nạp câu hỏi đầu tiên thật từ Database qua Backend Core Service
  useEffect(() => {
    let mounted = true;
    async function initCat() {
      try {
        setLoading(true);
        const data = await api.startCat(undefined, currentUser?.id);
        if (mounted) {
          setSessionId(data.session_id);
          setStepNumber(data.step_number);
          setCurrentQuestion(data.question);
          setLoading(false);
        }
      } catch (err: any) {
        if (mounted) {
          setErrorMsg(err.message || 'Không thể kết nối đến Backend');
          setLoading(false);
        }
      }
    }
    initCat();
    return () => { mounted = false; };
  }, []);

  // Bộ đếm thời gian
  useEffect(() => {
    if (paused || submitted || isFinished || seconds <= 0) return;
    const timer = window.setInterval(() => setSeconds(v => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [paused, submitted, isFinished, seconds]);

  const submitAnswer = async () => {
    if (!selectedOptId) {
      setFeedback('Vui lòng chọn một phương án trước khi nộp.');
      return;
    }
    try {
      setSubmitted(true);
      const res = await api.submitCat(sessionId, currentQuestion.id, selectedOptId, 120 - seconds);
      setAnswered(v => v + 1);
      setNextQ(res.next_question);
      setIsFinished(res.is_finished);
      
      const isRight = res.is_correct;
      setFeedback(
        (isRight ? 'Chính xác! ' : 'Chưa chính xác. ') + 
        (res.explanation || 'Đã ghi nhận kết quả và cập nhật độ khó thích ứng (Theta).')
      );
    } catch (err: any) {
      setFeedback(`Lỗi nộp bài: ${err.message}`);
    }
  };

  const nextQuestion = () => {
    if (isFinished || !nextQ) {
      setIsFinished(true);
      setFeedback('Phiên kiểm tra thích ứng đã hoàn thành. Kết quả đã lưu vào CSDL.');
      return;
    }
    setCurrentQuestion(nextQ);
    setNextQ(null);
    setStepNumber(v => v + 1);
    setSelectedOptId('');
    setSubmitted(false);
    setSeconds(120);
    setFeedback('');
  };

  const formatTime = (time: number) => 
    `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;

  return (
    <div className="cat-page" style={{ 
      '--cat-paper': `url(${paper})`, 
      '--cat-pattern': `url(${pattern})`, 
      '--cat-footer': `url(${footerPattern})` 
    } as CSSProperties}>
      <header className="cat-masthead">
        <img className="cat-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="cat-masthead__motif" src={historyMotif} alt="" />
        <img className="cat-masthead__drum" src={drum} alt="Trống đồng" />
        <div className="cat-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <PortalNavBar activeTab="cat" onNavigate={go} />

      <main className="cat-content">
        <p className="cat-breadcrumb">Trang chủ / Cổng học sinh / Kiểm tra thích ứng (CAT Live Database)</p>
        <div className="cat-heading">
          <h2>Kiểm tra thích ứng trực tuyến · 100% Live DB Flow</h2>
          <p>Thuật toán 2PL/3PL IRT tự động chọn câu hỏi từ CSDL phù hợp năng lực học sinh.</p>
        </div>

        {errorMsg && (
          <div style={{ background: '#FBEBEB', border: '1px solid #D9534F', padding: '12px 16px', borderRadius: 6, color: '#A94442', marginBottom: 16 }}>
            ⚠ {errorMsg}
          </div>
        )}

        <div className="cat-layout">
          <div className="cat-main-column">
            <section className="cat-panel cat-question-panel">
              <h3 className="cat-panel__title">Câu hỏi thích ứng thời gian thực</h3>
              <div className="cat-panel__body">
                {loading ? (
                  <p style={{ textAlign: 'center', padding: '32px 0', color: '#888' }}>
                    ⏳ Đang nạp câu hỏi từ CSDL PostgreSQL...
                  </p>
                ) : !isFinished && currentQuestion ? (
                  <>
                    <div className="cat-question-meta">
                      <span>Câu {stepNumber} · Phiên: {sessionId.slice(0, 8)}</span>
                      <span>Độ khó: {currentQuestion.difficulty_level || 'Vừa'}</span>
                      <span className="cat-timer">◷ {formatTime(seconds)}</span>
                    </div>

                    <h4 className="cat-question-prompt">{currentQuestion.content}</h4>

                    <div className="cat-options" role="radiogroup">
                      {currentQuestion.options?.map((opt: any) => {
                        const isSelected = selectedOptId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            className={`cat-option ${isSelected ? 'is-selected' : ''}`}
                            disabled={submitted}
                            onClick={() => { setSelectedOptId(opt.id); setFeedback(''); }}
                          >
                            <span className="cat-option__key">
                              <i>{isSelected ? '●' : '○'}</i> {opt.option_key}
                            </span>
                            <span>{opt.content}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="cat-actions">
                      {!submitted ? (
                        <>
                          <button className="cat-button cat-button--primary" onClick={submitAnswer}>
                            Nộp đáp án
                          </button>
                          <button className="cat-button" onClick={() => setPaused(v => !v)}>
                            {paused ? 'Tiếp tục' : 'Tạm dừng'}
                          </button>
                        </>
                      ) : (
                        <button className="cat-button cat-button--primary" onClick={nextQuestion}>
                          Câu tiếp theo
                        </button>
                      )}
                      {paused && <span className="cat-paused">Phiên kiểm tra đang tạm dừng.</span>}
                    </div>

                    {feedback && (
                      <p className={`cat-feedback ${feedback.includes('Chính xác') ? 'is-correct' : 'is-wrong'}`}>
                        {feedback}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="cat-complete">
                    <span>✓</span>
                    <h4>Đã hoàn thành phiên kiểm tra thích ứng</h4>
                    <p>{feedback || 'Kết quả và độ thuần thục mastery đã được đồng bộ với Cây tri thức.'}</p>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <button className="cat-button cat-button--primary" onClick={() => go('map')}>
                        Xem Bản đồ tri thức
                      </button>
                      <button className="cat-button" onClick={() => window.location.reload()}>
                        Làm bài mới
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="cat-panel cat-progress-panel">
              <h3 className="cat-panel__title">Tiến trình làm bài thích ứng</h3>
              <div className="cat-panel__body">
                <p className="cat-progress-line">
                  {Array.from({ length: 5 }, (_, idx) => (
                    <span key={idx} className={idx < answered ? 'is-done' : idx === answered && !isFinished ? 'is-current' : ''}>
                      {idx < answered ? '✓' : idx === answered && !isFinished ? '●' : '○'} Câu {idx + 1}
                    </span>
                  ))}
                </p>
                <div className="cat-progress-tip">
                  Mô hình 2PL/3PL IRT: Trả lời đúng → thuật toán nâng độ khó để đo trần năng lực (theta); trả lời sai → hạ độ khó để định vị vùng hổng kiến thức.
                </div>
              </div>
            </section>
          </div>

          <aside className="cat-sidebar">
            <section className="cat-panel cat-account">
              <h3 className="cat-panel__title">Tài khoản học sinh</h3>
              <div className="cat-panel__body">
                <strong>{currentUser?.full_name || 'Học sinh PTIT'}</strong>
                <b>{currentUser?.role || 'STUDENT'}</b>
                <span>{currentUser?.email || 'student@adaptivehistory.edu.vn'}</span>
                <small style={{ color: '#2E7D32', fontWeight: 600 }}>Dữ liệu trực tiếp từ CSDL</small>
                <button className="cat-button" onClick={() => go('profile')}>Hồ sơ &amp; bảo mật</button>
              </div>
            </section>

            <section className="cat-panel cat-rules">
              <h3 className="cat-panel__title">Quy chế kiểm tra CAT</h3>
              <div className="cat-panel__body">
                <ul>
                  <li>Đọc kỹ bối cảnh và mốc thời gian.</li>
                  <li>Mỗi câu trả lời được ghi nhận trực tiếp vào CSDL để tính độ thuần thục.</li>
                  <li>Không thoát trình duyệt giữa chừng để bảo toàn chuỗi tương tác.</li>
                </ul>
              </div>
            </section>

            <section className="cat-panel">
              <h3 className="cat-panel__title">Truy cập nhanh</h3>
              <div className="cat-panel__body cat-quick-links">
                {quickLinks.map(([label, tab]) => (
                  <button key={label} onClick={() => go(tab)}>{label}<span>→</span></button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <div className="cat-footer-gap" />
      <footer className="cat-footer">
        <div>
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p>Chương trình Lịch sử · 1945–1954 &amp; 1954–1975</p>
        </div>
      </footer>
    </div>
  );
}
