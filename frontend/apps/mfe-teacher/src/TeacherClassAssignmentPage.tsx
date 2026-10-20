import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/TeacherClassAssignmentPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ClassAssignmentProps = Pick<RemoteAppProps, 'onNavigate'>;

type StudentMember = {
  id: string;
  code: string;
  name: string;
  status: 'Còn học' | 'Chuyển lớp' | 'Nghỉ học';
};

const initialStudents: StudentMember[] = [
  { id: '1', code: 'HS-12A1-001', name: 'Nguyễn Minh Anh', status: 'Còn học' },
  { id: '2', code: 'HS-12A1-002', name: 'Trần Quốc Huy', status: 'Còn học' },
  { id: '3', code: 'HS-12A1-003', name: 'Phạm Đức Long', status: 'Chuyển lớp' },
  { id: '4', code: 'HS-12A1-004', name: 'Đỗ Thanh An', status: 'Còn học' },
  { id: '5', code: 'HS-12A1-005', name: 'Bùi Hà My', status: 'Còn học' },
  { id: '6', code: 'HS-12A1-006', name: 'Lê Ngọc Mai', status: 'Còn học' },
];

type AssignedTask = {
  id: string;
  title: string;
  status: 'Đã phát hành' | 'Nháp' | 'Đóng';
  targetGroup: string;
  progress: string;
};

const initialAssignments: AssignedTask[] = [
  { id: 'a1', title: 'Bài ôn Kế hoạch Nava', status: 'Đã phát hành', targetGroup: 'Đỏ / vàng', progress: '0/30 nộp' },
  { id: 'a2', title: 'Kiểm tra giữa kỳ', status: 'Nháp', targetGroup: 'Cả lớp', progress: 'Chưa mở' },
  { id: 'a3', title: 'Bài tập củng cố Điện Biên Phủ', status: 'Đóng', targetGroup: 'Nhóm xanh', progress: '12/12 nộp' },
  { id: 'a4', title: 'Bài thực hành chủ đề Nava', status: 'Đã phát hành', targetGroup: 'Đỏ / vàng', progress: '8/30 nộp' },
];

type RemedialStudent = {
  id: string;
  name: string;
  topicScore: string;
  diagnosis: string;
  recommendation: string;
  tier: 'red' | 'amber' | 'green';
};

const initialRemedials: RemedialStudent[] = [
  { id: 'r1', name: 'Nguyễn Minh Anh', topicScore: '52% • Đỏ', diagnosis: 'Nhầm mục tiêu với kết quả', recommendation: 'Ôn 3 phút + CAT', tier: 'red' },
  { id: 'r2', name: 'Trần Quốc Huy', topicScore: '44% • Đỏ', diagnosis: 'Chưa rõ hai bước', recommendation: 'Sơ đồ và câu dễ', tier: 'red' },
  { id: 'r3', name: 'Phạm Đức Long', topicScore: '39% • Đỏ', diagnosis: 'Thiếu bối cảnh năm 1953', recommendation: 'Đọc lại bài', tier: 'red' },
  { id: 'r4', name: 'Đỗ Thanh An', topicScore: '65% • Vàng', diagnosis: 'Liên hệ Đông–Xuân còn yếu', recommendation: 'Câu vận dụng vừa', tier: 'amber' },
];

export default function TeacherClassAssignmentPage({ onNavigate }: ClassAssignmentProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Form states
  const [className, setClassName] = useState('12A1 • THPT Nguyễn Du');
  const [classCode, setClassCode] = useState('CLS-12A1-2026');
  const [grade, setGrade] = useState('12 • THPT');
  const [academicYear, setAcademicYear] = useState('2025–2026');
  const [homeroomTeacher, setHomeroomTeacher] = useState('Trần Thu Hà • Lịch sử');
  const [studentCountStr, setStudentCountStr] = useState('40 học sinh • 30 cần hỗ trợ');

  // Quick assignment states
  const [selectedExam, setSelectedExam] = useState('Tạo đề mới hoặc chọn đề đã phê duyệt • Kế hoạch Nava');
  const [targetGroup, setTargetGroup] = useState('Đỏ / vàng theo chủ đề • 30 học sinh');
  const [deadline, setDeadline] = useState('14/10/2026 • 21:00');
  const [duration, setDuration] = useState('45 phút • 1 lần nộp');

  // Filter tab for group details
  const [activeTier, setActiveTier] = useState<'all' | 'green' | 'amber' | 'red'>('all');

  const teacherNavItems = [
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

  const handleQuickAssign = () => {
    showToast(`✓ Đã 1-Click giao bài "${selectedExam}" cho ${targetGroup}!`);
  };

  const handleAssignAll = () => {
    setTargetGroup('Cả lớp • 40 học sinh');
    showToast('✓ Đã chuyển nhóm nhận sang: Cả lớp (40 học sinh)!');
  };

  const filteredRemedials = activeTier === 'all'
    ? initialRemedials
    : initialRemedials.filter((r) => r.tier === activeTier);

  return (
    <div
      className="class-assign-page"
      style={{
        '--ca-paper': `url(${paper})`,
        '--ca-pattern': `url(${pattern})`,
        '--ca-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="class-assign-masthead">
        <img className="class-assign-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="class-assign-masthead__motif" src={historyMotif} alt="" />
        <img className="class-assign-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="class-assign-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Teacher Navigation ── */}
      <nav className={`class-assign-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng giáo viên">
        <button
          className="class-assign-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="class-assign-nav__items">
          {teacherNavItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'classes' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="class-assign-content">
        <p className="class-assign-breadcrumb">
          Trang chủ / Cổng giáo viên / Lớp học &amp; giao bài
        </p>
        <div className="class-assign-heading">
          <h2>Lớp học &amp; giao bài</h2>
          <p>Quản lý danh sách thành viên, giao bài theo nhóm đỏ/vàng và theo dõi kết quả học tập theo chủ đề.</p>
        </div>

        {toastMsg && <div className="class-assign-toast">{toastMsg}</div>}

        <div className="class-assign-layout">
          {/* ── Left Column (5 Panels) ── */}
          <div className="class-assign-main-column">
            {/* ── Panel 1: THÔNG TIN LỚP HỌC ── */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">THÔNG TIN LỚP HỌC</h3>
              <div className="class-assign-panel__body">
                <div className="class-assign-form-grid">
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-name">Tên lớp</label>
                    <input
                      id="cls-name"
                      className="class-assign-input"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-code">Mã lớp</label>
                    <input
                      id="cls-code"
                      className="class-assign-input"
                      value={classCode}
                      onChange={(e) => setClassCode(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-grade">Khối</label>
                    <input
                      id="cls-grade"
                      className="class-assign-input"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-year">Niên khóa</label>
                    <input
                      id="cls-year"
                      className="class-assign-input"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-teacher">Giáo viên chủ nhiệm</label>
                    <input
                      id="cls-teacher"
                      className="class-assign-input"
                      value={homeroomTeacher}
                      onChange={(e) => setHomeroomTeacher(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="cls-count">Số học sinh</label>
                    <input
                      id="cls-count"
                      className="class-assign-input"
                      value={studentCountStr}
                      onChange={(e) => setStudentCountStr(e.target.value)}
                    />
                  </div>
                </div>

                <div className="class-assign-actions-row">
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={() => showToast('Mở hộp thoại nhập mã lớp để thêm học sinh.')}
                  >
                    Thêm học sinh theo mã lớp
                  </button>
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={() => showToast('Mở bộ lọc tìm kiếm học sinh.')}
                  >
                    Tìm / lọc học sinh
                  </button>
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={() => showToast('Đang xuất danh sách lớp ra file Excel/CSV...')}
                  >
                    Xuất danh sách lớp
                  </button>
                </div>

                <p className="class-assign-note">
                  Dữ liệu minh họa cho lớp 12A1 • 40 học sinh • 30 học sinh đỏ/vàng cần hỗ trợ theo chủ đề Kế hoạch Nava.
                </p>
              </div>
            </section>

            {/* ── Panel 2: DANH SÁCH THÀNH VIÊN ── */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">DANH SÁCH THÀNH VIÊN</h3>
              <div className="class-assign-panel__body">
                <div className="class-assign-table-wrap">
                  <table className="class-assign-table">
                    <thead>
                      <tr>
                        <th style={{ width: '32%' }}>Học sinh</th>
                        <th style={{ width: '28%' }}>Mã học sinh</th>
                        <th style={{ width: '22%' }}>Trạng thái</th>
                        <th style={{ width: '18%' }}>Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialStudents.map((st) => (
                        <tr key={st.id}>
                          <td><strong>{st.name}</strong></td>
                          <td>{st.code}</td>
                          <td>
                            <span
                              className={`class-assign-status-pill ${
                                st.status === 'Còn học'
                                  ? 'class-assign-status-pill--active'
                                  : 'class-assign-status-pill--moved'
                              }`}
                            >
                              {st.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="class-assign-link-action"
                              onClick={() => showToast(`Xem hồ sơ học tập của ${st.name}`)}
                            >
                              Chi tiết
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="class-assign-note">
                  40 học sinh • 36 còn học • 4 chuyển lớp / nghỉ học. Tìm nhanh theo mã lớp hoặc lọc theo trạng thái.
                </p>
              </div>
            </section>

            {/* ── Panel 3: GIAO BÀI NHANH ── */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">GIAO BÀI NHANH</h3>
              <div className="class-assign-panel__body">
                <div className="class-assign-badge-row">
                  <span className="class-assign-badge-red">1-Click Giao bài</span>
                  <span className="class-assign-badge-amber">30 học sinh đỏ / vàng</span>
                </div>

                <div className="class-assign-form-grid">
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="assign-exam">Chọn đề</label>
                    <input
                      id="assign-exam"
                      className="class-assign-input"
                      value={selectedExam}
                      onChange={(e) => setSelectedExam(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="assign-target">Nhóm nhận</label>
                    <input
                      id="assign-target"
                      className="class-assign-input"
                      value={targetGroup}
                      onChange={(e) => setTargetGroup(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="assign-deadline">Hạn nộp</label>
                    <input
                      id="assign-deadline"
                      className="class-assign-input"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </div>
                  <div className="class-assign-field">
                    <label className="class-assign-label" htmlFor="assign-duration">Thời gian làm</label>
                    <input
                      id="assign-duration"
                      className="class-assign-input"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                    />
                  </div>
                </div>

                <div className="class-assign-actions-row">
                  <button
                    className="class-assign-btn class-assign-btn--solid"
                    onClick={handleQuickAssign}
                  >
                    1-Click Giao bài
                  </button>
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={() => go('assistant')}
                  >
                    Xem đề đã phê duyệt
                  </button>
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={handleAssignAll}
                  >
                    Giao cả lớp
                  </button>
                </div>

                <p className="class-assign-note">
                  Bài ôn mới 0/30 đã nộp. Hạn 14/10/2026 21:00. Giao nhanh cho nhóm đỏ/vàng theo chủ đề Kế hoạch Nava.
                </p>
              </div>
            </section>

            {/* ── Panel 4: BẢNG BÀI ĐÃ GIAO ── */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">BẢNG BÀI ĐÃ GIAO</h3>
              <div className="class-assign-panel__body">
                <div className="class-assign-table-wrap">
                  <table className="class-assign-table">
                    <thead>
                      <tr>
                        <th style={{ width: '38%' }}>Bài giao</th>
                        <th style={{ width: '22%' }}>Trạng thái</th>
                        <th style={{ width: '22%' }}>Nhóm nhận</th>
                        <th style={{ width: '18%' }}>Tiến độ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {initialAssignments.map((a) => (
                        <tr key={a.id}>
                          <td><strong>{a.title}</strong></td>
                          <td>
                            <span
                              className={`class-assign-status-pill ${
                                a.status === 'Đã phát hành'
                                  ? 'class-assign-status-pill--published'
                                  : a.status === 'Đóng'
                                  ? 'class-assign-status-pill--closed'
                                  : 'class-assign-status-pill--draft'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td>{a.targetGroup}</td>
                          <td><strong>{a.progress}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="class-assign-note">
                  Theo dõi tiến độ nộp bài theo trạng thái: nháp, đã phát hành, đóng và quá hạn.
                </p>
              </div>
            </section>

            {/* ── Panel 5: CHI TIẾT NHÓM NHẬN ── */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">CHI TIẾT NHÓM NHẬN</h3>
              <div className="class-assign-panel__body">
                {/* Group Filter Tabs */}
                <div className="class-assign-group-tabs">
                  <button
                    className={`class-assign-group-tab class-assign-group-tab--green ${
                      activeTier === 'green' ? 'is-active' : ''
                    }`}
                    onClick={() => setActiveTier((t) => (t === 'green' ? 'all' : 'green'))}
                  >
                    Xanh ≥80% • 10 HS
                  </button>
                  <button
                    className={`class-assign-group-tab class-assign-group-tab--amber ${
                      activeTier === 'amber' ? 'is-active' : ''
                    }`}
                    onClick={() => setActiveTier((t) => (t === 'amber' ? 'all' : 'amber'))}
                  >
                    Vàng 60–79% • 16 HS
                  </button>
                  <button
                    className={`class-assign-group-tab class-assign-group-tab--red ${
                      activeTier === 'red' ? 'is-active' : ''
                    }`}
                    onClick={() => setActiveTier((t) => (t === 'red' ? 'all' : 'red'))}
                  >
                    Đỏ &lt;60% • 14 HS
                  </button>
                </div>

                <div className="class-assign-table-wrap">
                  <table className="class-assign-table">
                    <thead>
                      <tr>
                        <th style={{ width: '25%' }}>Học sinh</th>
                        <th style={{ width: '22%' }}>Chủ đề Nava</th>
                        <th style={{ width: '30%' }}>Chẩn đoán</th>
                        <th style={{ width: '23%' }}>Gợi ý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRemedials.map((rm) => (
                        <tr key={rm.id}>
                          <td><strong>{rm.name}</strong></td>
                          <td>
                            <strong style={{ color: rm.tier === 'red' ? '#c3423f' : '#d97706' }}>
                              {rm.topicScore}
                            </strong>
                          </td>
                          <td>{rm.diagnosis}</td>
                          <td>{rm.recommendation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="class-assign-actions-row">
                  <button
                    className="class-assign-btn class-assign-btn--solid"
                    onClick={() => showToast('✓ Đã kích hoạt giao bài cho 30 học sinh nhóm đỏ/vàng!')}
                  >
                    Giao bài nhóm đỏ / vàng
                  </button>
                  <button
                    className="class-assign-btn class-assign-btn--outline"
                    onClick={() => showToast('Hiển thị toàn bộ danh sách 30 học sinh đỏ/vàng.')}
                  >
                    Xem đủ 30 học sinh
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="class-assign-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="class-assign-panel class-assign-account">
              <h3 className="class-assign-panel__title">TÀI KHOẢN</h3>
              <div className="class-assign-panel__body">
                <strong>Trần Thu Hà</strong>
                <span className="class-assign-role-tag">Giáo viên</span>
                <span className="class-assign-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="class-assign-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="class-assign-btn--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: ƯU TIÊN TUẦN NÀY */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">ƯU TIÊN TUẦN NÀY</h3>
              <div className="class-assign-panel__body">
                <p className="class-assign-priority-name">Kế hoạch Nava</p>
                <p className="class-assign-priority-stats">14 đỏ • 16 vàng</p>
                <p className="class-assign-priority-desc">
                  Bài ôn mới: 0/30 đã nộp. Hạn 14/10 lúc 21:00.
                </p>
                <button
                  className="class-assign-btn class-assign-btn--outline"
                  style={{ width: '100%' }}
                  onClick={() => showToast('Chuyển tới bảng theo dõi chi tiết tiến độ bài giao.')}
                >
                  Theo dõi bài giao
                </button>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="class-assign-panel">
              <h3 className="class-assign-panel__title">TRUY CẬP NHANH</h3>
              <div className="class-assign-panel__body">
                <div className="class-assign-quicklinks">
                  <button className="class-assign-quick-btn" onClick={() => go('heatmap')}>
                    <span>Tổng quan &amp; báo cáo</span> <span>→</span>
                  </button>
                  <button className="class-assign-quick-btn" onClick={() => go('dag')}>
                    <span>Cây sự kiện</span> <span>→</span>
                  </button>
                  <button className="class-assign-quick-btn" onClick={() => go('bank')}>
                    <span>Ngân hàng câu hỏi</span> <span>→</span>
                  </button>
                  <button className="class-assign-quick-btn" onClick={() => go('assistant')}>
                    <span>Trợ lý sư phạm</span> <span>→</span>
                  </button>
                  <button className="class-assign-quick-btn is-active" onClick={() => go('classes')}>
                    <span>Lớp học &amp; giao bài</span> <span>→</span>
                  </button>
                  <button className="class-assign-quick-btn" onClick={() => go('library')}>
                    <span>Thư viện tư liệu</span> <span>→</span>
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="class-assign-footer">
        <div className="class-assign-footer__inner">
          <div className="class-assign-footer__left">
            <h3>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h3>
            <p>Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
            <span>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</span>
          </div>
          <div className="class-assign-footer__right">
            <strong>Ba cổng • Một hành trình tri thức</strong>
            <p>Học sinh • Giáo viên • Quản trị viên</p>
            <small>Giao diện minh họa cho hoạt động học tập</small>
          </div>
        </div>
      </footer>
    </div>
  );
}
