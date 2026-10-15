import { useMemo, useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/KnowledgeMapPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type MapProps = Pick<RemoteAppProps, 'onNavigate'>;
type EventNode = { id: string; title: string; year: string; mastery: number | null; x: number; y: number };

const resistance: EventNode[] = [
  { id: 'august', title: 'Cách mạng Tháng Tám', year: '1945', mastery: 92, x: 50, y: 50 },
  { id: 'election', title: 'Toàn quốc kháng chiến', year: '1946', mastery: 88, x: 320, y: 50 },
  { id: 'vietbac', title: 'Việt Bắc Thu–Đông', year: '1947', mastery: 84, x: 590, y: 50 },
  { id: 'border', title: 'Biên Giới Thu–Đông', year: '1950', mastery: 81, x: 320, y: 265 },
  { id: 'nava', title: 'Kế hoạch Nava', year: '1953', mastery: 52, x: 590, y: 265 },
  { id: 'northwest', title: 'Tây Bắc', year: '1952', mastery: 68, x: 50, y: 480 },
  { id: 'dienbien', title: 'Điện Biên Phủ', year: '1954', mastery: 72, x: 320, y: 480 },
  { id: 'geneva', title: 'Hiệp định Genève', year: '1954', mastery: null, x: 590, y: 480 },
];
const reunification: EventNode[] = [
  { id: 'division', title: 'Hiệp định Genève', year: '1954', mastery: 82, x: 50, y: 50 },
  { id: 'dongkhoi', title: 'Phong trào Đồng Khởi', year: '1960', mastery: 76, x: 320, y: 50 },
  { id: 'apbac', title: 'Chiến thắng Ấp Bắc', year: '1963', mastery: 69, x: 590, y: 50 },
  { id: 'tet', title: 'Tổng tiến công Tết Mậu Thân', year: '1968', mastery: 61, x: 320, y: 265 },
  { id: 'paris', title: 'Hiệp định Paris', year: '1973', mastery: 74, x: 590, y: 265 },
  { id: 'spring', title: 'Chiến dịch Tây Nguyên', year: '1975', mastery: 57, x: 50, y: 480 },
  { id: 'hue', title: 'Giải phóng Huế – Đà Nẵng', year: '1975', mastery: 63, x: 320, y: 480 },
  { id: 'hochiminh', title: 'Chiến dịch Hồ Chí Minh', year: '1975', mastery: null, x: 590, y: 480 },
];

const masteryLabel = (value: number | null) => value === null ? 'Khóa' : value >= 80 ? 'Vững' : value >= 60 ? 'Củng cố' : 'Cần ôn';
const masteryClass = (value: number | null) => value === null ? 'locked' : value >= 80 ? 'strong' : value >= 60 ? 'review' : 'weak';

export default function KnowledgeMapPage({ onNavigate }: MapProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [period, setPeriod] = useState<'1945–1954' | '1954–1975'>('1945–1954');
  const [selectedId, setSelectedId] = useState('dienbien');
  const [zoom, setZoom] = useState(1);
  const nodes = period === '1945–1954' ? resistance : reunification;
  const selected = useMemo(() => nodes.find(node => node.id === selectedId) ?? nodes[6], [nodes, selectedId]);
  const connections = [[0, 1], [1, 2], [1, 3], [2, 3], [3, 4], [3, 6], [4, 6], [5, 6], [6, 7]];
  const jump = (tab: string) => onNavigate?.(tab);
  const selectPeriod = (value: '1945–1954' | '1954–1975') => {
    setPeriod(value);
    setSelectedId(value === '1945–1954' ? 'dienbien' : 'paris');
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
      <div className="knowledge-intro"><h2>Bản đồ tri thức của Minh Anh</h2><p>Kết nối sự kiện, theo dõi mức độ làm chủ và chọn bước học tiếp theo. Dữ liệu minh họa dựa trên CAT gần nhất.</p></div>
      <div className="knowledge-layout">
        <div className="knowledge-main-column">
          <section className="knowledge-panel knowledge-journey">
            <h3 className="knowledge-panel__title">Hành trình tri thức</h3>
            <div className="knowledge-panel__body">
              <div className="knowledge-controls" aria-label="Điều khiển bản đồ">
                <button className={period === '1945–1954' ? 'selected' : ''} onClick={() => selectPeriod('1945–1954')}>1945–1954</button>
                <button className={period === '1954–1975' ? 'selected' : ''} onClick={() => selectPeriod('1954–1975')}>1954–1975</button>
                <span className="knowledge-control-divider" />
                <button className="knowledge-zoom-value" aria-label="Mức thu phóng hiện tại">{Math.round(zoom * 100)}%</button>
                <button aria-label="Thu nhỏ" onClick={() => setZoom(value => Math.max(.75, +(value - .1).toFixed(1)))}>−</button>
                <button aria-label="Phóng to" onClick={() => setZoom(value => Math.min(1.25, +(value + .1).toFixed(1)))}>＋</button>
                <button className="knowledge-fit" onClick={() => setZoom(1)}>Về trung tâm</button>
              </div>
              <div className="knowledge-map-viewport">
                <div className="knowledge-map-canvas" style={{ transform: `scale(${zoom})` }}>
                  <svg className="knowledge-connectors" viewBox="0 0 900 720" preserveAspectRatio="none" aria-hidden="true">
                    {connections.map(([from, to]) => {
                      const a = nodes[from]; const b = nodes[to];
                      if (!a || !b) return null;
                      const x1 = a.x + 125; const y1 = a.y + 54; const x2 = b.x + 125; const y2 = b.y + 54; const mid = (y1 + y2) / 2;
                      return <path key={`${from}-${to}`} d={`M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`} />;
                    })}
                  </svg>
                  {nodes.map(node => <button key={node.id} className={`knowledge-node ${masteryClass(node.mastery)} ${selected.id === node.id ? 'is-active' : ''}`} style={{ left: node.x, top: node.y }} onClick={() => setSelectedId(node.id)} aria-pressed={selected.id === node.id}>
                    <span><strong>{node.title}</strong><small>{node.year}</small></span><b>{node.mastery === null ? 'Khóa' : `${node.mastery}%`}</b>
                  </button>)}
                  <div className="knowledge-mini-chart" aria-label="Biểu đồ tiến độ"><i /><i /><i /><i /></div>
                </div>
              </div>
              <div className="knowledge-legend"><span><i className="strong" /> ≥80% · Vững</span><span><i className="review" /> 60–79% · Củng cố</span><span><i className="weak" /> &lt;60% · Cần ôn</span><span><i className="locked" /> Khóa</span></div>
              <p className="knowledge-map-note">Nút chọn: {selected.title} · {selected.mastery === null ? 'Cần hoàn thành kiến thức tiên quyết để mở khóa.' : `Mastery ${selected.mastery}% (${masteryLabel(selected.mastery)}).`} Chọn một sự kiện để xem gợi ý học tập.</p>
            </div>
          </section>

          <section className="knowledge-panel knowledge-roadmap">
            <h3 className="knowledge-panel__title">Lộ trình gợi ý</h3>
            <div className="knowledge-panel__body">
              <div className="knowledge-stat-grid"><article><b>4/8</b><strong>Chủ đề vững</strong><span>Thời kỳ {period}</span></article><article><b>{selected.mastery ?? 0}%</b><strong>{selected.title}</strong><span>Mức độ hiện tại</span></article><article><b>52%</b><strong>Kế hoạch Nava</strong><span>Ưu tiên ôn tập hôm nay</span></article></div>
              <div className="knowledge-tip">Bắt đầu bằng ôn tập Kế hoạch Nava, sau đó kiểm tra củng cố. Bài luyện quyết định độ tin cậy mức tiếp theo.</div>
              <div className="knowledge-actions"><button className="knowledge-button primary" onClick={() => jump('review')}>Ôn Nava trong 3 phút</button><button className="knowledge-button" onClick={() => jump('lessons')}>Xem bài tập đã giao</button></div>
            </div>
          </section>

          <section className="knowledge-panel knowledge-next-period">
            <h3 className="knowledge-panel__title">Thời kỳ tiếp theo</h3>
            <div className="knowledge-panel__body"><p>{period === '1945–1954' ? 'Đông Khởi 1959–1960 → Ấp Bắc 1963 → Đánh bại Chiến tranh đặc biệt 1961–1965 → Tết Mậu Thân 1968 → Điện Biên Phủ trên không 1972 → Hiệp định Paris 1973 → Tây Nguyên 1975 → Chiến dịch Hồ Chí Minh 1975.' : 'Từ phong trào Đồng Khởi đến Tổng tiến công Tết Mậu Thân, Hiệp định Paris và chiến dịch mùa Xuân 1975.'}</p><small>Chuyển lộ trình theo tiến độ học tập cá nhân. Nội dung bản đồ được xây dựng từ dữ liệu chương trình.</small></div>
          </section>
        </div>

        <aside className="knowledge-sidebar">
          <section className="knowledge-panel knowledge-account"><h3 className="knowledge-panel__title">Tài khoản</h3><div className="knowledge-panel__body"><strong>Nguyễn Minh Anh</strong><b>Học sinh</b><span>THPT Nguyễn Du • Lớp 12A1</span><small>Dữ liệu minh họa • 12/10/2026</small><button className="knowledge-button" onClick={() => jump('profile')}>Hồ sơ &amp; bảo mật</button></div></section>
          <section className="knowledge-panel knowledge-event"><h3 className="knowledge-panel__title">Sự kiện đã chọn</h3><div className="knowledge-panel__body"><strong>{selected.title}</strong><b className={`knowledge-mastery ${masteryClass(selected.mastery)}`}>Mastery {selected.mastery ?? 0}%</b><p>{selected.year}{selected.id === 'dienbien' ? ' • 07/05/1954 • Điện Biên' : ''}</p><p>Tiên quyết: {selected.id === 'dienbien' ? 'Tây Bắc 68% · Kế hoạch Nava 52%' : 'Các sự kiện liên quan trong hành trình tri thức'}.</p><p>Bài học và câu hỏi tiếp theo được gợi ý theo mức độ làm chủ.</p><button className="knowledge-button primary" onClick={() => jump('lessons')}>Đọc bài học</button><button className="knowledge-button" onClick={() => jump('cat')}>Kiểm tra CAT</button><button className="knowledge-button" onClick={() => jump('review')}>Ôn phần còn yếu</button></div></section>
          <section className="knowledge-panel"><h3 className="knowledge-panel__title">Truy cập nhanh</h3><div className="knowledge-panel__body knowledge-quick-links">{[['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'lessons'], ['Ôn tập 3 phút', 'review'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Bài tập & tiến độ', 'assignments']].map(([label, tab]) => <button key={label} onClick={() => jump(tab)}>{label}<span aria-hidden="true">›</span></button>)}</div></section>
        </aside>
      </div>
    </main>
    <div className="knowledge-footer-gap" />
    <footer className="knowledge-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p><p>Giao diện minh họa cho hoạt động học tập</p></div></footer>
  </div>;
}
