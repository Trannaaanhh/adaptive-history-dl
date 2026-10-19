import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import ReactMarkdown from 'react-markdown';
import type { DemoAccount, GraphNode, Period, RemoteAppProps, TopicDetail } from '@adaptive-history/shared-types';
import { getDemoAccount, getGraph, getTopic, listPeriods } from '@adaptive-history/shared-api';
import paper from '../../shell/src/assets/figma-home/paper.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';
import dienBienPhuPhoto from '../../shell/src/assets/figma-home/dien-bien-phu.png';
import './LessonDetailPage.css';

type LessonProps = Pick<RemoteAppProps, 'onNavigate'>;
type PageState = 'loading' | 'ready' | 'error' | 'empty' | 'not-found';
type TopicLink = { node: GraphNode; relation: string };

function readTopicIdFromUrl(): string {
  return new URLSearchParams(window.location.search).get('topicId')?.trim() ?? '';
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && error.status === 404;
}

export default function LessonDetailPage({ onNavigate }: LessonProps) {
  const [topicId, setTopicId] = useState(readTopicIdFromUrl);
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [periodName, setPeriodName] = useState('');
  const [prerequisites, setPrerequisites] = useState<TopicLink[]>([]);
  const [pageState, setPageState] = useState<PageState>(topicId ? 'loading' : 'empty');
  const [errorMessage, setErrorMessage] = useState('');
  const [studentAccount, setStudentAccount] = useState<DemoAccount | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    void getDemoAccount('STUDENT').then(setStudentAccount).catch(() => setStudentAccount(null));
  }, []);

  const loadLesson = useCallback(async () => {
    const requestedId = readTopicIdFromUrl() || topicId;
    if (!requestedId) {
      setTopic(null);
      setPageState('empty');
      return;
    }

    setTopicId(requestedId);
    setPageState('loading');
    setErrorMessage('');
    try {
      const detail = await getTopic(requestedId);
      const [periods, graph] = await Promise.all([
        listPeriods(),
        getGraph({ period_id: detail.period_id }),
      ]);
      const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
      setTopic(detail);
      setPeriodName(periods.find((period: Period) => period.id === detail.period_id)?.name ?? '');
      setPrerequisites(graph.edges
        .filter((edge) => edge.target === requestedId)
        .flatMap((edge) => {
          const node = nodeById.get(edge.source);
          return node ? [{ node, relation: edge.relation_type }] : [];
        }));
      setPageState('ready');
    } catch (error) {
      setTopic(null);
      setPrerequisites([]);
      if (isNotFound(error)) {
        setPageState('not-found');
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Không thể tải bài học.');
        setPageState('error');
      }
    }
  }, [topicId]);

  useEffect(() => { void loadLesson(); }, [loadLesson]);

  useEffect(() => {
    const syncTopicFromUrl = () => {
      const nextId = readTopicIdFromUrl();
      setTopicId(nextId);
      if (!nextId) setPageState('empty');
    };
    window.addEventListener('popstate', syncTopicFromUrl);
    return () => window.removeEventListener('popstate', syncTopicFromUrl);
  }, []);

  const goToMap = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('topicId');
    window.history.replaceState(window.history.state, '', url);
    onNavigate?.('map');
  };

  const openRelatedTopic = (id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('topicId', id);
    window.history.pushState({ ...window.history.state, topicId: id }, '', url);
    setTopicId(id);
  };

  const sections = useMemo(() => splitLessonSections(topic?.content_markdown ?? ''), [topic?.content_markdown]);
  const pageArt = {
    '--lesson-paper': `url(${paper})`,
    '--lesson-footer': `url(${footerPattern})`,
  } as CSSProperties;
  const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const quickLinks = [
    ['Bản đồ tri thức', 'map'], ['Bài học', 'lessons'], ['Bài tập CAT', 'cat'],
    ['Gia sư lịch sử', 'chat'], ['Sổ tay', 'notebook'],
  ] as const;

  return <div className="lesson-page" style={pageArt}>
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
    <nav className="lesson-nav" aria-label="Điều hướng bài học">
      <div className="lesson-nav__items">
        {(['Trang chủ', 'Bản đồ', 'Bài học', 'Bài tập', 'Gia sư', 'Sổ tay'] as const).map((label, index) => {
          const tabs = ['home', 'map', 'lessons', 'cat', 'chat', 'notebook'];
          return <button key={label} type="button" className={index === 2 ? 'is-current' : ''}
            onClick={() => index === 1 ? goToMap() : onNavigate?.(tabs[index])}>{label}</button>;
        })}
      </div>
    </nav>
    <main className="lesson-content lesson-content--detail">
      <p className="lesson-breadcrumb"><button type="button" onClick={() => onNavigate?.('home')}>Trang chủ</button> <span>/</span> <button type="button" onClick={goToMap}>Cổng học sinh</button> <span>/</span> Bài học</p>

      {pageState === 'loading' && <div className="lesson-state" role="status">Đang tải bài học…</div>}
      {pageState === 'error' && <div className="lesson-state lesson-state--error" role="alert"><p>{errorMessage}</p><button className="lesson-button lesson-button--primary" onClick={() => void loadLesson()}>Thử lại</button></div>}
      {pageState === 'empty' && <div className="lesson-state"><h1>Chưa có bài học để hiển thị</h1><p>{topicId ? 'Không tìm thấy bài học này.' : 'Hãy chọn một chủ đề từ bản đồ tri thức.'}</p><button className="lesson-button lesson-button--primary" onClick={goToMap}>Quay lại bản đồ</button></div>}
      {pageState === 'not-found' && <div className="lesson-state lesson-state--error" role="status"><span className="lesson-state__code">404</span><h1>Không tìm thấy bài học</h1><p>Chủ đề trong đường dẫn không tồn tại hoặc đã bị xóa.</p><button className="lesson-button lesson-button--primary" onClick={goToMap}>Quay lại bản đồ</button></div>}

      {pageState === 'ready' && topic && <>
        <div className="lesson-heading">
          <span className="lesson-heading__eyebrow">{periodName || 'Bài học lịch sử'}</span>
          <h1>{topic.title}</h1>
          <p><code>{topic.code}</code>{topic.event_date && <span>{topic.event_date}</span>}{topic.location && <span>{topic.location}</span>}{periodName && <span>{periodName}</span>}</p>
        </div>

        <div className="lesson-layout">
          <div className="lesson-main-column">
          <section className="lesson-panel" aria-labelledby="lesson-summary-title">
              <h2 id="lesson-summary-title" className="lesson-panel__title">Tóm tắt bài học</h2>
              <div className="lesson-panel__body lesson-summary">
                <p className="lesson-lead">{topic.summary}</p>
                <div className="lesson-meta lesson-meta--placeholder">
                  <div><span>Mức độ hiểu bài</span><strong>Chưa có dữ liệu</strong></div>
                  <button type="button" className="lesson-button lesson-button--primary" disabled>Làm kiểm tra CAT</button>
                </div>
              </div>
            </section>

            <section id="lesson-context" className="lesson-panel" aria-labelledby="lesson-context-title">
              <h2 id="lesson-context-title" className="lesson-panel__title">Bối cảnh &amp; Nguyên nhân</h2>
              <div className="lesson-panel__body lesson-prose lesson-markdown">
                {sections.context ? <ReactMarkdown>{sections.context}</ReactMarkdown> : <p className="lesson-empty-content">Chưa có nội dung bối cảnh.</p>}
              </div>
            </section>
            <section id="lesson-events" className="lesson-panel" aria-labelledby="lesson-events-title">
              <h2 id="lesson-events-title" className="lesson-panel__title">Diễn biến chính</h2>
              <div className="lesson-panel__body lesson-prose lesson-markdown">
                {sections.events ? <ReactMarkdown>{sections.events}</ReactMarkdown> : <p className="lesson-empty-content">Chưa có nội dung diễn biến.</p>}
              </div>
            </section>
            <section id="lesson-result" className="lesson-panel" aria-labelledby="lesson-result-title">
              <h2 id="lesson-result-title" className="lesson-panel__title">Kết quả &amp; Ý nghĩa</h2>
              <div className="lesson-panel__body lesson-prose lesson-markdown">
                {sections.result ? <ReactMarkdown>{sections.result}</ReactMarkdown> : <p className="lesson-empty-content">Chưa có nội dung kết quả và ý nghĩa.</p>}
              </div>
            </section>
            <section id="lesson-media" className="lesson-panel" aria-labelledby="lesson-media-title">
              <h2 id="lesson-media-title" className="lesson-panel__title">Tư liệu đa phương tiện</h2>
              <div className="lesson-panel__body lesson-media-grid">
                {topic.title.toLocaleLowerCase('vi').includes('điện biên phủ')
                  ? <article><img src={dienBienPhuPhoto} alt="Tư liệu Chiến dịch Điện Biên Phủ" /><strong>Tư liệu Điện Biên Phủ</strong><span>Ảnh tư liệu đi kèm bài học.</span></article>
                  : <p className="lesson-empty-content">Chưa có tư liệu đa phương tiện cho bài học này.</p>}
              </div>
            </section>
            <section id="lesson-notes" className="lesson-panel" aria-labelledby="lesson-notes-title">
              <h2 id="lesson-notes-title" className="lesson-panel__title">Ghi chú của em</h2>
              <div className="lesson-panel__body lesson-note-form">
                <label htmlFor="lesson-student-note">Ghi lại điều em muốn nhớ</label>
                <textarea id="lesson-student-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Viết ghi chú cho bài học này…" />
                <small>Ghi chú đang ở phiên xem bài học này.</small>
              </div>
            </section>
          </div>

          <aside className="lesson-sidebar">
            <section className="lesson-panel lesson-account" aria-labelledby="lesson-account-title">
              <h2 id="lesson-account-title" className="lesson-panel__title">Tài khoản</h2>
              <div className="lesson-panel__body"><strong>{studentAccount?.full_name ?? 'Nguyễn Minh Anh'}</strong><b>Học sinh</b><span>{studentAccount?.organization ?? 'THPT Nguyễn Du'}{studentAccount?.class_name ? ` • ${studentAccount.class_name}` : ''}</span><small>Dữ liệu tài khoản học tập</small><button type="button" className="lesson-button" onClick={() => onNavigate?.('profile')}>Hồ sơ &amp; bảo mật</button></div>
            </section>
            <section className="lesson-panel" aria-labelledby="lesson-toc-title">
              <h2 id="lesson-toc-title" className="lesson-panel__title">Trong bài này</h2>
              <div className="lesson-panel__body lesson-toc">
                {[
                  ['Tóm tắt bài học', 'lesson-summary-title'], ['Bối cảnh & nguyên nhân', 'lesson-context'],
                  ['Diễn biến chính', 'lesson-events'], ['Kết quả & ý nghĩa', 'lesson-result'],
                  ['Tư liệu đa phương tiện', 'lesson-media'], ['Ghi chú của em', 'lesson-notes'],
                ].map(([label, id]) => <button type="button" key={id} onClick={() => jumpTo(id)}>{label}<span>›</span></button>)}
              </div>
            </section>
            <section className="lesson-panel" aria-labelledby="lesson-related-title">
              <h2 id="lesson-related-title" className="lesson-panel__title">Bài liên quan</h2>
              <div className="lesson-panel__body lesson-related">
                {prerequisites.length ? prerequisites.map(({ node }) => <article key={node.id}><strong>{node.title.normalize('NFC')}</strong><small>Bài cần học trước</small><button type="button" onClick={() => openRelatedTopic(node.id)}>Mở bài học →</button></article>) : <p className="lesson-related__empty">Chưa có chủ đề tiên quyết.</p>}
              </div>
            </section>
            <section className="lesson-panel" aria-labelledby="lesson-quick-title">
              <h2 id="lesson-quick-title" className="lesson-panel__title">Truy cập nhanh</h2>
              <div className="lesson-panel__body lesson-quick-links">
                {quickLinks.map(([label, tab]) => <button key={tab} type="button" onClick={() => tab === 'map' ? goToMap() : onNavigate?.(tab)}><span>{label}</span><span>→</span></button>)}
              </div>
            </section>
          </aside>
        </div>
      </>}
    </main>
    <div className="lesson-footer-gap" />
    <footer className="lesson-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Giao diện học tập theo chương trình Lịch sử Việt Nam</p></div></footer>
  </div>;
}

function splitLessonSections(markdown: string): { context: string; events: string; result: string } {
  const sections = { context: '', events: '', result: '' };
  const matches = [...markdown.matchAll(/^##\s+([^\r\n]+)\r?\n([\s\S]*?)(?=^##\s+|$)/gm)];
  for (const match of matches) {
    const heading = match[1].toLocaleLowerCase('vi');
    if (heading.includes('bối cảnh') || heading.includes('nguyên nhân')) sections.context = match[2].trim();
    else if (heading.includes('diễn biến')) sections.events = match[2].trim();
    else if (heading.includes('kết quả') || heading.includes('ý nghĩa')) sections.result = match[2].trim();
  }
  if (!matches.length) sections.events = markdown;
  return sections;
}

function relationLabel(relation: string): string {
  if (relation === 'PREREQUISITE') return 'Bài cần học trước';
  if (relation === 'CAUSAL') return 'Quan hệ nguyên nhân';
  return 'Mốc thời gian liên tiếp';
}
