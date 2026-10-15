import { useState, type CSSProperties } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/StudyNotebookPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type NotebookProps = Pick<RemoteAppProps, 'onNavigate'>;

type NoteItem = {
  id: string;
  title: string;
  topic: string;
  type: 'chat' | 'custom';
  date: string;
  fullDate: string;
  content: string;
  understanding: string;
  source: string;
};

const initialNotes: NoteItem[] = [
  {
    id: 'n1',
    title: 'Đánh chắc, tiến chắc',
    topic: 'Điện Biên Phủ',
    type: 'chat',
    date: '12/10',
    fullDate: '12/10/2026 • 08:47',
    content:
      'Quyết định đổi phương châm tác chiến dựa trên đánh giá tình hình thực tế, khả năng chuẩn bị của bộ đội và hệ thống phòng ngự của địch. Đánh chắc, tiến chắc: chuẩn bị kỹ, đánh từng bước, bảo đảm thắng lợi. Đây là diễn giải từ cuộc trò chuyện với gia sư, không phải lời nói nguyên bản của nhân vật.',
    understanding:
      'Không áp dụng một kế hoạch cứng nhắc khi điều kiện thực tế đã thay đổi. Cần liên hệ với hậu cần và ba đợt tiến công.',
    source: 'Bài học Điện Biên Phủ đã duyệt • Bảo tàng Chiến thắng Điện Biên Phủ.',
  },
  {
    id: 'n2',
    title: 'Phân biệt mục tiêu và kết quả',
    topic: 'Kế hoạch Nava',
    type: 'custom',
    date: '12/10',
    fullDate: '12/10/2026 • 14:15',
    content:
      'Mục tiêu: giành thắng lợi quân sự quyết định. Kết quả thực tế: kế hoạch bị phá sản sau chiến thắng Điện Biên Phủ. Không nhầm điều Pháp muốn đạt với điều đã xảy ra.',
    understanding:
      'Pháp muốn xoay chuyển cục diện trong 18 tháng nhưng thất bại hoàn toàn.',
    source: 'SGK Lịch sử 12 • Chương trình GDPT mới',
  },
  {
    id: 'n3',
    title: 'Hai bước của kế hoạch Nava',
    topic: 'Kế hoạch Nava',
    type: 'custom',
    date: '11/10',
    fullDate: '11/10/2026 • 09:20',
    content:
      'Bước 1: Thu Đông 1953 và Xuân 1954 giữ thế phòng ngự ở miền Bắc, tấn công miền Nam. Bước 2: từ Thu Đông 1954 chuyển lực lượng ra Bắc tiến công chiến lược.',
    understanding: 'Kế hoạch phân bổ theo hai giai đoạn thời gian và không gian rõ rệt.',
    source: 'SGK Lịch sử 12 • Bài 11',
  },
  {
    id: 'n4',
    title: 'Ý nghĩa chiến thắng 1954',
    topic: 'Điện Biên Phủ',
    type: 'chat',
    date: '10/10',
    fullDate: '10/10/2026 • 16:30',
    content:
      'Đập tan hoàn toàn kế hoạch Nava, giáng đòn quyết định vào ý chí xâm lược của thực dân Pháp, buộc Pháp phải ký Hiệp định Genève chấm dứt chiến tranh.',
    understanding: 'Ý nghĩa to lớn cả về mặt quân sự, chính trị và ngoại giao quốc tế.',
    source: 'Hồ sơ Di tích Lịch sử Chiến trường Điện Biên Phủ',
  },
  {
    id: 'n5',
    title: 'Xe tăng 390 và ngày 30/4',
    topic: 'Hồ Chí Minh 1975',
    type: 'custom',
    date: '09/10',
    fullDate: '09/10/2026 • 10:05',
    content:
      'Chiếc xe tăng húc đổ cổng chính Dinh Độc Lập lúc 11h30 ngày 30/4/1975, đánh dấu thời khắc giải phóng hoàn toàn miền Nam thống nhất đất nước.',
    understanding: 'Hiện vật lịch sử biểu tượng cho ngày toàn thắng non sông thống nhất.',
    source: 'Bảo tàng Lịch sử Quân sự Việt Nam',
  },
];

const navItems = [
  ['Trang chủ', 'home'],
  ['Bản đồ', 'map'],
  ['Bài học', 'lessons'],
  ['Bài tập', 'cat'],
  ['Gia sư', 'chat'],
  ['Sổ tay', 'notebook'],
];

const quickLinks = [
  ['Bản đồ tri thức', 'map'],
  ['Bài học & CAT', 'lessons'],
  ['Ôn tập 3 phút', 'review'],
  ['Quét ảnh tư liệu', 'scanner'],
  ['Gia sư & nhập vai', 'chat'],
  ['Sổ tay học tập', 'notebook'],
  ['Bài tập & tiến độ', 'assignments'],
];

export default function StudyNotebookPage({ onNavigate }: NotebookProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notes, setNotes] = useState<NoteItem[]>(initialNotes);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterTopic, setFilterTopic] = useState('all');
  const [filterType, setFilterType] = useState('all');

  // Panel 2: Editing state
  const [activeNote, setActiveNote] = useState<NoteItem>(initialNotes[0]);
  const [editTitle, setEditTitle] = useState(initialNotes[0].title);
  const [editTopic, setEditTopic] = useState(initialNotes[0].topic);
  const [editContent, setEditContent] = useState(initialNotes[0].content);
  const [editUnderstanding, setEditUnderstanding] = useState(initialNotes[0].understanding);
  const [showSourceInfo, setShowSourceInfo] = useState(false);

  // Panel 3: New Note state
  const [newTitle, setNewTitle] = useState('Phân biệt mục tiêu và kết quả kế hoạch Nava');
  const [newContent, setNewContent] = useState(
    'Mục tiêu: giành thắng lợi quân sự quyết định. Kết quả thực tế: kế hoạch bị phá sản sau chiến thắng Điện Biên Phủ. Không nhầm điều Pháp muốn đạt với điều đã xảy ra.'
  );

  // Panel 4: Delete Confirm state
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(initialNotes[0]);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      assignments: 'assignments',
      review: 'review',
      scanner: 'scanner',
      chat: 'chat',
      notebook: 'notebook',
      profile: 'profile',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    const matchKeyword =
      !searchKeyword.trim() ||
      n.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
      n.content.toLowerCase().includes(searchKeyword.toLowerCase());
    const matchTopic = filterTopic === 'all' || n.topic === filterTopic;
    const matchType =
      filterType === 'all' ||
      (filterType === 'chat' && n.type === 'chat') ||
      (filterType === 'custom' && n.type === 'custom');
    return matchKeyword && matchTopic && matchType;
  });

  const handleSelectNote = (n: NoteItem) => {
    setActiveNote(n);
    setEditTitle(n.title);
    setEditTopic(n.topic);
    setEditContent(n.content);
    setEditUnderstanding(n.understanding);
    setDeleteTarget(n);
  };

  const handleSaveEdit = () => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNote.id
          ? {
              ...n,
              title: editTitle,
              topic: editTopic,
              content: editContent,
              understanding: editUnderstanding,
            }
          : n
      )
    );
    showFeedback('✓ Đã lưu thay đổi vào sổ tay!');
  };

  const handleResetEdit = () => {
    setEditTitle(activeNote.title);
    setEditTopic(activeNote.topic);
    setEditContent(activeNote.content);
    setEditUnderstanding(activeNote.understanding);
  };

  const handleCreateNewNote = () => {
    if (!newTitle.trim()) return;
    const newNote: NoteItem = {
      id: 'n_' + Date.now(),
      title: newTitle,
      topic: 'Kế hoạch Nava',
      type: 'custom',
      date: '15/10',
      fullDate: '15/10/2026 • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      content: newContent,
      understanding: 'Ghi chú tự viết của học sinh.',
      source: 'SGK Lịch sử 12 • Chương trình GDPT mới',
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNote(newNote);
    handleSelectNote(newNote);
    showFeedback('✓ Đã tạo và lưu ghi chú mới!');
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setNotes((prev) => prev.filter((n) => n.id !== deleteTarget.id));
    if (activeNote.id === deleteTarget.id) {
      const remaining = notes.filter((n) => n.id !== deleteTarget.id);
      if (remaining.length > 0) {
        handleSelectNote(remaining[0]);
      }
    }
    showFeedback(`✓ Đã xóa ghi chú "${deleteTarget.title}"`);
  };

  return (
    <div
      className="notebook-page"
      style={{
        '--nb-paper': `url(${paper})`,
        '--nb-pattern': `url(${pattern})`,
        '--nb-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="notebook-masthead">
        <img className="notebook-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="notebook-masthead__motif" src={historyMotif} alt="" />
        <img className="notebook-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="notebook-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      {/* ── Navigation ── */}
      <nav className={`notebook-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
        <button
          className="notebook-nav__toggle"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
        >
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng
        </button>
        <div className="notebook-nav__items">
          {navItems.map(([label, tab]) => (
            <button
              key={tab}
              className={tab === 'notebook' ? 'is-current' : ''}
              onClick={() => go(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main Content Container ── */}
      <main className="notebook-content">
        <p className="notebook-breadcrumb">
          Trang chủ / Cổng học sinh / Sổ tay học tập của Minh Anh
        </p>
        <div className="notebook-heading">
          <h2>Sổ tay học tập của Minh Anh</h2>
          <p>Ghi điều em hiểu, lưu điều em muốn nhớ. Chỉ em được xem và quản lý sổ tay cá nhân.</p>
        </div>

        {feedbackMsg && <div className="notebook-toast-feedback">{feedbackMsg}</div>}

        <div className="notebook-layout">
          {/* ── Left Column ── */}
          <div className="notebook-main-column">
            {/* ── Panel 1: GHI CHÚ CỦA EM ── */}
            <section className="notebook-panel notebook-notes-panel">
              <h3 className="notebook-panel__title">GHI CHÚ CỦA EM</h3>
              <div className="notebook-panel__body">
                {/* Search / Filters Row */}
                <div className="notebook-filters-row">
                  <div className="notebook-filter-item">
                    <label htmlFor="search-input" className="notebook-label">
                      Tìm ghi chú
                    </label>
                    <input
                      id="search-input"
                      type="text"
                      className="notebook-input"
                      placeholder="Nhập từ khóa trong tiêu đề hoặc nội dung..."
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                    />
                  </div>
                  <div className="notebook-filter-item">
                    <label htmlFor="topic-select" className="notebook-label">
                      Chủ đề
                    </label>
                    <select
                      id="topic-select"
                      className="notebook-select"
                      value={filterTopic}
                      onChange={(e) => setFilterTopic(e.target.value)}
                    >
                      <option value="all">Tất cả chủ đề ▾</option>
                      <option value="Điện Biên Phủ">Điện Biên Phủ</option>
                      <option value="Kế hoạch Nava">Kế hoạch Nava</option>
                      <option value="Hồ Chí Minh 1975">Hồ Chí Minh 1975</option>
                    </select>
                  </div>
                  <div className="notebook-filter-item">
                    <label htmlFor="type-select" className="notebook-label">
                      Loại ghi chú
                    </label>
                    <select
                      id="type-select"
                      className="notebook-select"
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                    >
                      <option value="all">Tự viết / Chat đã lưu ▾</option>
                      <option value="custom">Tự viết</option>
                      <option value="chat">Chat đã lưu</option>
                    </select>
                  </div>
                </div>

                <div className="notebook-actions-row">
                  <button
                    className="notebook-button notebook-button--solid"
                    onClick={() => {
                      const el = document.getElementById('new-note-sec');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    + Ghi chú mới
                  </button>
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={() => {
                      /* filter already triggers on state change */
                    }}
                  >
                    Tìm kiếm
                  </button>
                </div>

                {/* Table of Notes */}
                <div className="notebook-table-wrap">
                  <table className="notebook-table">
                    <thead>
                      <tr>
                        <th>Tiêu đề</th>
                        <th>Chủ đề</th>
                        <th>Loại / Ngày</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredNotes.map((note) => {
                        const isSelected = activeNote.id === note.id;
                        return (
                          <tr
                            key={note.id}
                            className={isSelected ? 'is-selected-row' : ''}
                            onClick={() => handleSelectNote(note)}
                          >
                            <td className="notebook-cell-title">
                              <strong>{note.title}</strong>
                            </td>
                            <td>{note.topic}</td>
                            <td>
                              {note.type === 'chat' ? 'Chat đã lưu' : 'Tự viết'} • {note.date}
                            </td>
                            <td className="notebook-cell-actions">
                              <button
                                className="notebook-action-link"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectNote(note);
                                }}
                              >
                                Chi tiết / Sửa / Xóa
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredNotes.length === 0 && (
                        <tr>
                          <td colSpan={4} className="notebook-cell-empty">
                            Không tìm thấy ghi chú nào phù hợp bộ lọc.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="notebook-notes-footer-note">
                  {notes.length} ghi chú minh họa • Mỗi đoạn chat lưu kèm nguồn và nhãn AI.
                </p>
              </div>
            </section>

            {/* ── Panel 2: CHI TIẾT & CHỈNH SỬA ── */}
            <section className="notebook-panel notebook-detail-panel">
              <h3 className="notebook-panel__title">CHI TIẾT &amp; CHỈNH SỬA</h3>
              <div className="notebook-panel__body">
                <div className="notebook-detail-meta">
                  <span
                    className={`notebook-tag ${
                      activeNote.type === 'chat' ? 'notebook-tag--chat' : 'notebook-tag--custom'
                    }`}
                  >
                    {activeNote.type === 'chat' ? 'Chat đã lưu' : 'Tự viết'}
                  </span>
                  <span className="notebook-date-text">{activeNote.fullDate}</span>
                </div>

                <div className="notebook-form-group">
                  <label htmlFor="edit-title" className="notebook-label">
                    Tiêu đề
                  </label>
                  <input
                    id="edit-title"
                    type="text"
                    className="notebook-input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </div>

                <div className="notebook-form-group">
                  <label htmlFor="edit-topic" className="notebook-label">
                    Gắn chủ đề
                  </label>
                  <select
                    id="edit-topic"
                    className="notebook-select"
                    value={editTopic}
                    onChange={(e) => setEditTopic(e.target.value)}
                  >
                    <option value="Điện Biên Phủ">Điện Biên Phủ 1954 ▾</option>
                    <option value="Kế hoạch Nava">Kế hoạch Nava 1953 ▾</option>
                    <option value="Hồ Chí Minh 1975">Chiến dịch Hồ Chí Minh 1975 ▾</option>
                  </select>
                </div>

                <div className="notebook-form-group">
                  <label htmlFor="edit-content" className="notebook-label">
                    Nội dung ghi chú
                  </label>
                  <textarea
                    id="edit-content"
                    className="notebook-textarea"
                    rows={4}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                </div>

                <div className="notebook-form-group">
                  <label htmlFor="edit-understanding" className="notebook-label">
                    Ý hiểu của em
                  </label>
                  <textarea
                    id="edit-understanding"
                    className="notebook-textarea"
                    rows={3}
                    value={editUnderstanding}
                    onChange={(e) => setEditUnderstanding(e.target.value)}
                  />
                </div>

                <div className="notebook-source-block">
                  <label className="notebook-label">Nguồn của đoạn chat</label>
                  <p className="notebook-source-line">{activeNote.source}</p>

                  <div className="notebook-alert-box">
                    Nội dung nhập vai là mô phỏng AI. Thông tin nguồn được giữ khi sửa ghi chú để em
                    có thể kiểm chứng lại.
                  </div>
                </div>

                {showSourceInfo && (
                  <div className="notebook-source-card">
                    <strong>Thông tin kiểm định lưu trữ:</strong>
                    <p>• Mã tham chiếu học liệu: REF-1954-DBP-01</p>
                    <p>• Trích lục từ: Bảo tàng Chiến thắng lịch sử Điện Biên Phủ</p>
                    <p>• Người kiểm duyệt: Cô Trần Thu Hà (Tổ Sử)</p>
                  </div>
                )}

                <div className="notebook-actions-row">
                  <button
                    className="notebook-button notebook-button--solid"
                    onClick={handleSaveEdit}
                  >
                    Lưu thay đổi
                  </button>
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={handleResetEdit}
                  >
                    Hủy sửa
                  </button>
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={() => {
                      setDeleteTarget(activeNote);
                      const el = document.getElementById('delete-confirm-sec');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Xóa ghi chú
                  </button>
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={() => setShowSourceInfo((v) => !v)}
                  >
                    {showSourceInfo ? 'Đóng nguồn' : 'Mở nguồn'}
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 3: GHI CHÚ TỰ VIẾT ── */}
            <section
              id="new-note-sec"
              className="notebook-panel notebook-custom-panel"
            >
              <h3 className="notebook-panel__title">GHI CHÚ TỰ VIẾT</h3>
              <div className="notebook-panel__body">
                <div className="notebook-form-group">
                  <label htmlFor="new-title" className="notebook-label">
                    Tiêu đề ghi chú mới
                  </label>
                  <input
                    id="new-title"
                    type="text"
                    className="notebook-input"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Nhập tiêu đề ghi chú..."
                  />
                </div>

                <div className="notebook-form-group">
                  <label htmlFor="new-content" className="notebook-label">
                    Nội dung
                  </label>
                  <textarea
                    id="new-content"
                    className="notebook-textarea"
                    rows={4}
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    placeholder="Nhập nội dung tóm tắt hoặc ý hiểu của em..."
                  />
                </div>

                <div className="notebook-actions-row">
                  <button
                    className="notebook-button notebook-button--solid"
                    onClick={handleCreateNewNote}
                  >
                    Lưu ghi chú mới
                  </button>
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={() =>
                      showFeedback('✓ Đã gắn nguồn tham chiếu từ bài học hiện tại!')
                    }
                  >
                    Gắn nguồn tham khảo
                  </button>
                </div>
              </div>
            </section>

            {/* ── Panel 4: XÁC NHẬN XÓA ── */}
            <section
              id="delete-confirm-sec"
              className="notebook-panel notebook-delete-panel"
            >
              <h3 className="notebook-panel__title">XÁC NHẬN XÓA</h3>
              <div className="notebook-panel__body">
                <p className="notebook-delete-warning">
                  Xóa ghi chú &ldquo;{deleteTarget?.title || 'Đánh chắc, tiến chắc'}&rdquo;? Ghi chú
                  và phần diễn giải của em sẽ được xóa khỏi sổ tay, không xóa cuộc trò chuyện gốc.
                </p>
                <div className="notebook-actions-row">
                  <button
                    className="notebook-button notebook-button--outline"
                    onClick={() => {
                      showFeedback('Đã hủy thao tác xóa.');
                    }}
                  >
                    Giữ ghi chú
                  </button>
                  <button
                    className="notebook-button notebook-button--solid"
                    onClick={handleConfirmDelete}
                  >
                    Xác nhận xóa
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="notebook-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="notebook-panel notebook-account">
              <h3 className="notebook-panel__title">TÀI KHOẢN</h3>
              <div className="notebook-panel__body">
                <strong>Nguyễn Minh Anh</strong>
                <span className="notebook-role-tag">Học sinh</span>
                <span className="notebook-school-text">THPT Nguyễn Du • Lớp 12A1</span>
                <small className="notebook-mock-date">Dữ liệu minh họa • 12/10/2026</small>
                <button
                  className="notebook-button notebook-button--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>

            {/* Card: SỔ TAY CÁ NHÂN */}
            <section className="notebook-panel notebook-summary-panel">
              <h3 className="notebook-panel__title">SỔ TAY CÁ NHÂN</h3>
              <div className="notebook-panel__body">
                <strong className="notebook-total-notes">{notes.length} ghi chú</strong>
                <p className="notebook-type-count">
                  {notes.filter((n) => n.type === 'custom').length} tự viết •{' '}
                  {notes.filter((n) => n.type === 'chat').length} chat đã lưu
                </p>
                <p className="notebook-topics-list">
                  Nava • Điện Biên Phủ • Chiến dịch Hồ Chí Minh
                </p>
                <button
                  className="notebook-button notebook-button--outline"
                  onClick={() => go('chat')}
                >
                  Về gia sư
                </button>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="notebook-panel notebook-quick-panel">
              <h3 className="notebook-panel__title">TRUY CẬP NHANH</h3>
              <div className="notebook-panel__body notebook-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button
                    key={label}
                    className="notebook-quick-btn"
                    onClick={() => go(tabKey)}
                  >
                    <span>{label}</span>
                    <span className="notebook-quick-arrow" aria-hidden="true">
                      →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* ── Footer ── */}
      <div className="notebook-footer-gap" />
      <footer className="notebook-footer">
        <div className="notebook-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="notebook-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="notebook-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="notebook-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="notebook-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="notebook-footer__disclaimer">Giao diện minh họa cho hoạt động học tập</p>
        </div>
      </footer>
    </div>
  );
}
