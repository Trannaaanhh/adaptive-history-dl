import { useState, useEffect, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/AdminRbacPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type AdminRbacProps = Pick<RemoteAppProps, 'onNavigate'>;

type UserAccount = {
  id: string;
  name: string;
  email: string;
  role: 'Học sinh' | 'Giáo viên' | 'Quản trị viên';
  organization: string;
  status: 'Hoạt động' | 'Khóa' | 'Ngừng hoạt động';
  createdAt: string;
};

const initialUsers: UserAccount[] = [
  {
    id: 'u1',
    name: 'Nguyễn Minh Anh',
    email: 'minh.anh@nguyendu.edu.vn',
    role: 'Học sinh',
    organization: 'THPT Nguyễn Du • 12A1',
    status: 'Hoạt động',
    createdAt: '12/10/2026',
  },
  {
    id: 'u2',
    name: 'Trần Thu Hà',
    email: 'thu.ha@nguyendu.edu.vn',
    role: 'Giáo viên',
    organization: 'THPT Nguyễn Du • 12A1',
    status: 'Hoạt động',
    createdAt: '12/10/2026',
  },
  {
    id: 'u3',
    name: 'Phạm Đức Long',
    email: 'duc.long@nguyendu.edu.vn',
    role: 'Học sinh',
    organization: 'THPT Nguyễn Du • 12A2',
    status: 'Khóa',
    createdAt: '11/10/2026',
  },
  {
    id: 'u4',
    name: 'Lê Ngọc Mai',
    email: 'ngoc.mai@nguyendu.edu.vn',
    role: 'Quản trị viên',
    organization: 'Trung tâm Lưu trữ lịch sử',
    status: 'Hoạt động',
    createdAt: '10/10/2026',
  },
  {
    id: 'u5',
    name: 'Bùi Hà My',
    email: 'ha.my@nguyendu.edu.vn',
    role: 'Học sinh',
    organization: 'THPT Nguyễn Du • 12A3',
    status: 'Ngừng hoạt động',
    createdAt: '09/10/2026',
  },
];

type ExcelRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  org: string;
  result: 'Hợp lệ' | 'Lỗi email';
};

const initialExcelPreview: ExcelRow[] = [
  { id: 'e1', name: 'Nguyễn Minh Anh', email: 'minh.anh@nguyendu.edu.vn', role: 'Học sinh', org: 'THPT Nguyễn Du • 12A1', result: 'Hợp lệ' },
  { id: 'e2', name: 'Trần Thu Hà', email: 'thu.ha@nguyendu.edu.vn', role: 'Giáo viên', org: 'THPT Nguyễn Du • 12A1', result: 'Hợp lệ' },
  { id: 'e3', name: 'Phạm Đức Long', email: 'duc.long@nguyendu.edu.vn', role: 'Học sinh', org: 'THPT Nguyễn Du • 12A2', result: 'Lỗi email' },
  { id: 'e4', name: 'Lê Ngọc Mai', email: 'ngoc.mai@nguyendu.edu.vn', role: 'Quản trị viên', org: 'Trung tâm Lưu trữ lịch sử', result: 'Hợp lệ' },
];

export default function AdminRbacPage({ onNavigate }: AdminRbacProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // User list state
  const [users, setUsers] = useState<UserAccount[]>(initialUsers);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Search & filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSchool, setFilterSchool] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Form states (Panel 4)
  const [formName, setFormName] = useState('Nguyễn Minh Anh');
  const [formUsername, setFormUsername] = useState('minh.anh');
  const [formEmail, setFormEmail] = useState('minh.anh@nguyendu.edu.vn');
  const [formRole, setFormRole] = useState<'Học sinh' | 'Giáo viên' | 'Quản trị viên'>('Học sinh');
  const [formSchool, setFormSchool] = useState('THPT Nguyễn Du');
  const [formGrade, setFormGrade] = useState('12');
  const [formClass, setFormClass] = useState('12A1');
  const [formStatus, setFormStatus] = useState<'Hoạt động' | 'Khóa' | 'Ngừng hoạt động'>('Hoạt động');

  // Nạp danh sách người dùng từ API Backend (:8000)
  useEffect(() => {
    let isMounted = true;
    async function loadAdminUsers() {
      try {
        const token = localStorage.getItem('ah_access_token');
        const res = await fetch('http://localhost:8000/api/v1/admin/users', {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data) && data.length > 0) {
            const mapped: UserAccount[] = data.map((u: any) => ({
              id: u.id,
              name: u.full_name,
              email: u.email,
              role: u.role === 'STUDENT' ? 'Học sinh' : u.role === 'TEACHER' ? 'Giáo viên' : 'Quản trị viên',
              organization: u.role === 'STUDENT' ? 'THPT Nguyễn Du • 12A1' : u.role === 'TEACHER' ? 'THPT Nguyễn Du • Tổ Lịch Sử' : 'Quản trị hệ thống PTIT',
              status: u.status === 'LOCKED' ? 'Khóa' : u.status === 'INACTIVE' ? 'Ngừng hoạt động' : 'Hoạt động',
              createdAt: u.created_at ? new Date(u.created_at).toLocaleDateString('vi-VN') : '12/10/2026'
            }));
            setUsers(mapped);
          }
        }
      } catch (err) {
        console.warn('Backend unavailable, using default view');
      }
    }
    loadAdminUsers();
    return () => { isMounted = false; };
  }, []);

  const navItems = [
    ['Trang chủ', 'home'],
    ['Báo cáo', 'report'],
    ['Sự kiện', 'dag'],
    ['Câu hỏi', 'bank'],
    ['Lớp học', 'classes'],
    ['Tư liệu', 'library'],
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const go = (tab: string) => {
    onNavigate?.(tab);
  };

  // Toggle lock user (Gọi API backend nếu có id thật)
  const handleToggleLock = async (user: UserAccount) => {
    const nextStatus = user.status === 'Khóa' ? 'Hoạt động' : 'Khóa';
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
    );

    try {
      const token = localStorage.getItem('ah_access_token');
      await fetch(`http://localhost:8000/api/v1/admin/users/${user.id}/toggle-status`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
    } catch {
      // Offline fallback
    }

    showToast(
      nextStatus === 'Khóa'
        ? `Đã khóa tài khoản ${user.name}!`
        : `Đã mở khóa tài khoản ${user.name}!`
    );
  };

  // Populate form with user data
  const handleEditUser = (user: UserAccount) => {
    setEditingUserId(user.id);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormUsername(user.email.split('@')[0]);
    setFormRole(user.role);
    setFormStatus(user.status);
    showToast(`Đã nạp dữ liệu ${user.name} vào mẫu chỉnh sửa.`);
    document.getElementById('edit-account-panel')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Handle save account (Gọi API backend cập nhật role và status)
  const handleSaveAccount = async () => {
    const mappedRole = formRole === 'Học sinh' ? 'STUDENT' : formRole === 'Giáo viên' ? 'TEACHER' : 'ADMIN';
    const mappedStatus = formStatus === 'Khóa' ? 'LOCKED' : formStatus === 'Ngừng hoạt động' ? 'INACTIVE' : 'ACTIVE';

    if (editingUserId) {
      setUsers(prev => prev.map(u => u.id === editingUserId ? {
        ...u,
        name: formName,
        email: formEmail,
        role: formRole,
        status: formStatus
      } : u));

      try {
        const token = localStorage.getItem('ah_access_token');
        await fetch(`http://localhost:8000/api/v1/admin/users/${editingUserId}/role`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            role: mappedRole,
            status: mappedStatus,
            permissions: {
              can_manage_content: formRole !== 'Học sinh',
              can_manage_question_bank: formRole !== 'Học sinh',
              can_toggle_chatbot: formRole !== 'Học sinh',
              can_view_all_classes: formRole === 'Quản trị viên'
            }
          })
        });
      } catch {
        // Offline fallback
      }
    }

    showToast(`✓ Đã cập nhật phân quyền tài khoản ${formName} thành công!`);
  };

  // Filtered users
  const filteredUsers = users.filter((u) => {
    if (searchTerm && !u.name.toLowerCase().includes(searchTerm.toLowerCase()) && !u.email.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    if (filterRole !== 'all' && u.role !== filterRole) return false;
    if (filterStatus !== 'all' && u.status !== filterStatus) return false;
    return true;
  });

  return (
    <div
      className="admin-rbac-page"
      style={{
        '--ar-paper': `url(${paper})`,
        '--ar-pattern': `url(${pattern})`,
        '--ar-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="admin-rbac-masthead">
        <img className="admin-rbac-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="admin-rbac-masthead__motif" src={historyMotif} alt="" />
        <img className="admin-rbac-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="admin-rbac-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Navigation ── */}
      <nav className={`admin-rbac-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng quản trị">
        <button
          className="admin-rbac-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="admin-rbac-nav__items">
          {navItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'users' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="admin-rbac-content">
        <p className="admin-rbac-breadcrumb">
          Trang chủ / Cổng quản trị viên / Tài khoản &amp; phân quyền
        </p>
        <div className="admin-rbac-heading">
          <h2>Tài khoản &amp; phân quyền</h2>
          <p>Quản lý người dùng, vai trò, trạng thái hoạt động và phân quyền theo 3 cổng học sinh, giáo viên và quản trị viên.</p>
        </div>

        {toastMsg && <div className="admin-rbac-toast">{toastMsg}</div>}

        <div className="admin-rbac-layout">
          {/* ── Left Column (4 Panels) ── */}
          <div className="admin-rbac-main-column">
            {/* ── Panel 1: TỔNG QUAN TÀI KHOẢN ── */}
            <section className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">TỔNG QUAN TÀI KHOẢN</h3>
              <div className="admin-rbac-panel__body">
                <div className="admin-rbac-stats-grid">
                  <div className="admin-rbac-stat-card">
                    <div className="admin-rbac-stat-number">128</div>
                    <div className="admin-rbac-stat-title">Tài khoản đang hoạt động</div>
                    <div className="admin-rbac-stat-sub">3 vai trò • 12 trường • 18 lớp</div>
                  </div>
                  <div className="admin-rbac-stat-card">
                    <div className="admin-rbac-stat-number" style={{ color: '#d97706' }}>12</div>
                    <div className="admin-rbac-stat-title">Tài khoản khóa</div>
                    <div className="admin-rbac-stat-sub">Cần rà soát lại quyền hạn</div>
                  </div>
                  <div className="admin-rbac-stat-card">
                    <div className="admin-rbac-stat-number" style={{ color: '#0284c7' }}>3</div>
                    <div className="admin-rbac-stat-title">Vai trò chính</div>
                    <div className="admin-rbac-stat-sub">Học sinh • Giáo viên • Quản trị viên</div>
                  </div>
                </div>

                <div className="admin-rbac-subhead-text">Phân bổ vai trò • Tình trạng hoạt động</div>
                <div className="admin-rbac-pills-row">
                  <span className="admin-rbac-pill admin-rbac-pill--green">Hoạt động • 128</span>
                  <span className="admin-rbac-pill admin-rbac-pill--amber">Khóa • 12</span>
                  <span className="admin-rbac-pill admin-rbac-pill--red">Ngừng hoạt động • 4</span>
                </div>

                <p className="admin-rbac-note">
                  3 vai trò chính được quản lý tập trung: Học sinh, Giáo viên và Quản trị viên. Không có vai trò Superadmin hoặc AI trong hệ thống.
                </p>
              </div>
            </section>

            {/* ── Panel 2: DANH SÁCH TÀI KHOẢN ── */}
            <section className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">DANH SÁCH TÀI KHOẢN</h3>
              <div className="admin-rbac-panel__body">
                {/* Filter Grid 1 */}
                <div className="admin-rbac-filter-grid">
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="search-user">Tìm kiếm</label>
                    <input
                      id="search-user"
                      className="admin-rbac-input"
                      placeholder="Họ tên / email / mã tài khoản"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="filter-sch">Trường</label>
                    <select
                      id="filter-sch"
                      className="admin-rbac-select"
                      value={filterSchool}
                      onChange={(e) => setFilterSchool(e.target.value)}
                    >
                      <option value="all">Tất cả trường</option>
                      <option value="nguyendu">THPT Nguyễn Du</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="filter-grd">Khối</label>
                    <select id="filter-grd" className="admin-rbac-select">
                      <option value="all">Tất cả khối</option>
                      <option value="12">Khối 12</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="filter-cls">Lớp</label>
                    <select id="filter-cls" className="admin-rbac-select">
                      <option value="all">Tất cả lớp</option>
                      <option value="12A1">12A1</option>
                      <option value="12A2">12A2</option>
                    </select>
                  </div>
                </div>

                {/* Filter Grid 2 */}
                <div className="admin-rbac-filter-grid-2">
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="filter-rol">Vai trò</label>
                    <select
                      id="filter-rol"
                      className="admin-rbac-select"
                      value={filterRole}
                      onChange={(e) => setFilterRole(e.target.value)}
                    >
                      <option value="all">Tất cả vai trò</option>
                      <option value="Học sinh">Học sinh</option>
                      <option value="Giáo viên">Giáo viên</option>
                      <option value="Quản trị viên">Quản trị viên</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="filter-sta">Trạng thái</label>
                    <select
                      id="filter-sta"
                      className="admin-rbac-select"
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                    >
                      <option value="all">Tất cả trạng thái</option>
                      <option value="Hoạt động">Hoạt động</option>
                      <option value="Khóa">Khóa</option>
                      <option value="Ngừng hoạt động">Ngừng hoạt động</option>
                    </select>
                  </div>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--outline"
                    onClick={() => showToast('Đang áp dụng bộ lọc danh sách...')}
                  >
                    Tìm kiếm
                  </button>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--solid"
                    onClick={() => {
                      document.getElementById('excel-panel')?.scrollIntoView({ behavior: 'smooth' });
                      showToast('Chuyển tới khu vực Nhập Excel hàng loạt.');
                    }}
                  >
                    Nhập Excel
                  </button>
                </div>

                {/* User Table */}
                <div className="admin-rbac-table-wrap">
                  <table className="admin-rbac-table">
                    <thead>
                      <tr>
                        <th style={{ width: '18%' }}>Họ tên</th>
                        <th style={{ width: '22%' }}>Email</th>
                        <th style={{ width: '13%' }}>Vai trò</th>
                        <th style={{ width: '21%' }}>Trường / lớp</th>
                        <th style={{ width: '12%' }}>Trạng thái</th>
                        <th style={{ width: '14%' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user) => (
                        <tr key={user.id}>
                          <td><strong>{user.name}</strong></td>
                          <td>{user.email}</td>
                          <td>{user.role}</td>
                          <td>{user.organization}</td>
                          <td>
                            <span
                              className={`admin-rbac-status-pill ${
                                user.status === 'Hoạt động'
                                  ? 'admin-rbac-status-pill--active'
                                  : user.status === 'Khóa'
                                  ? 'admin-rbac-status-pill--locked'
                                  : 'admin-rbac-status-pill--inactive'
                              }`}
                            >
                              {user.status}
                            </span>
                          </td>
                          <td>
                            <div className="admin-rbac-action-btns">
                              <button
                                className="admin-rbac-mini-btn admin-rbac-mini-btn--edit"
                                onClick={() => handleEditUser(user)}
                              >
                                Sửa
                              </button>
                              {user.status === 'Khóa' ? (
                                <button
                                  className="admin-rbac-mini-btn admin-rbac-mini-btn--unlock"
                                  onClick={() => handleToggleLock(user)}
                                >
                                  Mở khóa
                                </button>
                              ) : (
                                <button
                                  className="admin-rbac-mini-btn admin-rbac-mini-btn--lock"
                                  onClick={() => handleToggleLock(user)}
                                >
                                  Khóa
                                </button>
                              )}
                              <button
                                className="admin-rbac-mini-btn admin-rbac-mini-btn--reset"
                                onClick={() => showToast(`Gửi link đặt lại mật khẩu cho ${user.email}`)}
                              >
                                Đặt lại
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ── Panel 3: NHẬP EXCEL HÀNG LOẠT ── */}
            <section id="excel-panel" className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">NHẬP EXCEL HÀNG LOẠT</h3>
              <div className="admin-rbac-panel__body">
                <div className="admin-rbac-form-grid-3">
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="excel-file">Tệp Excel</label>
                    <input
                      id="excel-file"
                      className="admin-rbac-input"
                      placeholder="Chọn tệp .xlsx"
                      readOnly
                      value="danh_sach_12A1_2026.xlsx"
                    />
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="excel-sch">Trường</label>
                    <select id="excel-sch" className="admin-rbac-select">
                      <option value="nguyendu">THPT Nguyễn Du</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="excel-grd">Khối</label>
                    <select id="excel-grd" className="admin-rbac-select">
                      <option value="12">12</option>
                    </select>
                  </div>
                </div>

                <div className="admin-rbac-actions-row">
                  <button
                    className="admin-rbac-btn admin-rbac-btn--outline"
                    onClick={() => showToast('Đang tải tệp mẫu Excel chuẩn phân quyền...')}
                  >
                    Tải mẫu
                  </button>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--solid"
                    onClick={() => showToast('Đang kiểm tra và hiển thị dữ liệu tiền kiểm...')}
                  >
                    Xem trước
                  </button>
                </div>

                {/* Pre-validation Preview Table */}
                <div className="admin-rbac-table-wrap">
                  <table className="admin-rbac-table">
                    <thead>
                      <tr>
                        <th style={{ width: '22%' }}>Họ tên</th>
                        <th style={{ width: '28%' }}>Email</th>
                        <th style={{ width: '15%' }}>Vai trò</th>
                        <th style={{ width: '23%' }}>Trường / lớp</th>
                        <th style={{ width: '12%' }}>Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialExcelPreview.map((ex) => (
                        <tr key={ex.id}>
                          <td><strong>{ex.name}</strong></td>
                          <td>{ex.email}</td>
                          <td>{ex.role}</td>
                          <td>{ex.org}</td>
                          <td>
                            <span
                              className={`admin-rbac-status-pill ${
                                ex.result === 'Hợp lệ'
                                  ? 'admin-rbac-status-pill--valid'
                                  : 'admin-rbac-status-pill--error'
                              }`}
                            >
                              {ex.result}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="admin-rbac-actions-row">
                  <button
                    className="admin-rbac-btn admin-rbac-btn--solid"
                    onClick={() => showToast('✓ Đã nhập thành công 3 tài khoản hợp lệ!')}
                  >
                    Nhập hợp lệ
                  </button>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--outline"
                    onClick={() => showToast('Đã bỏ qua 1 dòng lỗi và hoàn tất nhập.')}
                  >
                    Bỏ qua lỗi
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 4: TẠO / CẬP NHẬT TÀI KHOẢN ── */}
            <section id="edit-account-panel" className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">TẠO / CẬP NHẬT TÀI KHOẢN</h3>
              <div className="admin-rbac-panel__body">
                <div className="admin-rbac-form-grid-2">
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-name">Họ tên</label>
                    <input
                      id="form-name"
                      className="admin-rbac-input"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                    />
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-user">Username</label>
                    <input
                      id="form-user"
                      className="admin-rbac-input"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                    />
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-mail">Email</label>
                    <input
                      id="form-mail"
                      className="admin-rbac-input"
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                    />
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-role">Vai trò</label>
                    <select
                      id="form-role"
                      className="admin-rbac-select"
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as any)}
                    >
                      <option value="Học sinh">Học sinh</option>
                      <option value="Giáo viên">Giáo viên</option>
                      <option value="Quản trị viên">Quản trị viên</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-sch">Trường</label>
                    <select
                      id="form-sch"
                      className="admin-rbac-select"
                      value={formSchool}
                      onChange={(e) => setFormSchool(e.target.value)}
                    >
                      <option value="THPT Nguyễn Du">THPT Nguyễn Du</option>
                      <option value="Trung tâm Lưu trữ lịch sử">Trung tâm Lưu trữ lịch sử</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-grd">Khối</label>
                    <select
                      id="form-grd"
                      className="admin-rbac-select"
                      value={formGrade}
                      onChange={(e) => setFormGrade(e.target.value)}
                    >
                      <option value="12">12</option>
                      <option value="11">11</option>
                      <option value="10">10</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-cls">Lớp</label>
                    <select
                      id="form-cls"
                      className="admin-rbac-select"
                      value={formClass}
                      onChange={(e) => setFormClass(e.target.value)}
                    >
                      <option value="12A1">12A1</option>
                      <option value="12A2">12A2</option>
                      <option value="12A3">12A3</option>
                    </select>
                  </div>
                  <div className="admin-rbac-field">
                    <label className="admin-rbac-label" htmlFor="form-sta">Trạng thái</label>
                    <select
                      id="form-sta"
                      className="admin-rbac-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as any)}
                    >
                      <option value="Hoạt động">Hoạt động</option>
                      <option value="Khóa">Khóa</option>
                      <option value="Ngừng hoạt động">Ngừng hoạt động</option>
                    </select>
                  </div>
                </div>

                <div className="admin-rbac-actions-row">
                  <button
                    className="admin-rbac-btn admin-rbac-btn--solid"
                    onClick={handleSaveAccount}
                  >
                    Tạo tài khoản
                  </button>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--outline"
                    onClick={() => showToast(`Đã gửi hướng dẫn đặt lại mật khẩu về email ${formEmail}`)}
                  >
                    Đặt lại mật khẩu
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar 4 Cards) ── */}
          <aside className="admin-rbac-sidebar">
            {/* Card 1: TÀI KHOẢN */}
            <section className="admin-rbac-panel admin-rbac-account">
              <h3 className="admin-rbac-panel__title">TÀI KHOẢN</h3>
              <div className="admin-rbac-panel__body">
                <strong>Nguyễn Văn An</strong>
                <span className="admin-rbac-role-tag">Quản trị viên</span>
                <span className="admin-rbac-school-text">Trung tâm Lưu trữ lịch sử • Bộ phận quản trị</span>
                <small className="admin-rbac-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="admin-rbac-btn--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card 2: TRUY CẬP NHANH */}
            <section className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">TRUY CẬP NHANH</h3>
              <div className="admin-rbac-panel__body">
                <div className="admin-rbac-quicklinks">
                  <button className="admin-rbac-quick-btn" onClick={() => showToast('Mở Giám sát phiên đăng nhập')}>
                    <span>Giám sát phiên đăng nhập</span> <span>→</span>
                  </button>
                  <button className="admin-rbac-quick-btn" onClick={() => showToast('Mở Nhật ký thay đổi quyền')}>
                    <span>Nhật ký thay đổi quyền</span> <span>→</span>
                  </button>
                  <button className="admin-rbac-quick-btn" onClick={() => showToast('Mở Guardrails bảo mật')}>
                    <span>Guardrails bảo mật</span> <span>→</span>
                  </button>
                  <button className="admin-rbac-quick-btn" onClick={() => showToast('Mở Cài đặt AI')}>
                    <span>Cài đặt AI</span> <span>→</span>
                  </button>
                  <button className="admin-rbac-quick-btn" onClick={() => showToast('Mở Cài đặt hệ thống')}>
                    <span>Cài đặt hệ thống</span> <span>→</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Card 3: RBAC MINH HỌA */}
            <section className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">RBAC MINH HỌA</h3>
              <div className="admin-rbac-panel__body">
                <p style={{ fontSize: '12.5px', color: 'var(--ar-muted)', margin: '0 0 8px', lineHeight: 1.4 }}>
                  3 cổng học sinh, giáo viên và quản trị viên. Không có vai trò Superadmin hoặc AI trong hệ thống.
                </p>

                <table className="admin-rbac-matrix-table">
                  <thead>
                    <tr>
                      <th style={{ width: '32%' }}>Cổng</th>
                      <th style={{ width: '28%' }}>Vai trò</th>
                      <th style={{ width: '40%' }}>Quyền hạn</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Cổng học sinh</strong></td>
                      <td>Học sinh</td>
                      <td>Xem hồ sơ, theo dõi tiến độ, làm bài tập</td>
                    </tr>
                    <tr>
                      <td><strong>Cổng giáo viên</strong></td>
                      <td>Giáo viên</td>
                      <td>Theo dõi lớp, giao bài, xem báo cáo</td>
                    </tr>
                    <tr>
                      <td><strong>Cổng quản trị viên</strong></td>
                      <td>Quản trị viên</td>
                      <td>Quản lý tài khoản, phân quyền, giám sát hệ thống</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Card 4: CẢNH BÁO THAO TÁC NHẠY CẢM */}
            <section className="admin-rbac-panel">
              <h3 className="admin-rbac-panel__title">CẢNH BÁO THAO TÁC NHẠY CẢM</h3>
              <div className="admin-rbac-panel__body">
                <p className="admin-rbac-sensitive-desc">
                  Đặt lại mật khẩu và thu hồi phiên đăng nhập chỉ được thực hiện sau khi xác nhận. Tránh lộ mật khẩu hoặc khóa thật.
                </p>

                <div className="admin-rbac-actions-row" style={{ marginTop: 0 }}>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--outline"
                    onClick={() => showToast('Vui lòng nhập mật khẩu quản trị để xác nhận đặt lại.')}
                  >
                    Xác nhận đặt lại
                  </button>
                  <button
                    className="admin-rbac-btn admin-rbac-btn--solid"
                    onClick={() => showToast('✓ Đã thu hồi toàn bộ phiên đăng nhập của người dùng!')}
                  >
                    Thu hồi phiên
                  </button>
                </div>

                <div className="admin-rbac-alert-box">
                  Không sử dụng mật khẩu thật trong dữ liệu minh họa. Chỉ dùng cho mục đích kiểm thử giao diện.
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="admin-rbac-footer">
        <div className="admin-rbac-footer__inner">
          <div className="admin-rbac-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="admin-rbac-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
