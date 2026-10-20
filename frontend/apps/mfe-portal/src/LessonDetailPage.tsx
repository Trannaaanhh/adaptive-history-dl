import { useState, useEffect, type CSSProperties, type FormEvent } from 'react';
import type { RemoteAppProps, TopicDetail } from '@adaptive-history/shared-types';
import './css/LessonDetailPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';
import dienBienPhu from '../../shell/src/assets/figma-home/dien-bien-phu.png';

type LessonProps = Pick<RemoteAppProps, 'onNavigate'>;

const API_BASE_URL = (import.meta as any).env?.VITE_CORE_API_URL || 'http://localhost:8000';
const DEFAULT_TOPIC_ID = 'c1070707-cccc-cccc-cccc-cccccccccccc'; // Điện Biên Phủ

export default function LessonDetailPage({ onNavigate }: LessonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [topicId, setTopicId] = useState<string>(() => {
    return localStorage.getItem('ah_selected_topic_id') || DEFAULT_TOPIC_ID;
  });
  const [lesson, setLesson] = useState<TopicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [quizMessage, setQuizMessage] = useState('');

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  useEffect(() => {
    let isMounted = true;
    async function fetchLesson() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/topics/${topicId}`);
        if (res.ok) {
          const data: TopicDetail = await res.json();
          if (isMounted) setLesson(data);
        }
      } catch (err) {
        console.warn('Backend unavailable, using default view');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchLesson();
    return () => { isMounted = false; };
  }, [topicId]);

  const saveNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!note.trim()) {
      setNoteMessage('Hãy viết một ghi chú trước khi lưu.');
      return;
    }
    localStorage.setItem(`adaptive-history-note-${topicId}`, note.trim());
    setNoteMessage('Ghi chú đã được lưu vào sổ tay học tập trên thiết bị này.');
  };

  const checkLesson = () => {
    setQuizMessage('Đang chuẩn bị đề thi thích ứng CAT cho chủ đề này...');
    localStorage.setItem('ah_selected_topic_id', topicId);
    window.setTimeout(() => go('cat'), 500);
  };

  // Tách nội dung Markdown thành các phần (01. Bối cảnh, 02. Diễn biến, 03. Kết quả, 04. Bài học)
  const parseMarkdownSections = (md?: string) => {
    if (!md) return { context: '', campaign: '', outcomes: '', lessons: '' };
    const parts = md.split(/##\s+/);
    let context = '', campaign = '', outcomes = '', lessons = '';
    for (const part of parts) {
      if (part.includes('Bối cảnh')) context = part.replace(/01\.\s*Bối cảnh[^\n]*\n/, '').trim();
      else if (part.includes('Diễn biến')) campaign = part.replace(/02\.\s*Diễn biến[^\n]*\n/, '').trim();
      else if (part.includes('Kết quả')) outcomes = part.replace(/03\.\s*Kết quả[^\n]*\n/, '').trim();
      else if (part.includes('Bài học') || part.includes('Tư liệu')) lessons = part.replace(/04\.\s*Bài học[^\n]*\n/, '').trim();
    }
    return { context, campaign, outcomes, lessons };
  };

  const sections = parseMarkdownSections(lesson?.content_markdown);

  return (
    <div className="lesson-page" style={{ '--lesson-paper': `url(${paper})`, '--lesson-pattern': `url(${pattern})`, '--lesson-footer': `url(${footerPattern})` } as CSSProperties}>
      <header className="lesson-masthead">
        <img className="lesson-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="lesson-masthead__motif" src={historyMotif} alt="" />
        <img className="lesson-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="lesson-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <nav className={`lesson-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button className="lesson-nav__toggle" onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen}>
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="lesson-nav__items">
          {[
            ['Trang chủ', 'home'],
            ['Bản đồ tri thức', 'map'],
            ['Bài học chi tiết', 'lessons'],
            ['Kiểm tra CAT', 'cat'],
            ['Gia sư AI', 'chat'],
            ['Sổ tay', 'notebook']
          ].map(([label, tab]) => (
            <button key={tab} className={tab === 'lessons' ? 'is-current' : ''} onClick={() => go(tab)}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="lesson-content">
        <p className="lesson-breadcrumb">
          Trang chủ / Cổng học sinh / {lesson?.title || 'Chiến thắng Điện Biên Phủ 1954'}
        </p>

        <div className="lesson-heading">
          <h2>{lesson?.title || 'Chiến thắng Điện Biên Phủ 1954'}</h2>
          <p>
            Niên đại: <strong>{lesson?.historical_date || '1954-05-07'}</strong> · 
            Mã chủ đề: <code>{lesson?.code || 'TOPIC_FR_07'}</code> · 
            Trọng số tri thức: {lesson?.importance_weight || 1.5}
          </p>
        </div>

        <div className="lesson-layout">
          <div className="lesson-main-column">
            {/* 01. TỔNG QUAN & TÓM TẮT */}
            <section id="summary" className="lesson-panel">
              <h3 className="lesson-panel__title">01 · Bối cảnh &amp; Tổng quan sự kiện</h3>
              <div className="lesson-panel__body lesson-summary">
                <figure className="lesson-hero-image">
                  <img src={dienBienPhu} alt="Tư liệu chiến dịch lịch sử" />
                  <figcaption>Tư liệu chiến trường lịch sử Việt Nam.</figcaption>
                </figure>
                <p className="lesson-lead">
                  {lesson?.summary || 'Chiến dịch lịch sử đỉnh cao, đập tan tập đoàn cứ điểm mạnh nhất Đông Dương của thực dân Pháp.'}
                </p>

                {sections.context && (
                  <div style={{ whiteSpace: 'pre-line', marginTop: 12, lineHeight: 1.6, color: '#3f3830' }}>
                    {sections.context}
                  </div>
                )}

                <div className="lesson-meta" style={{ marginTop: 16 }}>
                  <strong>{lesson?.questions_count ? `${lesson.questions_count} câu hỏi trong ngân hàng đề` : 'Ngân hàng đề thi CAT sẵn sàng'}</strong>
                  <button className="lesson-button lesson-button--primary" onClick={checkLesson}>
                    Làm bài kiểm tra thích ứng (CAT)
                  </button>
                </div>
                {quizMessage && <p className="lesson-status" role="status">{quizMessage}</p>}
              </div>
            </section>

            {/* 02. DIỄN BIẾN CHÍNH */}
            <section id="campaign" className="lesson-panel">
              <h3 className="lesson-panel__title">02 · Diễn biến sự kiện</h3>
              <div className="lesson-panel__body" style={{ whiteSpace: 'pre-line', lineHeight: 1.7, color: '#3f3830' }}>
                {sections.campaign || 'Nội dung chi tiết các đợt tiến công và diễn biến trận đánh đang được nạp từ cơ sở dữ liệu.'}
              </div>
            </section>

            {/* 03. KẾT QUẢ & Ý NGHĨA */}
            <section id="outcomes" className="lesson-panel">
              <h3 className="lesson-panel__title">03 · Kết quả &amp; Ý nghĩa lịch sử</h3>
              <div className="lesson-panel__body lesson-prose lesson-outcomes" style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>
                {sections.outcomes || 'Thắng lợi khẳng định sức mạnh của chiến tranh nhân dân dưới sự lãnh đạo tài tình của Đảng và Bác Hồ.'}
              </div>
            </section>

            {/* 04. BÀI HỌC KINH NGHIỆM & TƯ LIỆU */}
            {sections.lessons && (
              <section id="lessons" className="lesson-panel">
                <h3 className="lesson-panel__title">04 · Bài học kinh nghiệm &amp; Tư liệu trích dẫn</h3>
                <div className="lesson-panel__body" style={{ whiteSpace: 'pre-line', lineHeight: 1.7, fontStyle: 'italic', background: '#fffdf5', padding: 16, borderRadius: 8, borderLeft: '4px solid #b84037' }}>
                  {sections.lessons}
                </div>
              </section>
            )}

            {/* GHI CHÚ BÀI HỌC CỦA HỌC SINH */}
            <section className="lesson-panel">
              <h3 className="lesson-panel__title">Sổ tay ghi chép cá nhân</h3>
              <div className="lesson-panel__body">
                <form onSubmit={saveNote}>
                  <textarea
                    rows={3}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #d1c7bc', font: '14px Roboto, sans-serif' }}
                    placeholder="Ghi lại các mốc thời gian hoặc nhận định quan trọng để ôn tập trước kỳ thi..."
                    value={note}
                    onChange={e => setNote(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 10, marginTop: 8, alignItems: 'center' }}>
                    <button type="submit" className="lesson-button lesson-button--primary">
                      Lưu vào sổ tay
                    </button>
                    {noteMessage && <span style={{ fontSize: 13, color: '#15803d' }}>{noteMessage}</span>}
                  </div>
                </form>
              </div>
            </section>
          </div>

          {/* SIDEBAR: ĐIỀU KIỆN TIÊN QUYẾT & BÀI HỌC LIÊN QUAN */}
          <aside className="lesson-sidebar">
            <section className="lesson-panel">
              <h3 className="lesson-panel__title">Chủ đề tiên quyết</h3>
              <div className="lesson-panel__body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {lesson?.prerequisites && lesson.prerequisites.length > 0 ? (
                  lesson.prerequisites.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setTopicId(p.id);
                        localStorage.setItem('ah_selected_topic_id', p.id);
                      }}
                      style={{
                        padding: '10px 12px',
                        textAlign: 'left',
                        background: '#fbf8f3',
                        border: '1px solid #e0d5c5',
                        borderRadius: 8,
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ fontSize: 11, color: '#9a3412', fontWeight: 700 }}>{p.code}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#2b2520' }}>{p.title}</div>
                      <div style={{ fontSize: 11, color: '#78716c' }}>Quan hệ: {p.relation_type}</div>
                    </button>
                  ))
                ) : (
                  <p style={{ margin: 0, fontSize: 13, color: '#78716c' }}>
                    Chủ đề này là mắt xích khởi đầu trong chuỗi chiến dịch.
                  </p>
                )}

                <button
                  onClick={() => go('map')}
                  style={{
                    marginTop: 12,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: '#7c1c1c',
                    color: '#fff',
                    border: 'none',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  ← Quay lại Bản đồ tri thức DAG
                </button>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <div className="history-footer-gap" />
      <footer className="history-footer" style={{ '--footer-pattern': `url(${footerPattern})` } as CSSProperties}>
        <div>
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
        </div>
        <div>
          <h3>Hệ Thống Học Tập Thích Ứng Môn Lịch Sử</h3>
          <p>Đồ án Tốt nghiệp CNTT - Học viện Công nghệ Bưu chính Viễn thông (PTIT)</p>
        </div>
      </footer>
    </div>
  );
}
