import { useMemo, useState, useEffect, type CSSProperties } from 'react';
import type { RemoteAppProps, HistoricalPeriod } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import StudentKnowledgeCanvas from './StudentKnowledgeCanvas';
import { normalizeMapTopics, type MapTopic, type MapTopicInput, type MapEdgeInput } from './knowledgeGraph';
import './css/KnowledgeMapPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type MapProps = Pick<RemoteAppProps, 'onNavigate'>;

const API_BASE_URL = (import.meta as any).env?.VITE_CORE_API_URL || 'http://localhost:8000';


export default function KnowledgeMapPage({ onNavigate }: MapProps) {
  const [period, setPeriod] = useState<'1945–1954' | '1954–1975'>('1945–1954');
  const [periodsList, setPeriodsList] = useState<HistoricalPeriod[]>([]);
  const [nodes, setNodes] = useState<MapTopic[]>([]);
  const [edges, setEdges] = useState<MapEdgeInput[]>([]);
  const [selectedId, setSelectedId] = useState<string>('c1070707-cccc-cccc-cccc-cccccccccccc');
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<{ id: string; event_date?: string | null; historical_date?: string | null; summary?: string | null } | null>(null);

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
        
        const token = localStorage.getItem('ah_access_token')
          || localStorage.getItem('access_token')
          || localStorage.getItem('adaptive-history-access-token');
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        // Tuần 6: Ưu tiên gọi graph-with-mastery để lấy điểm DKT được tính từ AI Engine
        const graphUrl = token 
          ? `${API_BASE_URL}/api/v1/topics/graph-with-mastery${periodParam}`
          : `${API_BASE_URL}/api/v1/topics/graph${periodParam}`;
        
        let res = await fetch(graphUrl, { headers });
        if (!res.ok && token) {
          res = await fetch(`${API_BASE_URL}/api/v1/topics/graph${periodParam}`);
        }
        
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: { nodes: MapTopicInput[]; edges: MapEdgeInput[] } = await res.json();
        if (isMounted) {
          // Current API returns all periods; retain the original coordinates from the teacher.
          const periodNodes = data.nodes.filter(node => !matchedPeriod || node.period_id === matchedPeriod.id);
          const normalizedNodes = normalizeMapTopics(periodNodes);
          setNodes(normalizedNodes);
          setEdges(data.edges || []);
          setSelectedId(current => normalizedNodes.some(node => node.id === current)
            ? current : normalizedNodes[0]?.id ?? '');
        }
      } catch (err: any) {
        if (isMounted) {
          setNodes([]);
          setEdges([]);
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
      id: '',
      title: 'Chưa có chủ đề',
      year: '',
      historical_date: '',
      mastery: null,
      summary: 'Chưa có dữ liệu cho giai đoạn này.'
    };
  }, [nodes, selectedId]);

  useEffect(() => {
    let mounted = true;
    setSelectedDetail(null);
    if (!selected.id) return () => { mounted = false; };
    fetch(`${API_BASE_URL}/api/v1/topics/${selected.id}`)
      .then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
      .then(detail => { if (mounted) setSelectedDetail(detail); })
      .catch(() => { if (mounted) setSelectedDetail(null); });
    return () => { mounted = false; };
  }, [selected.id]);

  const selectedDate = selectedDetail?.event_date || selectedDetail?.historical_date || selected.historical_date || selected.year || 'Chưa có niên đại';

  const masteryLabel = (value: number | null) => {
    if (value === null) return 'Chưa đánh giá';
    if (value >= 80) return 'Vững';
    if (value >= 60) return 'Củng cố';
    return 'Cần ôn';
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

      <PortalNavBar activeTab="map" onNavigate={jump} />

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
                </div>

                {loading ? (
                  <p role="status">Đang tải bản đồ tri thức...</p>
                ) : nodes.length === 0 ? (
                  <p role="status">Chưa có chủ đề trong giai đoạn này.</p>
                ) : (
                  <StudentKnowledgeCanvas
                    key={period}
                    topics={nodes}
                    relations={edges}
                    selectedId={selected.id}
                    onSelect={setSelectedId}
                  />
                )}
                <p className="knowledge-map-caption">Kéo nền để di chuyển · Kéo nút để sắp xếp · Cuộn để thu phóng · Nút vừa khung để xem toàn bộ</p>

                <div className="knowledge-legend">
                  <span><i className="strong" /> ≥80% · Vững</span>
                  <span><i className="review" /> 60–79% · Củng cố</span>
                  <span><i className="weak" /> &lt;60% · Cần ôn</span>
                  <span><i className="locked" /> Chưa đánh giá</span>
                </div>

                <p className="knowledge-map-note">
                  Đang chọn: <strong>{selected.title}</strong> ({selectedDate}) ·
                  {selected.mastery === null ? ' Chưa có dữ liệu đánh giá.'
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
                    Niên đại: <strong>{selectedDate}</strong>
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
                  {selectedDetail?.summary || selected.summary || 'Chưa có thông tin tóm tắt cho chủ đề này.'}
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 'auto' }}>
                  <button
                    className="history-button history-button--solid"
                    style={{ flex: 1, minHeight: 38, fontSize: 12 }}
                    disabled={!selected.id || loading}
                    onClick={() => handleOpenLesson(selected.id)}
                  >
                    📖 Đọc bài học chi tiết
                  </button>
                  <button
                    className="history-button history-button--outline"
                    style={{ flex: 1, minHeight: 38, fontSize: 12 }}
                    disabled={!selected.id || loading}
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
