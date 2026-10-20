import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import { contentGraphApi, type GraphDto, type TopicDto } from './contentGraphApi';
import './LessonDetailPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type LessonProps = Pick<RemoteAppProps, 'onNavigate'>;

const sections = [
  ['summary', '01 · Bối cảnh'],
  ['context', '02 · Diễn biến'],
  ['campaign', '03 · Kết quả & ý nghĩa'],
  ['sources', '04 · Tư liệu & ghi chú'],
];

function renderLessonMarkdown(markdown: string) {
  return markdown.split(/\r?\n/).map((line, index) => {
    const text = line.trim();
    if (!text) return null;
    if (text.startsWith('### ')) return <h4 key={index}>{text.slice(4)}</h4>;
    if (text.startsWith('## ')) return <h3 key={index}>{text.slice(3)}</h3>;
    if (text.startsWith('# ')) return <h2 key={index}>{text.slice(2)}</h2>;
    if (/^[-*] /.test(text)) return <p key={index}>• {text.slice(2)}</p>;
    return <p key={index}>{text}</p>;
  });
}

export default function LessonDetailPage({ onNavigate }: LessonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaMode, setMediaMode] = useState<'audio' | 'video' | null>(null);
  const [topic, setTopic] = useState<TopicDto | null>(null);
  const [relatedTopics, setRelatedTopics] = useState<Array<{ id: string; title: string; relation: string }>>([]);
  const [loadError, setLoadError] = useState('');
  const [note, setNote] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [quizMessage, setQuizMessage] = useState('');

  const go = (tab: string) => {
    const routes: Record<string, string> = { home: 'map', notebook: 'map', map: 'map', lessons: 'lessons', cat: 'cat', chat: 'chat', profile: 'profile' };
    onNavigate?.(routes[tab] ?? tab);
  };

  const saveNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!note.trim()) {
      setNoteMessage('Hãy viết một ghi chú trước khi lưu.');
      return;
    }
    localStorage.setItem('adaptive-history-topic-note:' + (topic?.id || 'current'), note.trim());
    setNoteMessage('Ghi chú đã được lưu trên thiết bị này.');
  };

  const checkLesson = () => {
    setQuizMessage('Bài học đã sẵn sàng. Chuyển sang phần kiểm tra thích ứng để luyện tập.');
    window.setTimeout(() => go('cat'), 500);
  };

  useEffect(() => {
    let active = true;
    const selectedId = sessionStorage.getItem('module2:selected-topic');
    const loadTopic = selectedId
      ? contentGraphApi.topic(selectedId)
      : contentGraphApi.topics().then(items => items.find(item => item.code === 'TOPIC_DIEN_BIEN_PHU') || items[0]);
    loadTopic.then(item => {
      if (!active) return;
      if (!item) throw new Error('Chưa có chủ đề trong Core API.');
      setTopic(item);
      setLoadError('');
    }).catch(error => {
      if (active) setLoadError(error instanceof Error ? error.message : 'Không tải được bài học.');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!topic) return;
    let active = true;
    Promise.all([contentGraphApi.graph(), contentGraphApi.topics()]).then(([graph, topics]) => {
      if (!active) return;
      const adjacent = (graph as GraphDto).edges
        .filter(edge => edge.source === topic.id || edge.target === topic.id)
        .map(edge => {
          const id = edge.source === topic.id ? edge.target : edge.source;
          const relation = edge.relation_type === 'PREREQUISITE' ? 'Tiên quyết' : edge.relation_type === 'CAUSAL' ? 'Nhân quả' : 'Tiếp nối';
          return { id, relation, title: topics.find(item => item.id === id)?.title || '' };
        })
        .filter(item => item.title);
      setRelatedTopics(adjacent);
    }).catch(reason => {
      if (active) setLoadError(reason instanceof Error ? reason.message : 'Không tải được quan hệ chủ đề.');
    });
    return () => { active = false; };
  }, [topic?.id]);

  return <div className="lesson-page" style={{ '--lesson-paper': `url(${paper})`, '--lesson-pattern': `url(${pattern})`, '--lesson-footer': `url(${footerPattern})` } as CSSProperties}>
    <header className="lesson-masthead">
      <img className="lesson-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
      <img className="lesson-masthead__motif" src={historyMotif} alt="" />
      <img className="lesson-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
      <div className="lesson-masthead__inner"><p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span></div>
    </header>
    <nav className={`lesson-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
      <button className="lesson-nav__toggle" onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen}><span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng</button>
      <div className="lesson-nav__items">{[['Trang chủ', 'home'], ['Bản đồ', 'map'], ['Bài học', 'lessons'], ['Bài tập', 'cat'], ['Gia sư', 'chat'], ['Sổ tay', 'notebook']].map(([label, tab]) => <button className={tab === 'lessons' ? 'is-current' : ''} key={tab} onClick={() => go(tab)}>{label}</button>)}</div>
    </nav>

    <main className="lesson-content">
      <p className="lesson-breadcrumb">Trang chủ / Cổng học sinh / {topic?.title || 'Bài học'}</p>
      <div className="lesson-heading"><h2>{topic?.title || 'Bài học'}</h2><p>{topic?.event_date || ''}{topic?.location ? ' · ' + topic.location : ''}</p></div>
      <div className="lesson-layout">
        <div className="lesson-main-column">
          {loadError && <p role="alert" className="lesson-status">{loadError}</p>}
          {!topic && !loadError && <p role="status" className="lesson-status">Đang tải bài học…</p>}
          {topic && <>
            <section id="summary" className="lesson-panel">
              <h3 className="lesson-panel__title">Tóm tắt bài học</h3>
              <div className="lesson-panel__body lesson-summary">
                <p className="lesson-lead">{topic.summary}</p>
                <div className="lesson-meta"><strong>{topic.event_date || 'Chủ đề lịch sử'}</strong><span>{topic.location || 'Đang cập nhật địa điểm'}</span><button className="lesson-button lesson-button--primary" onClick={checkLesson}>Làm kiểm tra CAT</button></div>
                {quizMessage && <p className="lesson-status" role="status">{quizMessage}</p>}
              </div>
            </section>
            <section id="context" className="lesson-panel">
              <h3 className="lesson-panel__title">Nội dung bài học</h3>
              <div id="campaign" className="lesson-panel__body lesson-prose">{topic.content_markdown ? renderLessonMarkdown(topic.content_markdown) : <p>Nội dung bài học chưa được cập nhật.</p>}</div>
            </section>
          </>}

          <section id="sources" className="lesson-panel">
            <h3 className="lesson-panel__title">Tư liệu đa phương tiện</h3>
            <div className="lesson-panel__body">
              <div className="lesson-media-grid">
                <article><strong>Ảnh · Hồi ký Điện Biên</strong><span>Ảnh tư liệu chiến trường · 01 ảnh</span><button className="lesson-button" onClick={() => setMediaMode('audio')}>Mở bài đọc</button></article>
                <article><strong>Audio · 56 ngày đêm</strong><span>{mediaMode === 'audio' ? 'Chưa có tệp audio trong bộ tài nguyên hiện tại.' : '00:00 / 04:32'}</span><button className="lesson-button" onClick={() => setMediaMode('audio')}>{mediaMode === 'audio' ? 'Đã chọn audio' : 'Nghe thuyết minh'}</button></article>
                <article><strong>Video · Diễn biến chiến dịch</strong><span>{mediaMode === 'video' ? 'Chưa có tệp video trong bộ tài nguyên hiện tại.' : 'Tư liệu lịch sử · 06:15'}</span><button className="lesson-button" onClick={() => setMediaMode('video')}>{mediaMode === 'video' ? 'Đã chọn video' : 'Xem video'}</button></article>
              </div>
              <p className="lesson-source-note">Ảnh minh họa được lưu trong tài nguyên dự án. Audio và video sẽ được bật khi có tệp nguồn phù hợp.</p>
            </div>
          </section>

          <section className="lesson-panel">
            <h3 className="lesson-panel__title">Ghi chú của em</h3>
            <form className="lesson-panel__body lesson-note-form" onSubmit={saveNote}>
              <label htmlFor="lesson-note">Ghi chú bài học</label>
              <textarea id="lesson-note" value={note} onChange={event => setNote(event.target.value)} placeholder="Ghi lại bài học, mốc thời gian và kết quả chiến dịch Điện Biên Phủ..." rows={4} />
              <div className="lesson-note-actions"><button type="submit" className="lesson-button lesson-button--primary">Lưu vào sổ tay</button><button type="button" className="lesson-button" onClick={checkLesson}>Làm kiểm tra</button></div>
              {noteMessage && <p className="lesson-status" role="status">{noteMessage}</p>}
            </form>
          </section>
        </div>

        <aside className="lesson-sidebar">
          <section className="lesson-panel lesson-account"><h3 className="lesson-panel__title">Tài khoản</h3><div className="lesson-panel__body"><strong>Nguyễn Minh Anh</strong><b>Học sinh</b><span>THPT Nguyễn Du · Lớp 12A1</span><small>Dữ liệu minh họa · 12/10/2026</small><button className="lesson-button" onClick={() => go('profile')}>Hồ sơ &amp; bảo mật</button></div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Trong bài này</h3><div className="lesson-panel__body lesson-toc">{sections.map(([id, label]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{label}</button>)}</div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Bài liên quan</h3><div className="lesson-panel__body lesson-related">{relatedTopics.length ? relatedTopics.map(item => <article key={item.id}><strong>{item.title}</strong><small>{item.relation}</small><button onClick={() => { sessionStorage.setItem('module2:selected-topic', item.id); setTopic(null); contentGraphApi.topic(item.id).then(setTopic).catch(reason => setLoadError(reason instanceof Error ? reason.message : 'Không tải được chủ đề.')); }}>Mở bài</button></article>) : <p>Chưa có chủ đề liên quan trong đồ thị.</p>}</div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Truy cập nhanh</h3><div className="lesson-panel__body lesson-quick-links">{[['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'lessons'], ['Ôn tập 3 phút', 'cat'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Bài tập & tiến độ', 'cat']].map(([label, tab]) => <button key={label} onClick={() => go(tab)}>{label}<span aria-hidden="true">›</span></button>)}</div></section>
        </aside>
      </div>
    </main>
    <div className="lesson-footer-gap" />
    <footer className="lesson-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử · 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng · Một hành trình tri thức</h3><p>Học sinh · Giáo viên · Quản trị viên</p><p>Học tập thích ứng và kết nối tri thức lịch sử</p></div></footer>
  </div>;
}
