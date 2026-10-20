import { useMemo, useState, useEffect, type CSSProperties } from 'react';
import type { RemoteAppProps, HistoricalPeriod, TopicNode, TopicEdge } from '@adaptive-history/shared-types';
import './css/KnowledgeMapPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type MapProps = Pick<RemoteAppProps, 'onNavigate'>;

const API_BASE_URL = (import.meta as any).env?.VITE_CORE_API_URL || 'http://localhost:8000';

const fallbackResistance = [
  { id: 'c1010101-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_01', title: 'Cách mạng Tháng Tám', historical_date: '1945-08-19', mastery_score: 92, pos_x: 50, pos_y: 50, summary: 'Tổng khởi nghĩa giành chính quyền thắng lợi, lập nước VNDCCH.' },
  { id: 'c1020202-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_02', title: 'Toàn quốc kháng chiến', historical_date: '1946-12-19', mastery_score: 88, pos_x: 320, pos_y: 50, summary: 'Lời kêu gọi Toàn quốc kháng chiến: Thà hy sinh tất cả chứ nhất định không chịu mất nước.' },
  { id: 'c1030303-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_03', title: 'Việt Bắc Thu–Đông', historical_date: '1947-10-07', mastery_score: 84, pos_x: 590, pos_y: 50, summary: 'Phá sản hoàn toàn chiến lược đánh nhanh thắng nhanh của thực dân Pháp.' },
  { id: 'c1040404-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_04', title: 'Biên Giới Thu–Đông', historical_date: '1950-09-16', mastery_score: 81, pos_x: 320, pos_y: 265, summary: 'Khai thông biên giới Việt - Trung, giành quyền chủ động chiến lược.' },
  { id: 'c1060606-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_06', title: 'Kế hoạch Nava', historical_date: '1953-05-07', mastery_score: 52, pos_x: 590, pos_y: 265, summary: 'Nỗ lực tuyệt vọng của thực dân Pháp với sự viện trợ của Mỹ.' },
  { id: 'c1050505-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_05', title: 'Chiến dịch Tây Bắc', historical_date: '1952-10-14', mastery_score: 68, pos_x: 50, pos_y: 480, summary: 'Giải phóng vùng đất đai rộng lớn Tây Bắc.' },
  { id: 'c1070707-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_07', title: 'Điện Biên Phủ', historical_date: '1954-05-07', mastery_score: 72, pos_x: 320, pos_y: 480, summary: 'Lừng lẫy năm châu, chấn động địa cầu, đập tan tập đoàn cứ điểm.' },
  { id: 'c1080808-cccc-cccc-cccc-cccccccccccc', code: 'TOPIC_FR_08', title: 'Hiệp định Genève', historical_date: '1954-07-21', mastery_score: 0, pos_x: 590, pos_y: 480, summary: 'Công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ Việt Nam.' },
];

export default function KnowledgeMapPage({ onNavigate }: MapProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [period, setPeriod] = useState<'1945–1954' | '1954–1975'>('1945–1954');
  const [periodsList, setPeriodsList] = useState<HistoricalPeriod[]>([]);
  const [nodes, setNodes] = useState<any[]>(fallbackResistance);
  const [edges, setEdges] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('c1070707-cccc-cccc-cccc-cccccccccccc');
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Fetch danh sách thời kỳ từ Backend FastAPI (:8000)
  useEffect(() => {
    let isMounted = true;
    async function fetchPeriods() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/topics/periods`);
        if (res.ok) {
          const data: HistoricalPeriod[] = await res.json();
          if (isMounted && data.length > 0) {
            setPeriodsList(data);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setApiError('Đang chạy ở chế độ cục bộ. Đảm bảo Backend :8000 đang bật để nạp đồ thị thời gian thực.');
        }
      }
    }
    fetchPeriods();
    return () => { isMounted = false; };
  }, []);

  // Fetch Nodes & Edges từ Backend FastAPI (:8000)
  useEffect(() => {
    let isMounted = true;
    async function fetchGraph() {
      setLoading(true);
      setApiError(null);
      try {
        const matchedPeriod = periodsList.find(p => 
          period === '1945–1954' ? p.start_year === 1945 : p.start_year === 1954
        );
        const periodParam = matchedPeriod ? `?period_id=${matchedPeriod.id}` : '';
        const res = await fetch(`${API_BASE_URL}/api/v1/topics/graph${periodParam}`);
        
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.nodes && data.nodes.length > 0) {
            // Chuẩn hóa tọa độ cho view 900x720
            const normalizedNodes = data.nodes.map((n: any, idx: number) => ({
              ...n,
              // Sử dụng tọa độ từ DB hoặc bố trí lưới đẹp mắt
              x: n.pos_x > 0 ? (n.pos_x <= 200 ? 50 : n.pos_x <= 400 ? 320 : 590) : (idx % 3) * 270 + 50,
              y: n.pos_y > 0 ? (n.pos_y <= 200 ? 50 : n.pos_y <= 500 ? 265 : 480) : Math.floor(idx / 3) * 215 + 50,
              year: n.historical_date ? n.historical_date.split('-')[0] : '1954',
              mastery: n.mastery_score ? Math.round(n.mastery_score * 100) : (idx % 2 === 0 ? 85 : 65)
            }));
            setNodes(normalizedNodes);
            setEdges(data.edges || []);
            if (!normalizedNodes.some((n: any) => n.id === selectedId)) {
              setSelectedId(normalizedNodes[normalizedNodes.length > 6 ? 6 : 0].id);
            }
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setApiError(`Lưu ý: Không kết nối được Backend (${API_BASE_URL}/api/v1/topics/graph). Vui lòng kiểm tra Docker container core-service.`);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchGraph();
    return () => { isMounted = false; };
  }, [period, periodsList]);

  const selected = useMemo(() => {
    return nodes.find(node => node.id === selectedId) ?? nodes[0] ?? {
      id: 'default',
      title: 'Chiến dịch Điện Biên Phủ',
      year: '1954',
      historical_date: '1954-05-07',
      mastery: 72,
      summary: 'Chiến thắng lừng lẫy năm châu, chấn động địa cầu.'
    };
  }, [nodes, selectedId]);

  const masteryLabel = (value: number | null) => {
    if (value === null || value === 0) return 'Khóa';
    if (value >= 80) return 'Vững';
    if (value >= 60) return 'Củng cố';
    return 'Cần ôn';
  };

  const masteryClass = (value: number | null) => {
    if (value === null || value === 0) return 'locked';
    if (value >= 80) return 'strong';
    if (value >= 60) return 'review';
    return 'weak';
  };

  const jump = (tab: string) => onNavigate?.(tab);

  const handleOpenLesson = (topicId: string) => {
    localStorage.setItem('ah_selected_topic_id', topicId);
    jump('lessons');
  };

  const handleOpenCat = (topicId: string) => {
    localStorage.setItem('ah_selected_topic_id', topicId);
    jump('cat');
  };

  // Tính toán đường nối SVG từ edges nhận được hoặc lưới mặc định
  const connections = useMemo(() => {
    if (edges.length > 0) {
      return edges.map(e => {
        const fromIdx = nodes.findIndex(n => n.id === e.source_topic_id);
        const toIdx = nodes.findIndex(n => n.id === e.target_topic_id);
        return [fromIdx, toIdx];
      }).filter(([f, t]) => f >= 0 && t >= 0);
    }
    return [[0, 1], [1, 2], [1, 3], [2, 3], [3, 4], [3, 6], [4, 6], [5, 6], [6, 7]];
  }, [edges, nodes]);

  return (
    <div className="knowledge-page" style={{ '--knowledge-paper': `url(${paper})`, '--knowledge-pattern': `url(${pattern})`, '--knowledge-footer': `url(${footerPattern})` } as CSSProperties}>
      <header className="knowledge-masthead">
        <img className="knowledge-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="knowledge-masthead__motif" src={historyMotif} alt="" />
        <img className="knowledge-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="knowledge-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <nav className={`knowledge-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button className="knowledge-nav__toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="knowledge-nav__items">
          {[
            ['Trang chủ', 'home'],
            ['Bản đồ tri thức', 'map'],
            ['Bài học chi tiết', 'lessons'],
            ['Kiểm tra CAT', 'cat'],
            ['Gia sư AI', 'chat'],
            ['Sổ tay', 'notebook']
          ].map(([label, tab]) => (
            <button key={tab} className={tab === 'map' ? 'is-current' : ''} onClick={() => jump(tab)}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      <main className="knowledge-content">
        <p className="knowledge-breadcrumb">Trang chủ / Cổng học sinh / Bản đồ tri thức tương tác</p>
        <div className="knowledge-intro">
          <h2>Cây Tri Thức Lịch Sử Việt Nam (DAG)</h2>
          <p>Đồ thị nạp trực tiếp từ CSDL PostgreSQL. Theo dõi mức độ thành thạo và chọn chủ đề tiếp theo.</p>
        </div>

        {apiError && (
          <div style={{ padding: '8px 14px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 13, marginBottom: 16 }}>
            {apiError}
          </div>
        )}

        <div className="knowledge-layout">
          <div className="knowledge-main-column">
            <section className="knowledge-panel knowledge-journey">
              <h3 className="knowledge-panel__title">Hành trình tri thức (Giai đoạn {period})</h3>
              <div className="knowledge-panel__body">
                <div className="knowledge-controls" aria-label="Điều khiển bản đồ">
                  <button className={period === '1945–1954' ? 'selected' : ''} onClick={() => setPeriod('1945–1954')}>
                    1945–1954 (Kháng chiến chống Pháp)
                  </button>
                  <button className={period === '1954–1975' ? 'selected' : ''} onClick={() => setPeriod('1954–1975')}>
                    1954–1975 (Kháng chiến chống Mỹ)
                  </button>
                  <span className="knowledge-control-divider" />
                  <button className="knowledge-zoom-value" aria-label="Mức thu phóng">{Math.round(zoom * 100)}%</button>
                  <button aria-label="Thu nhỏ" onClick={() => setZoom(v => Math.max(.75, +(v - .1).toFixed(1)))}>−</button>
                  <button aria-label="Phóng to" onClick={() => setZoom(v => Math.min(1.25, +(v + .1).toFixed(1)))}>＋</button>
                  <button className="knowledge-fit" onClick={() => setZoom(1)}>Về trung tâm</button>
                </div>

                <div className="knowledge-map-viewport">
                  <div className="knowledge-map-canvas" style={{ transform: `scale(${zoom})` }}>
                    <svg className="knowledge-connectors" viewBox="0 0 900 720" preserveAspectRatio="none" aria-hidden="true">
                      {connections.map(([from, to], i) => {
                        const a = nodes[from];
                        const b = nodes[to];
                        if (!a || !b) return null;
                        const x1 = a.x + 125;
                        const y1 = a.y + 54;
                        const x2 = b.x + 125;
                        const y2 = b.y + 54;
                        const mid = (y1 + y2) / 2;
                        return <path key={`${from}-${to}-${i}`} d={`M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`} />;
                      })}
                    </svg>

                    {nodes.map(node => (
                      <button
                        key={node.id}
                        className={`knowledge-node ${masteryClass(node.mastery)} ${selected.id === node.id ? 'is-active' : ''}`}
                        style={{ left: node.x, top: node.y }}
                        onClick={() => setSelectedId(node.id)}
                        aria-pressed={selected.id === node.id}
                      >
                        <span>
                          <strong>{node.title}</strong>
                          <small>{node.year || (node.historical_date ? node.historical_date.split('-')[0] : '')}</small>
                        </span>
                        <b>{node.mastery === null || node.mastery === 0 ? 'Khóa' : `${node.mastery}%`}</b>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="knowledge-legend">
                  <span><i className="strong" /> ≥80% · Vững</span>
                  <span><i className="review" /> 60–79% · Củng cố</span>
                  <span><i className="weak" /> &lt;60% · Cần ôn</span>
                  <span><i className="locked" /> Chưa mở</span>
                </div>

                <p className="knowledge-map-note">
                  Đang chọn: <strong>{selected.title}</strong> ({selected.historical_date || selected.year}) · 
                  {selected.mastery === null || selected.mastery === 0 
                    ? ' Cần hoàn thành các chủ đề tiên quyết để mở khóa.' 
                    : ` Mức độ làm chủ ${selected.mastery}% (${masteryLabel(selected.mastery)}).`}
                </p>
              </div>
            </section>
          </div>

          {/* RIGHT SIDEBAR: CHI TIẾT SỰ KIỆN ĐANG CHỌN */}
          <aside className="knowledge-sidebar">
            <section className="knowledge-panel" style={{ height: '100%' }}>
              <h3 className="knowledge-panel__title">Thông tin chủ đề</h3>
              <div className="knowledge-panel__body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <h4 style={{ margin: '0 0 6px', fontSize: 18, color: '#7c1c1c' }}>{selected.title}</h4>
                  <p style={{ margin: 0, fontSize: 13, color: '#8c827a' }}>
                    Niên đại: <strong>{selected.historical_date || selected.year}</strong>
                  </p>
                </div>

                <div style={{
                  padding: 12,
                  borderRadius: 8,
                  background: '#fbf8f3',
                  border: '1px solid #ebd9c5',
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: '#433d36'
                }}>
                  {selected.summary || 'Thông tin tóm tắt về diễn biến và ý nghĩa chiến lược của sự kiện lịch sử.'}
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 'auto' }}>
                  <button
                    className="history-button history-button--solid"
                    style={{ flex: 1, minHeight: 38, fontSize: 12 }}
                    onClick={() => handleOpenLesson(selected.id)}
                  >
                    📖 Đọc bài học chi tiết
                  </button>
                  <button
                    className="history-button history-button--outline"
                    style={{ flex: 1, minHeight: 38, fontSize: 12 }}
                    onClick={() => handleOpenCat(selected.id)}
                  >
                    🎯 Kiểm tra CAT
                  </button>
                </div>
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
