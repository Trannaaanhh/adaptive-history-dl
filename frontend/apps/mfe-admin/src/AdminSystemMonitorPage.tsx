import { useState, useEffect, type CSSProperties } from 'react';
import { api, type RemoteAppProps } from '@adaptive-history/shared-types';
import AdminNavBar from './AdminNavBar';
import './css/AdminSystemMonitorPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type SystemMonitorProps = Pick<RemoteAppProps, 'onNavigate'>;

type ServiceStatusItem = {
  id: string;
  name: string;
  status: 'Healthy' | 'Warning' | 'Critical';
  uptime: string;
  latency: string;
};

const initialServices: ServiceStatusItem[] = [
  { id: '1', name: 'Cơ sở dữ liệu PostgreSQL', status: 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
  { id: '2', name: 'Máy chủ ứng dụng', status: 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
  { id: '3', name: 'Bộ nhớ đệm và hàng đợi Redis', status: 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
  { id: '4', name: 'Dịch vụ kiểm tra thích ứng', status: 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
];

type DlMetric = {
  id: string;
  metric: string;
  current: string;
  target: string;
  comparison: string;
};

const initialDlMetrics: DlMetric[] = [
  { id: 'dl1', metric: 'AUC trên tập xác thực', current: 'Chưa tải', target: 'Kiểm thử ≥ 0,75', comparison: 'Chưa có kiểm thử độc lập' },
  { id: 'dl2', metric: 'Độ chính xác trên tập xác thực', current: 'Chưa tải', target: '—', comparison: 'Chưa có kiểm thử độc lập' },
  { id: 'dl3', metric: 'AUC trên tập kiểm thử', current: 'Chưa có', target: '≥0.75', comparison: 'Chưa có kiểm thử độc lập' },
];

type OperationalAlert = {
  id: string;
  alert: string;
  severity: 'Warning' | 'Critical';
  action: string;
};

const initialAlerts: OperationalAlert[] = [];

type BackupRecord = {
  id: string;
  type: string;
  lastBackup: string;
  status: 'Đã sao lưu' | 'Quá hạn';
};

const initialBackups: BackupRecord[] = [];

export default function AdminSystemMonitorPage({ onNavigate }: SystemMonitorProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState('Dữ liệu hiện tại');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [stats, setStats] = useState<any>(null);
  const [services, setServices] = useState<ServiceStatusItem[]>(initialServices);
  const [dlMetrics, setDlMetrics] = useState<DlMetric[]>(initialDlMetrics);

  useEffect(() => {
    api.getSystemStats()
      .then((data) => {
        setStats(data);
        if (data.active_services) {
          setServices([
            { id: '1', name: 'Cơ sở dữ liệu PostgreSQL', status: data.active_services.postgres === 'CONNECTED' ? 'Healthy' : 'Critical', uptime: 'Chưa đo', latency: 'Chưa đo' },
            { id: '2', name: 'Máy chủ ứng dụng', status: 'Healthy', uptime: 'Chưa đo', latency: `${data.api_latency_ms}ms` },
            { id: '3', name: 'Bộ nhớ đệm và hàng đợi Redis', status: data.active_services.redis === 'CONNECTED' ? 'Healthy' : 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
            { id: '4', name: 'Dịch vụ kiểm tra thích ứng', status: data.active_services.ai_engine === 'READY' ? 'Healthy' : 'Warning', uptime: 'Chưa đo', latency: 'Chưa đo' },
          ]);
        }
        const model = data.model_metadata;
        if (model) setDlMetrics([
          { id: 'dl1', metric: 'AUC trên tập xác thực', current: Number(model.best_val_auc).toFixed(4), target: 'Kiểm thử ≥ 0,75', comparison: model.model_version || 'Mô hình đối chứng' },
          { id: 'dl2', metric: 'Độ chính xác trên tập xác thực', current: `${(Number(model.best_val_acc) * 100).toFixed(2)}%`, target: '—', comparison: 'Mô hình hiện hành' },
          { id: 'dl3', metric: 'AUC trên tập kiểm thử', current: model.test_metrics?.auc == null ? 'Chưa có' : Number(model.test_metrics.auc).toFixed(4), target: '≥0.75', comparison: model.test_metrics ? 'Tập kiểm thử độc lập' : 'Chưa có kiểm thử độc lập' },
        ]);
      })
      .catch((err) => console.error('Fetch system stats failed:', err));
  }, []);

  const navItems = [
    ['Trang chủ', 'home'],
    ['Báo cáo', 'report'],
    ['Sự kiện', 'dag'],
    ['Giám sát hệ thống', 'monitor'],
    ['Câu hỏi', 'bank'],
    ['Lớp học', 'classes'],
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  const filteredServices = serviceFilter === 'all'
    ? services
    : services.filter((s) => s.id === serviceFilter);

  return (
    <div
      className="sys-mon-page"
      style={{
        '--sm-paper': `url(${paper})`,
        '--sm-pattern': `url(${pattern})`,
        '--sm-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="sys-mon-masthead">
        <img className="sys-mon-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="sys-mon-masthead__motif" src={historyMotif} alt="" />
        <img className="sys-mon-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="sys-mon-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <AdminNavBar activeTab="system" onNavigate={go} />

      {/* ── Main Content Container ── */}
      <main className="sys-mon-content">
        <p className="sys-mon-breadcrumb">
          Trang chủ / Cổng quản trị viên / Giám sát hệ thống
        </p>
        <div className="sys-mon-heading">
          <h2>Giám sát hệ thống</h2>
          <p>Theo dõi sức khỏe dịch vụ, hiệu suất AI, lưu lượng và backup cho 3 role học sinh, giáo viên, quản trị viên.</p>
        </div>

        {toastMsg && <div className="sys-mon-toast">{toastMsg}</div>}

        <div className="sys-mon-layout">
          {/* ── Left Column (6 Panels) ── */}
          <div className="sys-mon-main-column">
            {/* ── Panel 1: TỔNG QUAN HỆ THỐNG ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">TỔNG QUAN HỆ THỐNG</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-filter-row">
                  <div className="sys-mon-field">
                    <label className="sys-mon-label" htmlFor="time-range">Khoảng thời gian</label>
                    <input
                      id="time-range"
                      className="sys-mon-input"
                      value={timeRange}
                      onChange={(e) => setTimeRange(e.target.value)}
                      disabled
                    />
                  </div>
                  <div className="sys-mon-field">
                    <label className="sys-mon-label" htmlFor="serv-filter">Bộ lọc</label>
                    <select
                      id="serv-filter"
                      className="sys-mon-select"
                      value={serviceFilter}
                      onChange={(e) => setServiceFilter(e.target.value)}
                    >
                      <option value="all">Tất cả dịch vụ</option>
                      {initialServices.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="sys-mon-actions-row">
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    disabled
                  >
                    Xuất Excel
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    disabled
                  >
                    Xuất PDF
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    onClick={() => window.location.reload()}
                  >
                    Làm mới báo cáo
                  </button>
                </div>

                <div className="sys-mon-stats-grid">
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number">{stats?.uptime_percent == null ? 'Chưa đo' : `${stats.uptime_percent}%`}</div>
                    <div className="sys-mon-stat-title">Thời gian hệ thống hoạt động</div>
                    <div className="sys-mon-stat-sub">Cần hệ thống thu thập thời gian hoạt động</div>
                  </div>
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number" style={{ color: '#d97706' }}>{stats?.total_cat_sessions ?? 'Chưa tải'}</div>
                    <div className="sys-mon-stat-title">Phiên kiểm tra thích ứng đã lưu</div>
                    <div className="sys-mon-stat-sub">{stats ? `${stats.total_users} người dùng • ${stats.total_questions} câu hỏi` : 'Đang đồng bộ CSDL...'}</div>
                  </div>
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number" style={{ color: '#0284c7' }}>{stats?.api_latency_ms == null ? 'Chưa đo' : `${stats.api_latency_ms}ms`}</div>
                    <div className="sys-mon-stat-title">Độ trễ máy chủ ứng dụng</div>
                    <div className="sys-mon-stat-sub">FastAPI kết nối cơ sở dữ liệu</div>
                  </div>
                </div>

                <div className="sys-mon-subhead-text">Tình trạng dịch vụ</div>
                <div className="sys-mon-pills-row">
                  <span className="sys-mon-pill sys-mon-pill--green">Bình thường • {services.filter(s => s.status === 'Healthy').length} dịch vụ</span>
                  <span className="sys-mon-pill sys-mon-pill--amber">Cảnh báo • {services.filter(s => s.status === 'Warning').length} dịch vụ</span>
                  <span className="sys-mon-pill sys-mon-pill--red">Ngừng hoạt động • {services.filter(s => s.status === 'Critical').length} dịch vụ</span>
                </div>

                <p className="sys-mon-note">
                  Trạng thái lấy từ lần kiểm tra API gần nhất. Thời gian hoạt động và độ trễ từng dịch vụ chưa được thu thập.
                </p>
              </div>
            </section>

            {/* ── Panel 2: BẢNG TÌNH TRẠNG DỊCH VỤ ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">BẢNG TÌNH TRẠNG DỊCH VỤ</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-table-wrap">
                  <table className="sys-mon-table">
                    <thead>
                      <tr>
                        <th style={{ width: '35%' }}>Dịch vụ</th>
                        <th style={{ width: '22%' }}>Trạng thái</th>
                        <th style={{ width: '23%' }}>Thời gian hoạt động</th>
                        <th style={{ width: '20%' }}>Độ trễ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredServices.map((svc) => (
                        <tr key={svc.id}>
                          <td><strong>{svc.name}</strong></td>
                          <td>
                            <span
                              className={`sys-mon-status-pill ${
                                svc.status === 'Healthy'
                                  ? 'sys-mon-status-pill--healthy'
                                  : 'sys-mon-status-pill--warning'
                              }`}
                            >
                              {{Healthy:'Hoạt động bình thường',Warning:'Cảnh báo',Critical:'Lỗi nghiêm trọng'}[svc.status]}
                            </span>
                          </td>
                          <td>{svc.uptime}</td>
                          <td>{svc.latency}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>


            {/* ── Panel 4: CHẤT LƯỢNG DL ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">CHẤT LƯỢNG DL</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-table-wrap">
                  <table className="sys-mon-table">
                    <thead>
                      <tr>
                        <th style={{ width: '22%' }}>Chỉ số</th>
                        <th style={{ width: '24%' }}>Giá trị hiện tại</th>
                        <th style={{ width: '24%' }}>Mục tiêu Tuần 6</th>
                        <th style={{ width: '30%' }}>So sánh GKT/SAKT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dlMetrics.map((dl) => (
                        <tr key={dl.id}>
                          <td><strong>{dl.metric}</strong></td>
                          <td><strong>{dl.current}</strong></td>
                          <td>{dl.target}</td>
                          <td>{dl.comparison}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="sys-mon-alert-amber">
                  Chỉ số xác thực lấy từ mô hình đang chạy. Chỉ số kiểm thử xuất hiện khi có kết quả đánh giá độc lập.
                </div>
              </div>
            </section>

            {/* ── Panel 5: CẢNH BÁO VẬN HÀNH ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">CẢNH BÁO VẬN HÀNH</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-table-wrap">
                  <table className="sys-mon-table">
                    <thead>
                      <tr>
                        <th style={{ width: '36%' }}>Cảnh báo</th>
                        <th style={{ width: '20%' }}>Mức độ</th>
                        <th style={{ width: '44%' }}>Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialAlerts.map((alt) => (
                        <tr key={alt.id}>
                          <td><strong>{alt.alert}</strong></td>
                          <td>
                            <span
                              className={`sys-mon-status-pill ${
                                alt.severity === 'Critical'
                                  ? 'sys-mon-status-pill--critical'
                                  : 'sys-mon-status-pill--warning'
                              }`}
                            >
                              {alt.severity}
                            </span>
                          </td>
                          <td>{alt.action}</td>
                        </tr>
                      ))}
                      {initialAlerts.length === 0 && <tr><td colSpan={3}>Chưa cấu hình nguồn cảnh báo vận hành.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ── Panel 6: SAO LƯU VÀ KHÔI PHỤC ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">SAO LƯU VÀ KHÔI PHỤC</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-table-wrap">
                  <table className="sys-mon-table">
                    <thead>
                      <tr>
                        <th style={{ width: '35%' }}>Loại backup</th>
                        <th style={{ width: '35%' }}>Gần nhất</th>
                        <th style={{ width: '30%' }}>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialBackups.map((bk) => (
                        <tr key={bk.id}>
                          <td><strong>{bk.type}</strong></td>
                          <td>{bk.lastBackup}</td>
                          <td>
                            <span
                              className={`sys-mon-status-pill ${
                                bk.status === 'Đã sao lưu'
                                  ? 'sys-mon-status-pill--healthy'
                                  : 'sys-mon-status-pill--critical'
                              }`}
                            >
                              {bk.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {initialBackups.length === 0 && <tr><td colSpan={3}>Chưa kết nối danh mục sao lưu với máy chủ.</td></tr>}
                    </tbody>
                  </table>
                </div>

                <div className="sys-mon-actions-row" style={{ marginTop: 16 }}>
                  <button
                    className="sys-mon-btn sys-mon-btn--solid"
                    disabled
                  >
                    Sao lưu ngay
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    disabled
                  >
                    Khôi phục backup
                  </button>
                </div>

                <div className="sys-mon-alert-amber">
                  Sao lưu và phục hồi được thực hiện bằng lệnh trong tài liệu hướng dẫn. Giao diện này chưa kết nối với dịch vụ sao lưu.
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar 3 Cards) ── */}
          <aside className="sys-mon-sidebar">
            {/* Card 1: TÀI KHOẢN */}
            <section className="sys-mon-panel sys-mon-account">
              <h3 className="sys-mon-panel__title">TÀI KHOẢN</h3>
              <div className="sys-mon-panel__body">
                <strong>Quản trị viên đang đăng nhập</strong>
                <span className="sys-mon-role-tag">Quản trị viên</span>
                <span className="sys-mon-school-text">Dữ liệu phiên đăng nhập</span>
                <button
                  className="sys-mon-btn--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card 2: TỔNG QUAN VẬN HÀNH */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">TỔNG QUAN VẬN HÀNH</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-ops-title">Tổng quan vận hành</div>
                <div className="sys-mon-ops-stat">3 role • 7 dịch vụ • 1 cảnh báo cần xử lý</div>
                <div className="sys-mon-ops-desc">
                  Backup gần nhất: 12/10/2026 02:15 • Tiếp theo: 12/10/2026 14:00.
                </div>
                <button
                  className="sys-mon-btn sys-mon-btn--outline"
                  style={{ width: '100%' }}
                  onClick={() => showToast('Mở nhật ký vận hành chi tiết')}
                >
                  Xem nhật ký vận hành
                </button>
              </div>
            </section>

            {/* Card 3: TRUY CẬP NHANH */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">TRUY CẬP NHANH</h3>
              <div className="sys-mon-panel__body">
                <div className="sys-mon-quicklinks">
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Nhật ký vận hành')}>
                    <span>Nhật ký vận hành</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => go('users')}>
                    <span>Tài khoản</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở phần kiểm duyệt')}>
                    <span>Kiểm duyệt</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Cổng AI')}>
                    <span>Cổng AI</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Backup lịch sử')}>
                    <span>Backup lịch sử</span>
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="sys-mon-footer">
        <div className="sys-mon-footer__inner">
          <div className="sys-mon-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="sys-mon-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Hệ thống Học tập Thích ứng Lịch sử Việt Nam</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
