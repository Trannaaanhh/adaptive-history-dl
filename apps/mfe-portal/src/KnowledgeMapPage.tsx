import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import { contentGraphApi, type GraphEdgeDto, type GraphDto, type PeriodDto, type TopicDto } from './contentGraphApi';
import './KnowledgeMapPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type MapProps = Pick<RemoteAppProps, 'onNavigate'>;
type EventNode = { id: string; code: string; title: string; year: string; x: number; y: number };
const edgeClass = (edge: GraphEdgeDto) => 'edge-' + edge.relation_type.toLowerCase();
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Không tải được dữ liệu bản đồ.';

export default function KnowledgeMapPage({ onNavigate }: MapProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [periods, setPeriods] = useState<PeriodDto[]>([]);
  const [graph, setGraph] = useState<GraphDto>({ nodes: [], edges: [] });
  const [topics, setTopics] = useState<TopicDto[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<TopicDto | null>(null);
  const [periodId, setPeriodId] = useState('');
  const [selectedId, setSelectedId] = useState(() => sessionStorage.getItem('module2:selected-topic') || '');
  const [zoom, setZoom] = useState(1);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const jump = (tab: string) => onNavigate?.(tab);
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([contentGraphApi.graph(), contentGraphApi.periods(), contentGraphApi.topics()])
      .then(([nextGraph, nextPeriods, nextTopics]) => {
        if (!active) return;
        setGraph(nextGraph);
        setPeriods(nextPeriods);
        setTopics(nextTopics);
        setPeriodId(current => current || nextGraph.nodes.find(node => node.id === selectedId)?.period_id || nextPeriods[0]?.id || '');
        setLoadError('');
      })
      .catch(error => { if (active) setLoadError(errorText(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const nodes = useMemo<EventNode[]>(() => graph.nodes
    .filter(node => node.period_id === periodId)
    .sort((a, b) => a.coordinate_x - b.coordinate_x || a.code.localeCompare(b.code))
    .map((node, index) => {
      const topic = topics.find(item => item.id === node.id);
      return {
        id: node.id,
        code: node.code,
        title: node.title,
        year: topic?.event_date?.match(/\d{4}/)?.[0] || '',
        x: 35 + (index % 3) * 290,
        y: 35 + Math.floor(index / 3) * 155,
      };
    }), [graph.nodes, periodId, topics]);
  const nodeById = useMemo(() => new Map(nodes.map(node => [node.id, node])), [nodes]);
  const edges = useMemo(() => graph.edges.filter(edge => nodeById.has(edge.source) && nodeById.has(edge.target)), [graph.edges, nodeById]);
  const selected = nodes.find(node => node.id === selectedId) ?? nodes[0];
  const activeTopic = selectedTopic?.id === selected?.id ? selectedTopic : null;
  const canvasHeight = Math.max(720, Math.ceil(nodes.length / 3) * 155 + 80);
  useEffect(() => {
    if (!selected || selected.id === selectedTopic?.id) return;
    let active = true;
    contentGraphApi.topic(selected.id)
      .then(topic => { if (active) setSelectedTopic(topic); })
      .catch(error => { if (active) setLoadError(errorText(error)); });
    return () => { active = false; };
  }, [selected?.id, selectedTopic?.id]);
  const selectTopic = (id: string) => {
    setSelectedId(id);
    sessionStorage.setItem('module2:selected-topic', id);
    setSelectedTopic(null);
  };
  const prerequisites = selected ? edges.filter(edge => edge.target === selected.id && edge.relation_type === 'PREREQUISITE') : [];
  const period = periods.find(item => item.id === periodId);
  const openLesson = () => {
    if (selected) sessionStorage.setItem('module2:selected-topic', selected.id);
    jump('lessons');
  };

  return <div className="knowledge-page" style={{ '--knowledge-paper': `url(${paper})`, '--knowledge-pattern': `url(${pattern})`, '--knowledge-footer': `url(${footerPattern})` } as CSSProperties}>
    <header className="knowledge-masthead">
      <img className="knowledge-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
      <img className="knowledge-masthead__motif" src={historyMotif} alt="" />
      <img className="knowledge-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
      <div className="knowledge-masthead__inner"><p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span></div>
    </header>
    <nav className={`knowledge-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
      <button className="knowledge-nav__toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}><span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng</button>
      <div className="knowledge-nav__items">{[['Trang chủ', 'home'], ['Bản đồ', 'map'], ['Bài học', 'lessons'], ['Bài tập', 'cat'], ['Gia sư', 'chat'], ['Sổ tay', 'notebook']].map(([label, tab]) => <button className={tab === 'map' ? 'is-current' : ''} key={tab} onClick={() => tab === 'home' ? jump('map') : jump(tab)}>{label}</button>)}</div>
    </nav>

    <main className="knowledge-content">
      <p className="knowledge-breadcrumb">Trang chủ / Cổng học sinh / Bản đồ tri thức của Minh Anh</p>
      <div className="knowledge-intro"><h2>Bản đồ tri thức của Minh Anh</h2><p>Kết nối sự kiện lịch sử từ dữ liệu Core API. Mức mastery sẽ xuất hiện khi có dữ liệu tiến độ học.</p></div>
      {loadError && <p role="alert" className="knowledge-map-note">{loadError}</p>}
      {loading && <p role="status" className="knowledge-map-note">Đang tải dữ liệu bản đồ…</p>}
      <div className="knowledge-layout">
        <div className="knowledge-main-column">
          <section className="knowledge-panel knowledge-journey">
            <h3 className="knowledge-panel__title">Hành trình tri thức</h3>
            <div className="knowledge-panel__body">
              <div className="knowledge-controls" aria-label="Điều khiển bản đồ">
                {periods.map(item => <button key={item.id} className={periodId === item.id ? 'selected' : ''} onClick={() => { setPeriodId(item.id); const first = graph.nodes.find(node => node.period_id === item.id); if (first) selectTopic(first.id); }}>{item.start_year}–{item.end_year}</button>)}
                <span className="knowledge-control-divider" />
                <button className="knowledge-zoom-value" aria-label="Mức thu phóng hiện tại">{Math.round(zoom * 100)}%</button>
                <button aria-label="Thu nhỏ" onClick={() => setZoom(value => Math.max(.75, +(value - .1).toFixed(1)))}>−</button>
                <button aria-label="Phóng to" onClick={() => setZoom(value => Math.min(1.25, +(value + .1).toFixed(1)))}>＋</button>
                <button className="knowledge-fit" onClick={() => setZoom(1)}>Về trung tâm</button>
              </div>
              <div className="knowledge-map-viewport">
                <div className="knowledge-map-canvas" style={{ height: canvasHeight, transform: `scale(${zoom})` }}>
                  <svg className="knowledge-connectors" viewBox={'0 0 900 ' + canvasHeight} preserveAspectRatio="none" aria-hidden="true">
                    {edges.map(edge => {
                      const a = nodeById.get(edge.source); const b = nodeById.get(edge.target);
                      if (!a || !b) return null;
                      const x1 = a.x + 125; const y1 = a.y + 54; const x2 = b.x + 125; const y2 = b.y + 54; const mid = (y1 + y2) / 2;
                      return <path key={edge.id} className={edgeClass(edge)} d={'M ' + x1 + ' ' + y1 + ' V ' + mid + ' H ' + x2 + ' V ' + y2} />;
                    })}
                  </svg>
                  {nodes.map(node => <button key={node.id} className={'knowledge-node locked' + (selected?.id === node.id ? ' is-active' : '')} style={{ left: node.x, top: node.y }} onClick={() => selectTopic(node.id)} aria-pressed={selected?.id === node.id}>
                    <span><strong>{node.title}</strong><small>{node.year || period?.name}</small></span><b>—</b>
                  </button>)}
                </div>
              </div>
              <div className="knowledge-legend"><span><i className="locked" /> Mastery chưa có dữ liệu</span><span>{edges.length} cạnh trong thời kỳ</span></div>
              {selected && <p className="knowledge-map-note">Chủ đề đang chọn: {selected.title}. Mastery cá nhân chưa được cung cấp bởi API đồ thị.</p>}
            </div>
          </section>

          <section className="knowledge-panel knowledge-roadmap">
            <h3 className="knowledge-panel__title">Lộ trình gợi ý</h3>
            <div className="knowledge-panel__body">
              <div className="knowledge-stat-grid"><article><b>{nodes.length}</b><strong>Chủ đề</strong><span>Thời kỳ {period ? period.start_year + '–' + period.end_year : '—'}</span></article><article><b>{activeTopic?.event_date || '—'}</b><strong>{selected?.title || 'Chưa chọn chủ đề'}</strong><span>{activeTopic?.location || 'Chưa có địa điểm'}</span></article><article><b>{prerequisites.length}</b><strong>Quan hệ tiên quyết</strong><span>Đang nối vào chủ đề được chọn</span></article></div>
              <div className="knowledge-tip">Dữ liệu nội dung được tải từ Core API. Tiến độ cá nhân chưa có endpoint trong phần đồ thị hiện tại.</div>
              <div className="knowledge-actions"><button className="knowledge-button primary" onClick={openLesson} disabled={!selected}>Đọc bài học</button><button className="knowledge-button" onClick={() => jump('cat')}>Kiểm tra CAT</button></div>
            </div>
          </section>

          <section className="knowledge-panel knowledge-next-period">
            <h3 className="knowledge-panel__title">Thời kỳ tiếp theo</h3>
            <div className="knowledge-panel__body"><p>{periods.find(item => item.id !== periodId)?.name || 'Đã hiển thị toàn bộ thời kỳ trong bộ dữ liệu.'}</p><small>Chọn một thời kỳ phía trên để xem các chủ đề và quan hệ của thời kỳ đó.</small></div>
          </section>
        </div>

        <aside className="knowledge-sidebar">
          <section className="knowledge-panel knowledge-account"><h3 className="knowledge-panel__title">Tài khoản</h3><div className="knowledge-panel__body"><strong>Nguyễn Minh Anh</strong><b>Học sinh</b><span>THPT Nguyễn Du • Lớp 12A1</span><small>Dữ liệu minh họa • 12/10/2026</small><button className="knowledge-button" onClick={() => jump('profile')}>Hồ sơ &amp; bảo mật</button></div></section>
          <section className="knowledge-panel knowledge-event"><h3 className="knowledge-panel__title">Sự kiện đã chọn</h3><div className="knowledge-panel__body"><strong>{selected?.title || 'Chưa có chủ đề'}</strong><b className="knowledge-mastery locked">Mastery chưa có dữ liệu</b><p>{activeTopic?.event_date || selected?.year || ''}{activeTopic?.location ? ' · ' + activeTopic.location : ''}</p><p>{activeTopic?.summary || 'Chọn một chủ đề để xem tóm tắt.'}</p><p>Tiên quyết: {prerequisites.length ? prerequisites.map(edge => nodeById.get(edge.source)?.title).filter(Boolean).join(' · ') : 'Chưa có cạnh tiên quyết trong thời kỳ này'}.</p><button className="knowledge-button primary" onClick={openLesson} disabled={!selected}>Đọc bài học</button><button className="knowledge-button" onClick={() => jump('cat')}>Kiểm tra CAT</button></div></section>
          <section className="knowledge-panel"><h3 className="knowledge-panel__title">Truy cập nhanh</h3><div className="knowledge-panel__body knowledge-quick-links">{[['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'lessons'], ['Ôn tập 3 phút', 'review'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Bài tập & tiến độ', 'assignments']].map(([label, tab]) => <button key={label} onClick={() => jump(tab)}>{label}<span aria-hidden="true">›</span></button>)}</div></section>
        </aside>
      </div>
    </main>
    <div className="knowledge-footer-gap" />
    <footer className="knowledge-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Giao diện minh họa cho hoạt động học tập</p></div></footer>
  </div>;
}
