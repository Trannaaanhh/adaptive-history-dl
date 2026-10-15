import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/AdminAuditLogsPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type AuditLogsProps = Pick<RemoteAppProps, 'onNavigate'>;

type AuditLogItem = {
  id: string;
  timestamp: string;
  user: string;
  role: 'Học sinh' | 'Giáo viên' | 'Quản trị viên' | 'Hệ thống';
  action: string;
  endpoint: string;
  ip: string;
  response: string;
  httpStatus: number;
};

const initialLogEntries: AuditLogItem[] = [
  {
    id: 'log-1',
    timestamp: '12/10/2026 09:12:04',
    user: 'Nguyễn Minh Anh',
    role: 'Học sinh',
    action: 'SUBMIT_CAT_ANSWER',
    endpoint: '/api/assessments/submit',
    ip: '10.0.1.42',
    response: '142ms',
    httpStatus: 201,
  },
  {
    id: 'log-2',
    timestamp: '12/10/2026 09:15:18',
    user: 'Trần Thu Hà',
    role: 'Giáo viên',
    action: 'TEACHER_1CLICK_ASSIGN',
    endpoint: '/api/assignments/assign',
    ip: '10.0.1.18',
    response: '98ms',
    httpStatus: 200,
  },
  {
    id: 'log-3',
    timestamp: '12/10/2026 09:18:31',
    user: 'Admin Portal',
    role: 'Quản trị viên',
    action: 'UPDATE_RBAC_POLICY',
    endpoint: '/api/rbac/policies',
    ip: '10.0.1.5',
    response: '210ms',
    httpStatus: 200,
  },
  {
    id: 'log-4',
    timestamp: '12/10/2026 09:22:07',
    user: 'Nguyễn Minh Anh',
    role: 'Học sinh',
    action: 'SCAN_CAMERA_IMAGE',
    endpoint: '/api/scan/image',
    ip: '10.0.1.42',
    response: '156ms',
    httpStatus: 200,
  },
  {
    id: 'log-5',
    timestamp: '12/10/2026 09:25:44',
    user: 'Trần Thu Hà',
    role: 'Giáo viên',
    action: 'VIEW_REPORT',
    endpoint: '/api/reports/class',
    ip: '10.0.1.18',
    response: '118ms',
    httpStatus: 200,
  },
  {
    id: 'log-6',
    timestamp: '12/10/2026 09:30:12',
    user: 'Admin Portal',
    role: 'Quản trị viên',
    action: 'CONFIG_AI_MODEL',
    endpoint: '/api/ai/config',
    ip: '10.0.1.5',
    response: '412ms',
    httpStatus: 200,
  },
  {
    id: 'log-7',
    timestamp: '12/10/2026 09:35:09',
    user: 'Guardrail',
    role: 'Hệ thống',
    action: 'BLOCK_UNSAFE_REQUEST',
    endpoint: '/api/audit/logs',
    ip: '10.0.1.99',
    response: '12ms',
    httpStatus: 403,
  },
];

export function AdminAuditLogsPage({ onNavigate }: AuditLogsProps) {
  const [activeNav, setActiveNav] = useState<'trang-chu' | 'bao-cao' | 'su-kien' | 'cau-hoi' | 'lop-hoc' | 'tu-lieu'>('su-kien');
  const [navOpen, setNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [logsList, setLogsList] = useState<AuditLogItem[]>(initialLogEntries);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  };

  const handleExportExcel = () => {
    showToast('Đang kết xuất tập tin Excel nhật ký hệ thống (7 bản ghi)...');
  };

  const handleExportPdf = () => {
    showToast('Đang kết xuất tài liệu PDF báo cáo kiểm toán hệ thống...');
  };

  const handleRefresh = () => {
    showToast('Đã làm mới danh sách nhật ký hệ thống thời gian thực!');
  };

  const cssVariables = {
    '--al-paper': `url(${paper})`,
    '--al-pattern': `url(${pattern})`,
    '--al-motif': `url(${historyMotif})`,
    '--al-drum': `url(${drum})`,
    '--al-monument': `url(${monument})`,
    '--al-footer': `url(${footerPattern})`,
  } as CSSProperties;

  return (
    <div className="audit-log-page" style={cssVariables}>
      {toastMessage && (
        <div className="audit-log-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {/* ── Masthead Banner ── */}
      <header className="audit-log-masthead">
        <img className="audit-log-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="audit-log-masthead__motif" src={historyMotif} alt="Họa tiết chìm" />
        <img className="audit-log-masthead__drum" src={drum} alt="Trống đồng Đông Sơn" />
        <div className="audit-log-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Main Tab Navigation Bar ── */}
      <nav className={`audit-log-nav ${navOpen ? 'is-open' : ''}`} aria-label="Điều hướng chính cổng quản trị viên">
        <button
          type="button"
          className="audit-log-nav__toggle"
          onClick={() => setNavOpen(!navOpen)}
          aria-expanded={navOpen}
        >
          {navOpen ? '✕ Đóng menu' : '☰ Danh mục Cổng Quản trị viên'}
        </button>
        <div className="audit-log-nav__items">
          <button
            type="button"
            className={activeNav === 'trang-chu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('trang-chu');
              onNavigate?.('users');
            }}
          >
            Trang chủ
          </button>
          <button
            type="button"
            className={activeNav === 'bao-cao' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('bao-cao');
              onNavigate?.('system');
            }}
          >
            Báo cáo
          </button>
          <button
            type="button"
            className={activeNav === 'su-kien' ? 'is-current' : ''}
            onClick={() => setActiveNav('su-kien')}
          >
            Sự kiện
          </button>
          <button
            type="button"
            className={activeNav === 'cau-hoi' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('cau-hoi');
              onNavigate?.('questions');
            }}
          >
            Câu hỏi
          </button>
          <button
            type="button"
            className={activeNav === 'lop-hoc' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('lop-hoc');
              onNavigate?.('classes');
            }}
          >
            Lớp học
          </button>
          <button
            type="button"
            className={activeNav === 'tu-lieu' ? 'is-current' : ''}
            onClick={() => {
              setActiveNav('tu-lieu');
              onNavigate?.('library');
            }}
          >
            Tư liệu
          </button>
        </div>
      </nav>

      {/* ── Page Content ── */}
      <main className="audit-log-content">
        <div className="audit-log-breadcrumb">
          Trang chủ / Cổng quản trị viên / Nhật ký hệ thống
        </div>

        <div className="audit-log-heading">
          <h2>Nhật ký hệ thống</h2>
          <p>
            Theo dõi sự kiện, tương tác, lỗi và thay đổi cấu hình của hệ thống cho 3 vai trò Học sinh, Giáo viên và Quản trị viên.
          </p>
        </div>

        <div className="audit-log-layout">
          {/* Main Column */}
          <div className="audit-log-main-column">
            {/* Panel 1: TỔNG QUAN HỆ THỐNG */}
            <section className="audit-log-panel">
              <h3 className="audit-log-panel__title">TỔNG QUAN HỆ THỐNG</h3>
              <div className="audit-log-panel__body">
                <div className="audit-log-stats-grid">
                  <div className="audit-log-stat-card">
                    <div className="audit-log-stat-number">1.248</div>
                    <div className="audit-log-stat-title">Sự kiện trong 24h</div>
                    <div className="audit-log-stat-sub">12 dịch vụ • 3 vai trò</div>
                  </div>
                  <div className="audit-log-stat-card">
                    <div className="audit-log-stat-number">14</div>
                    <div className="audit-log-stat-title">Lỗi cần xử lý</div>
                    <div className="audit-log-stat-sub">5 lỗi 5xx • 9 lỗi 4xx</div>
                  </div>
                  <div className="audit-log-stat-card">
                    <div className="audit-log-stat-number">184ms</div>
                    <div className="audit-log-stat-title">Độ trễ trung bình</div>
                    <div className="audit-log-stat-sub">P95 = 340ms</div>
                  </div>
                </div>

                <div className="audit-log-subhead-text">Phân bổ sự kiện theo dịch vụ</div>
                <div className="audit-log-pills-row">
                  <span className="audit-log-pill audit-log-pill--green">API Gateway • 420</span>
                  <span className="audit-log-pill audit-log-pill--amber">Celery Worker • 312</span>
                  <span className="audit-log-pill audit-log-pill--red">Database • 216</span>
                  <span className="audit-log-pill audit-log-pill--gray">AI / RBAC • 300</span>
                </div>

                <p className="audit-log-note">
                  420 sự kiện từ API Gateway, 312 từ Celery Worker, 216 từ Database và 300 từ AI / RBAC. Dữ liệu minh họa cho 3 vai trò Học sinh, Giáo viên và Quản trị viên.
                </p>
              </div>
            </section>

            {/* Panel 2: SỰ KIỆN THEO THỜI GIAN */}
            <section className="audit-log-panel">
              <h3 className="audit-log-panel__title">SỰ KIỆN THEO THỜI GIAN</h3>
              <div className="audit-log-panel__body">
                <div className="audit-log-chart-box">
                  <div className="audit-log-chart-title">Sự kiện theo thời gian</div>
                  
                  {/* SVG Line Chart */}
                  <svg
                    className="audit-log-chart-svg"
                    viewBox="0 0 650 140"
                    preserveAspectRatio="none"
                    aria-label="Biểu đồ đường thể hiện số lượng sự kiện theo thời gian"
                  >
                    {/* Grid horizontal guidelines */}
                    <line x1="40" y1="20" x2="610" y2="20" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="55" x2="610" y2="55" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="90" x2="610" y2="90" stroke="#f0ebe1" strokeWidth="1" />
                    <line x1="40" y1="115" x2="610" y2="115" stroke="#e2ded5" strokeWidth="1" />

                    {/* Connecting smooth trend line: (75, 96), (200, 78), (330, 66), (460, 48), (580, 22) */}
                    <polyline
                      fill="none"
                      stroke="#c3423f"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="75,96 200,78 330,66 460,48 580,22"
                    />

                    {/* Nodes and Labels */}
                    {/* 14/09 - 120 */}
                    <circle cx="75" cy="96" r="3.5" fill="#c3423f" />
                    <text x="75" y="86" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">120</text>
                    <text x="75" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">14/09</text>

                    {/* 21/09 - 180 */}
                    <circle cx="200" cy="78" r="3.5" fill="#c3423f" />
                    <text x="200" y="68" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">180</text>
                    <text x="200" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">21/09</text>

                    {/* 28/09 - 216 */}
                    <circle cx="330" cy="66" r="3.5" fill="#c3423f" />
                    <text x="330" y="56" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">216</text>
                    <text x="330" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">28/09</text>

                    {/* 05/10 - 312 */}
                    <circle cx="460" cy="48" r="3.5" fill="#c3423f" />
                    <text x="460" y="38" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">312</text>
                    <text x="460" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">05/10</text>

                    {/* 12/10 - 420 */}
                    <circle cx="580" cy="22" r="3.5" fill="#c3423f" />
                    <text x="580" y="14" textAnchor="middle" fill="#a83230" fontSize="11" fontWeight="800">420</text>
                    <text x="580" y="130" textAnchor="middle" fill="#746a5f" fontSize="11">12/10</text>
                  </svg>
                </div>

                <p className="audit-log-note">
                  Sự kiện tăng mạnh vào ngày 12/10 do thay đổi RBAC, cấu hình AI và chặn guardrail. Dữ liệu minh họa cho 3 vai trò và các dịch vụ chính.
                </p>
              </div>
            </section>

            {/* Panel 3: CHI TIẾT LOG */}
            <section className="audit-log-panel">
              <h3 className="audit-log-panel__title">CHI TIẾT LOG</h3>
              <div className="audit-log-panel__body">
                <div className="audit-log-table-wrap">
                  <table className="audit-log-table">
                    <thead>
                      <tr>
                        <th>Thời điểm</th>
                        <th>Người dùng</th>
                        <th>Vai trò</th>
                        <th>Hành động</th>
                        <th>Endpoint</th>
                        <th>IP</th>
                        <th>Response</th>
                        <th>HTTP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsList.map((log) => (
                        <tr key={log.id}>
                          <td>{log.timestamp}</td>
                          <td><strong>{log.user}</strong></td>
                          <td>{log.role}</td>
                          <td><code>{log.action}</code></td>
                          <td><code>{log.endpoint}</code></td>
                          <td>{log.ip}</td>
                          <td>{log.response}</td>
                          <td>
                            <span
                              className={`audit-log-http-pill ${
                                log.httpStatus >= 400
                                  ? 'audit-log-http-pill--403'
                                  : 'audit-log-http-pill--200'
                              }`}
                            >
                              {log.httpStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="audit-log-actions-row">
                  <button
                    type="button"
                    className="audit-log-btn audit-log-btn--outline"
                    onClick={handleExportExcel}
                  >
                    Xuất Excel
                  </button>
                  <button
                    type="button"
                    className="audit-log-btn audit-log-btn--outline"
                    onClick={handleExportPdf}
                  >
                    Xuất PDF
                  </button>
                  <button
                    type="button"
                    className="audit-log-btn audit-log-btn--outline"
                    onClick={handleRefresh}
                  >
                    Làm mới báo cáo
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="audit-log-sidebar">
            {/* Card: TÀI KHOẢN */}
            <div className="audit-log-panel">
              <h4 className="audit-log-panel__title">TÀI KHOẢN</h4>
              <div className="audit-log-panel__body">
                <div className="audit-log-account">
                  <strong>Nguyễn Văn An</strong>
                  <span className="audit-log-role-tag">Quản trị viên</span>
                  <span className="audit-log-school-text">
                    Trung tâm Lưu trữ lịch sử • Bộ phận quản trị
                  </span>
                  <span className="audit-log-mock-date">Dữ liệu minh họa • 12/10/2026</span>
                  <button
                    type="button"
                    className="audit-log-btn--account"
                    onClick={() => onNavigate?.('profile')}
                  >
                    Hồ sơ & bảo mật
                  </button>
                </div>
              </div>
            </div>

            {/* Card: ƯU TIÊN TUẦN NÀY */}
            <div className="audit-log-panel">
              <h4 className="audit-log-panel__title">ƯU TIÊN TUẦN NÀY</h4>
              <div className="audit-log-panel__body">
                <div className="audit-log-priority-name">Giám sát hệ thống</div>
                <div className="audit-log-priority-stat">
                  14 sự kiện lỗi • 5 sự kiện bảo mật
                </div>
                <p className="audit-log-priority-desc">
                  2 thay đổi RBAC • 1 cấu hình AI • 1 chặn guardrail. Hạn 14/10 lúc 21:00.
                </p>
                <button
                  type="button"
                  className="audit-log-btn--account"
                  onClick={() => onNavigate?.('system')}
                >
                  Theo dõi bàn giao
                </button>
              </div>
            </div>

            {/* Card: TRUY CẬP NHANH */}
            <div className="audit-log-panel">
              <h4 className="audit-log-panel__title">TRUY CẬP NHANH</h4>
              <div className="audit-log-panel__body">
                <div className="audit-log-quicklinks">
                  <button
                    type="button"
                    className="audit-log-quick-btn"
                    onClick={() => onNavigate?.('system')}
                  >
                    <span>Giám sát hệ thống</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="audit-log-quick-btn"
                    onClick={() => onNavigate?.('profile')}
                  >
                    <span>Cấu hình an toàn</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="audit-log-quick-btn"
                    onClick={() => onNavigate?.('notebook')}
                  >
                    <span>Nhật ký học tập</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="audit-log-quick-btn"
                    onClick={() => onNavigate?.('teacher-ai')}
                  >
                    <span>Trợ lý sư phạm</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="audit-log-quick-btn"
                    onClick={() => onNavigate?.('classes')}
                  >
                    <span>Lớp học & giao bài</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    className="audit-log-quick-btn"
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

      {/* ── Footer ── */}
      <footer className="audit-log-footer">
        <div className="audit-log-footer__inner">
          <div className="audit-log-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 & 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="audit-log-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
