import { useState, useEffect } from 'react';
import { api, tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import TeacherPageFrame from './components/TeacherPageFrame';
import './css/TeacherClassOverviewPage.css';

type OverviewProps = Pick<RemoteAppProps, 'onNavigate'>;

type HeatmapRow = {
  id: string;
  name: string;
  august: number | null;
  border: number | null;
  northwest: number | null;
  nava: number | null;
  dienBien: number | null;
};

const initialHeatmapData: HeatmapRow[] = [];

type SupportStudentItem = {
  id: string;
  name: string;
  score: string;
  tier: 'red' | 'yellow';
  diagnosis: string;
  recommendation: string;
};

const supportStudents: SupportStudentItem[] = [];

export function TeacherClassOverviewPage({ onNavigate }: OverviewProps) {
  const [activeNav, setActiveNav] = useState<'trang-chu' | 'bao-cao' | 'su-kien' | 'cau-hoi' | 'lop-hoc' | 'tu-lieu'>('bao-cao');
  const [navOpen, setNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [heatmapData, setHeatmapData] = useState<HeatmapRow[]>(initialHeatmapData);
  const [supportList, setSupportList] = useState<SupportStudentItem[]>(supportStudents);

  const [className, setClassName] = useState<string | null>(null);
  const [topicTitles, setTopicTitles] = useState<string[]>([]);
  const [hasLiveHeatmap, setHasLiveHeatmap] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const currentUser = tokenStorage.getUser();

  async function fetchOverview() {
    try {
      const data = await api.getTeacherOverview();
      setHeatmapData(data.heatmap || []);
      setSupportList(data.support_students || []);
      setClassName(data.class_name || null);
      setTopicTitles((data.topics || []).map((topic: { title: string }) => topic.title));
      setHasLiveHeatmap(true);
      setLoadError(false);
    } catch (err) {
      console.warn('Lỗi nạp tổng quan giáo viên từ CSDL:', err);
      setLoadError(true);
      setHasLiveHeatmap(false);
    }
  }

  useEffect(() => { void fetchOverview(); }, []);

  const scores = heatmapData.flatMap(row => [row.august, row.border, row.northwest, row.nava, row.dienBien]).filter((score): score is number => score !== null);
  const averageMastery = scores.length ? Math.round(scores.reduce((total, score) => total + score, 0) / scores.length) : null;
  const navaScores = heatmapData.map(row => row.nava).filter((score): score is number => score !== null);
  const navaGreen = navaScores.filter(score => score >= 80).length;
  const navaYellow = navaScores.filter(score => score >= 60 && score < 80).length;
  const navaRed = navaScores.filter(score => score < 60).length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  };


  const getScoreClass = (score: number | null) => {
    if (score === null) return 'teacher-overview-heatmap-cell--unknown';
    if (score >= 80) return 'teacher-overview-heatmap-cell--green';
    if (score >= 60) return 'teacher-overview-heatmap-cell--amber';
    return 'teacher-overview-heatmap-cell--red';
  };

  const handleCellClick = (studentName: string, topic: string, score: number | null) => {
    showToast(score === null ? `${studentName} • ${topic}: chưa có đánh giá.` : `${studentName} • ${topic}: ${score}%.`);
  };

  const handleExportExcel = () => {
    if (!heatmapData.length) { showToast('Chưa có dữ liệu lớp để xuất.'); return; }
    const headers = ['Học sinh', ...Array.from({ length: 5 }, (_, index) => topicTitles[index] || `Chủ đề ${index + 1}`)];
    const rows = heatmapData.map(row => [row.name, row.august, row.border, row.northwest, row.nava, row.dienBien]);
    const csv = [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bao-cao-lop.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    window.print();
  };

  const handleRefresh = () => {
    void fetchOverview();
  };

  const handleAssignRedYellow = () => {
    onNavigate?.('assignments');
  };

  return (
    <TeacherPageFrame className="teacher-overview-page" activeTab="classes" onNavigate={onNavigate}>
      {toastMessage && (
        <div className="teacher-overview-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      <main className="teacher-overview-content teacher-sheet">
        <div className="teacher-overview-breadcrumb">
          Trang chủ / Cổng giáo viên / Tổng quan lớp & báo cáo học tập
        </div>

        <div className="teacher-overview-heading">
          <h2>Tổng quan lớp & báo cáo học tập</h2>
          <p>
            {className || 'Chưa có lớp học'} · {heatmapData.length} học sinh · Chẩn đoán theo chủ đề, không dùng mastery để xếp loại học sinh.
          </p>
        </div>

        <div className="teacher-overview-layout">
          {/* Main Column */}
          <div className="teacher-overview-main-column">
            {/* Panel 1: TỔNG QUAN LỚP */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">TỔNG QUAN LỚP</h3>
              <div className="teacher-overview-panel__body">
                {loadError && <p className="teacher-overview-note" role="alert">Không kết nối được API lớp học. Thử làm mới báo cáo.</p>}

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleExportExcel}
                  >
                    Xuất CSV
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleExportPdf}
                  >
                    In / lưu PDF
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={handleRefresh}
                  >
                    Làm mới báo cáo
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--solid"
                    style={{ marginLeft: 'auto', background: '#b84037', color: '#fff', fontWeight: 700 }}
                    onClick={() => onNavigate?.('dag')}
                  >
                    Biên soạn cây sự kiện →
                  </button>
                </div>

                <div className="teacher-overview-stats-grid">
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">{heatmapData.length}</div>
                    <div className="teacher-overview-stat-title">Học sinh trong lớp</div>
                    <div className="teacher-overview-stat-sub">Theo tài khoản được gán</div>
                  </div>
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">{averageMastery === null ? '—' : `${averageMastery}%`}</div>
                    <div className="teacher-overview-stat-title">Mastery trung bình</div>
                    <div className="teacher-overview-stat-sub">{scores.length ? `${scores.length} kết quả đã đo` : 'Chưa có dữ liệu'}</div>
                  </div>
                  <div className="teacher-overview-stat-card">
                    <div className="teacher-overview-stat-number">—</div>
                    <div className="teacher-overview-stat-title">Tiến bộ tuần</div>
                    <div className="teacher-overview-stat-sub">Chưa có dữ liệu thời gian</div>
                  </div>
                </div>

                <div className="teacher-overview-subhead">Phân bổ năng lực • {topicTitles[3] || 'Chủ đề thứ tư'}</div>
                <div className="teacher-overview-pills">
                  <span className="teacher-overview-pill teacher-overview-pill--green">Xanh ≥80% • {navaGreen} HS</span>
                  <span className="teacher-overview-pill teacher-overview-pill--amber">Vàng 60–79% • {navaYellow} HS</span>
                  <span className="teacher-overview-pill teacher-overview-pill--red">Đỏ &lt;60% • {navaRed} HS</span>
                </div>

                <p className="teacher-overview-note">
                  {navaScores.length ? `${navaRed + navaYellow} học sinh đỏ/vàng cần củng cố chủ đề này.` : 'Chưa có kết quả CAT cho chủ đề này.'}
                </p>
              </div>
            </section>

            {/* Panel 2: HEATMAP HỌC SINH × CHỦ ĐỀ */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">HEATMAP HỌC SINH × CHỦ ĐỀ</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-heatmap-wrap">
                  <table className="teacher-overview-heatmap-table">
                    <thead>
                      <tr>
                        <th>Học sinh</th>
                        {Array.from({ length: 5 }, (_, index) => <th key={index}>{topicTitles[index] || `Chủ đề ${index + 1}`}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {heatmapData.map((row) => (
                        <tr key={row.id}>
                          <td>{row.name}</td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.august)}`}
                              onClick={() => handleCellClick(row.name, topicTitles[0] || 'Chủ đề 1', row.august)}
                            >
                              {row.august === null ? 'Chưa đo' : `${row.august}%`}
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.border)}`}
                              onClick={() => handleCellClick(row.name, topicTitles[1] || 'Chủ đề 2', row.border)}
                            >
                              {row.border === null ? 'Chưa đo' : `${row.border}%`}
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.northwest)}`}
                              onClick={() => handleCellClick(row.name, topicTitles[2] || 'Chủ đề 3', row.northwest)}
                            >
                              {row.northwest === null ? 'Chưa đo' : `${row.northwest}%`}
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.nava)}`}
                              onClick={() => handleCellClick(row.name, topicTitles[3] || 'Chủ đề 4', row.nava)}
                            >
                              {row.nava === null ? 'Chưa đo' : `${row.nava}%`}
                            </div>
                          </td>
                          <td>
                            <div
                              className={`teacher-overview-heatmap-cell ${getScoreClass(row.dienBien)}`}
                              onClick={() => handleCellClick(row.name, topicTitles[4] || 'Chủ đề 5', row.dienBien)}
                            >
                              {row.dienBien === null ? 'Chưa đo' : `${row.dienBien}%`}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend */}
                <div className="teacher-overview-legend">
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#dcfce7', border: '1px solid #86efac' }} />
                    <span>Vững</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#fef9c3', border: '1px solid #fde047' }} />
                    <span>Củng cố</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#fee2e2', border: '1px solid #fca5a5' }} />
                    <span>Cần ôn</span>
                  </div>
                  <div className="teacher-overview-legend-item">
                    <span className="teacher-overview-legend-box" style={{ background: '#f3f4f6', border: '1px solid #e5e7eb' }} />
                    <span>Khóa / Chưa đo</span>
                  </div>
                </div>

                <p className="teacher-overview-note">
                  {loadError ? 'Không tải được dữ liệu lớp' : hasLiveHeatmap ? 'Heatmap cập nhật từ dữ liệu lớp' : 'Đang tải dữ liệu lớp'} · Ô “Chưa đo” là học sinh chưa có kết quả CAT.
                </p>
              </div>
            </section>

            {/* Panel 3: HỌC SINH CẦN HỖ TRỢ */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">HỌC SINH CẦN HỖ TRỢ</h3>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-table-wrap">
                  <table className="teacher-overview-table">
                    <thead>
                      <tr>
                        <th>Học sinh</th>
                        <th>Mastery trung bình</th>
                        <th>Chẩn đoán</th>
                        <th>Gợi ý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supportList.map((item) => (
                        <tr key={item.id}>
                          <td><strong>{item.name}</strong></td>
                          <td>
                            <span
                              className={`teacher-overview-pill ${
                                item.tier === 'red'
                                  ? 'teacher-overview-pill--red'
                                  : 'teacher-overview-pill--amber'
                              }`}
                            >
                              {item.score}
                            </span>
                          </td>
                          <td>{item.diagnosis}</td>
                          <td>{item.recommendation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--solid"
                    onClick={handleAssignRedYellow}
                  >
                    Giao bài nhóm đỏ / vàng
                  </button>
                  <span>{supportList.length ? `${supportList.length} học sinh cần hỗ trợ theo dữ liệu đã đo` : 'Chưa có học sinh được chẩn đoán'}</span>
                </div>
              </div>
            </section>

            {/* Panel 4: CHẨN ĐOÁN KẾ HOẠCH NAVA */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">CHẨN ĐOÁN THEO LỖI</h3>
              <div className="teacher-overview-panel__body">
                <p className="teacher-overview-note">Chưa có dữ liệu phân loại lỗi theo câu hỏi để lập bảng chẩn đoán.</p>

                <div className="teacher-overview-actions-row">
                  <button
                    type="button"
                    className="teacher-overview-btn teacher-overview-btn--outline"
                    onClick={() => onNavigate?.('assistant')}
                  >
                    Mở trợ lý sư phạm
                  </button>
                </div>
              </div>
            </section>

            {/* Panel 5: TIẾN BỘ THEO TUẦN */}
            <section className="teacher-overview-panel">
              <h3 className="teacher-overview-panel__title">TIẾN BỘ THEO TUẦN</h3>
              <div className="teacher-overview-panel__body">
                <p className="teacher-overview-note">Chưa có dữ liệu mastery theo tuần để hiển thị biểu đồ.</p>
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="teacher-overview-sidebar">
            {/* Card: TÀI KHOẢN */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">TÀI KHOẢN</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-account">
                  <strong>{currentUser?.full_name || 'Chưa đăng nhập'}</strong>
                  <span className="teacher-overview-role-tag">{currentUser?.role || 'Giáo viên'}</span>
                  <span className="teacher-overview-school-text">{currentUser?.email || 'Chưa có email'}</span>
                  <button
                    type="button"
                    className="teacher-overview-btn--sidebar"
                    onClick={() => onNavigate?.('profile')}
                  >
                    Hồ sơ & bảo mật
                  </button>
                </div>
              </div>
            </div>

            {/* Card: ƯU TIÊN TUẦN NÀY */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">ƯU TIÊN TUẦN NÀY</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-priority-name">Chưa có dữ liệu ưu tiên</div>
                <p className="teacher-overview-priority-desc">Xem danh sách bài giao và tiến độ thực tế.</p>
                <button
                  type="button"
                  className="teacher-overview-btn--sidebar"
                  onClick={() => onNavigate?.('assignments')}
                >
                  Theo dõi bài giao
                </button>
              </div>
            </div>

            {/* Card: TRUY CẬP NHANH */}
            <div className="teacher-overview-panel">
              <h4 className="teacher-overview-panel__title">TRUY CẬP NHANH</h4>
              <div className="teacher-overview-panel__body">
                <div className="teacher-overview-quicklinks">
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => showToast('Đang ở màn hình Tổng quan & báo cáo')}
                  >
                    <span>Tổng quan & báo cáo</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('dag')}
                  >
                    <span>Cây sự kiện</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('bank')}
                  >
                    <span>Ngân hàng câu hỏi</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('assistant')}
                  >
                    <span>Trợ lý sư phạm</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('assignments')}
                  >
                    <span>Lớp học & giao bài</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="teacher-overview-quick-btn"
                    onClick={() => onNavigate?.('library')}
                  >
                    <span>Thư viện tư liệu</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

    </TeacherPageFrame>
  );
}

export default TeacherClassOverviewPage;
