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
  { id: '1', name: 'PostgreSQL Database', status: 'Healthy', uptime: '100%', latency: '2ms' },
  { id: '2', name: 'Core API Backend', status: 'Healthy', uptime: '99.98%', latency: '24ms' },
  { id: '3', name: 'Redis Cache & Broker', status: 'Healthy', uptime: '99.99%', latency: '1ms' },
  { id: '4', name: 'AI Engine (CAT/IRT)', status: 'Healthy', uptime: '99.9%', latency: '120ms' },
];

type DlMetric = {
  id: string;
  metric: string;
  current: string;
  target: string;
  comparison: string;
};

const initialDlMetrics: DlMetric[] = [
  { id: 'dl1', metric: 'AUC', current: '0.74', target: '≥0.75', comparison: 'GKT 0.74 • SAKT 0.73' },
  { id: 'dl2', metric: 'Accuracy', current: '71.2%', target: '≥72%', comparison: 'GKT 71.2% • SAKT 70.8%' },
  { id: 'dl3', metric: 'F1', current: '0.71', target: '≥0.72', comparison: 'GKT 0.71 • SAKT 0.70' },
  { id: 'dl4', metric: 'RMSE', current: '0.18', target: '≤0.18', comparison: 'GKT 0.18 • SAKT 0.19' },
];

type OperationalAlert = {
  id: string;
  alert: string;
  severity: 'Warning' | 'Critical';
  action: string;
};

const initialAlerts: OperationalAlert[] = [
  { id: 'a1', alert: 'API Gateway latency cao', severity: 'Warning', action: 'Kiểm tra load balancer và autoscale' },
  { id: 'a2', alert: 'Hàng đợi Celery tăng', severity: 'Warning', action: 'Tăng worker hoặc tối ưu tác vụ' },
  { id: 'a3', alert: 'Cache Redis gần full', severity: 'Warning', action: 'Kiểm tra TTL và evict policy' },
  { id: 'a4', alert: 'Backup gần nhất quá hạn', severity: 'Critical', action: 'Khôi phục cron backup' },
];

type BackupRecord = {
  id: string;
  type: string;
  lastBackup: string;
  status: 'Đã sao lưu' | 'Quá hạn';
};

const initialBackups: BackupRecord[] = [
  { id: 'b1', type: 'PostgreSQL CSDL', lastBackup: 'Hôm nay', status: 'Đã sao lưu' },
  { id: 'b2', type: 'Redis In-Memory', lastBackup: 'Hôm nay', status: 'Đã sao lưu' },
  { id: 'b3', type: 'Vector Embeddings', lastBackup: 'Hôm nay', status: 'Đã sao lưu' },
];

export default function AdminSystemMonitorPage({ onNavigate }: SystemMonitorProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState('05–12/10/2026');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [stats, setStats] = useState<any>(null);
  const [services, setServices] = useState<ServiceStatusItem[]>(initialServices);

  useEffect(() => {
    api.getSystemStats()
      .then((data) => {
        setStats(data);
        if (data.active_services) {
          setServices([
            { id: '1', name: 'PostgreSQL Database', status: data.active_services.postgres === 'CONNECTED' ? 'Healthy' : 'Critical', uptime: '100%', latency: '2ms' },
            { id: '2', name: 'Core API Backend', status: 'Healthy', uptime: `${data.uptime_percent}%`, latency: `${data.api_latency_ms}ms` },
            { id: '3', name: 'Redis Cache & Broker', status: data.active_services.redis === 'CONNECTED' ? 'Healthy' : 'Warning', uptime: '99.99%', latency: '1ms' },
            { id: '4', name: 'AI Engine (CAT/IRT)', status: data.active_services.ai_engine === 'READY' ? 'Healthy' : 'Warning', uptime: '99.9%', latency: '120ms' },
          ]);
        }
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
                    onClick={() => showToast('Đang xuất báo cáo giám sát ra file Excel...')}
                  >
                    Xuất Excel
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    onClick={() => showToast('Đang xuất báo cáo giám sát ra PDF...')}
                  >
                    Xuất PDF
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    onClick={() => showToast('Đã làm mới dữ liệu giám sát thời gian thực.')}
                  >
                    Làm mới báo cáo
                  </button>
                </div>

                <div className="sys-mon-stats-grid">
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number">{stats?.uptime_percent ? `${stats.uptime_percent}%` : '99.98%'}</div>
                    <div className="sys-mon-stat-title">Uptime hệ thống</div>
                    <div className="sys-mon-stat-sub">Trực tiếp từ PostgreSQL & Core API</div>
                  </div>
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number" style={{ color: '#d97706' }}>{stats?.total_cat_sessions ?? 18}</div>
                    <div className="sys-mon-stat-title">Phiên CAT trong CSDL</div>
                    <div className="sys-mon-stat-sub">{stats ? `${stats.total_users} người dùng • ${stats.total_questions} câu hỏi` : 'Đang đồng bộ CSDL...'}</div>
                  </div>
                  <div className="sys-mon-stat-card">
                    <div className="sys-mon-stat-number" style={{ color: '#0284c7' }}>{stats?.api_latency_ms ? `${stats.api_latency_ms}ms` : '24ms'}</div>
                    <div className="sys-mon-stat-title">Độ trễ API Core</div>
                    <div className="sys-mon-stat-sub">FastAPI kết nối cơ sở dữ liệu</div>
                  </div>
                </div>

                <div className="sys-mon-subhead-text">Tình trạng dịch vụ</div>
                <div className="sys-mon-pills-row">
                  <span className="sys-mon-pill sys-mon-pill--green">Healthy • {services.filter(s => s.status === 'Healthy').length} dịch vụ</span>
                  <span className="sys-mon-pill sys-mon-pill--amber">Warning • {services.filter(s => s.status === 'Warning').length} dịch vụ</span>
                  <span className="sys-mon-pill sys-mon-pill--red">Down • {services.filter(s => s.status === 'Critical').length} dịch vụ</span>
                </div>

                <p className="sys-mon-note">
                  {services.length} dịch vụ đang chạy thời gian thực kết nối CSDL và Redis broker.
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
                        <th style={{ width: '23%' }}>Uptime</th>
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
                              {svc.status}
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

            {/* ── Panel 3: BIỂU ĐỒ HIỆU SUẤT ── */}
            <section className="sys-mon-panel">
              <h3 className="sys-mon-panel__title">BIỂU ĐỒ HIỆU SUẤT</h3>
              <div className="sys-mon-panel__body">
                {/* Latency Chart */}
                <div className="sys-mon-chart-box">
                  <div className="sys-mon-chart-title">Biểu đồ độ trễ</div>
                  <svg className="sys-mon-chart-svg" viewBox="0 0 600 120">
                    <line x1="50" y1="90" x2="550" y2="90" stroke="#eee3d3" strokeWidth="1" />
                    <line x1="50" y1="50" x2="550" y2="50" stroke="#eee3d3" strokeWidth="1" />
                    <line x1="50" y1="10" x2="550" y2="10" stroke="#eee3d3" strokeWidth="1" />
                    <polyline
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="2.5"
                      points="60,82 170,72 290,56 415,42 530,22"
                    />
                    {/* Points and labels */}
                    <circle cx="60" cy="82" r="3.5" fill="#c3423f" />
                    <text x="60" y="72" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">128ms</text>
                    <text x="60" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">14/09</text>

                    <circle cx="170" cy="72" r="3.5" fill="#c3423f" />
                    <text x="170" y="62" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">142ms</text>
                    <text x="170" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">21/09</text>

                    <circle cx="290" cy="56" r="3.5" fill="#c3423f" />
                    <text x="290" y="46" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">156ms</text>
                    <text x="290" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">28/09</text>

                    <circle cx="415" cy="42" r="3.5" fill="#c3423f" />
                    <text x="415" y="32" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">168ms</text>
                    <text x="415" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">05/10</text>

                    <circle cx="530" cy="22" r="3.5" fill="#c3423f" />
                    <text x="530" y="14" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">184ms</text>
                    <text x="530" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">12/10</text>
                  </svg>
                </div>

                {/* CAT Sessions Chart */}
                <div className="sys-mon-chart-box">
                  <div className="sys-mon-chart-title">Biểu đồ số phiên CAT</div>
                  <svg className="sys-mon-chart-svg" viewBox="0 0 600 120">
                    <line x1="50" y1="90" x2="550" y2="90" stroke="#eee3d3" strokeWidth="1" />
                    <line x1="50" y1="50" x2="550" y2="50" stroke="#eee3d3" strokeWidth="1" />
                    <line x1="50" y1="10" x2="550" y2="10" stroke="#eee3d3" strokeWidth="1" />
                    <polyline
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="2.5"
                      points="60,86 170,74 290,56 415,38 530,16"
                    />
                    <circle cx="60" cy="86" r="3.5" fill="#c3423f" />
                    <text x="60" y="76" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">84</text>
                    <text x="60" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">14/09</text>

                    <circle cx="170" cy="74" r="3.5" fill="#c3423f" />
                    <text x="170" y="64" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">96</text>
                    <text x="170" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">21/09</text>

                    <circle cx="290" cy="56" r="3.5" fill="#c3423f" />
                    <text x="290" y="46" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">112</text>
                    <text x="290" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">28/09</text>

                    <circle cx="415" cy="38" r="3.5" fill="#c3423f" />
                    <text x="415" y="28" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">128</text>
                    <text x="415" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">05/10</text>

                    <circle cx="530" cy="16" r="3.5" fill="#c3423f" />
                    <text x="530" y="10" fontSize="10.5" fill="#c3423f" textAnchor="middle" fontWeight="bold">142</text>
                    <text x="530" y="110" fontSize="10" fill="#746a5f" textAnchor="middle">12/10</text>
                  </svg>
                </div>

                <p className="sys-mon-note">
                  Độ trễ và số phiên CAT đồng thời theo thời gian • Dữ liệu giám sát 5 mốc thời gian gần nhất.
                </p>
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
                      {initialDlMetrics.map((dl) => (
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
                  Các chỉ số mô hình Deep Learning (SAKT/GKT) đang được theo dõi và đánh giá định kỳ trên tập dữ liệu đánh giá thực nghiệm.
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
                    </tbody>
                  </table>
                </div>

                <div className="sys-mon-actions-row" style={{ marginTop: 16 }}>
                  <button
                    className="sys-mon-btn sys-mon-btn--solid"
                    onClick={() => showToast('✓ Đang kích hoạt tiến trình sao lưu toàn hệ thống...')}
                  >
                    Sao lưu ngay
                  </button>
                  <button
                    className="sys-mon-btn sys-mon-btn--outline"
                    onClick={() => showToast('Mở trình hướng dẫn khôi phục dữ liệu từ bản sao lưu gần nhất.')}
                  >
                    Khôi phục backup
                  </button>
                </div>

                <div className="sys-mon-alert-amber">
                  Backup file hệ thống đang quá hạn. Khôi phục chỉ áp dụng cho dữ liệu đã lưu, không khôi phục trạng thái dịch vụ đang chạy.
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
                <strong>Nguyễn Văn A</strong>
                <span className="sys-mon-role-tag">Quản trị viên</span>
                <span className="sys-mon-school-text">Trung tâm Lưu trữ lịch sử tỉnh Đắk Lắk</span>
                <small className="sys-mon-mock-date" style={{ color: '#2E7D32', fontWeight: 600 }}>Dữ liệu trực tiếp từ CSDL</small>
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
                    <span>Nhật ký vận hành</span> <span>→</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => go('users')}>
                    <span>Tài khoản</span> <span>→</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Guardrails')}>
                    <span>Guardrails</span> <span>→</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Cổng AI')}>
                    <span>Cổng AI</span> <span>→</span>
                  </button>
                  <button className="sys-mon-quick-btn" onClick={() => showToast('Mở Backup lịch sử')}>
                    <span>Backup lịch sử</span> <span>→</span>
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
