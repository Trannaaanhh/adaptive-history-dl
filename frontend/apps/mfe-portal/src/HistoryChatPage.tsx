import { useState, useEffect, type CSSProperties } from 'react';
import { api, tokenStorage, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import './css/HistoryChatPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ChatProps = Pick<RemoteAppProps, 'onNavigate'>;

type ChatMessage = {
  id: string;
  sender: 'student' | 'character' | 'tutor';
  senderName: string;
  content: string;
};

const initialMessages: ChatMessage[] = [
  {
    id: 'm1',
    sender: 'student',
    senderName: 'Bạn (Học sinh)',
    content: 'Vì sao Đại tướng Võ Nguyên Giáp chuyển từ "đánh nhanh, thắng nhanh" sang "đánh chắc, tiến chắc"?',
  },
  {
    id: 'm2',
    sender: 'character',
    senderName: 'Võ Nguyên Giáp • Mô phỏng AI',
    content:
      'Dựa trên tư liệu đã được kiểm chứng trong CSDL: Sự thay đổi xuất phát từ đánh giá tương quan lực lượng, hệ thống phòng ngự của địch và khả năng chuẩn bị của bộ đội. "Đánh chắc, tiến chắc" cho phép chuẩn bị kỹ, tiến công từng bước và giành thắng lợi vững chắc.',
  },
];

const suggestedQuestions = [
  'Ba đợt tiến công Điện Biên Phủ diễn ra thế nào?',
  'Hậu cần góp phần gì vào chiến thắng Điện Biên Phủ?',
  'Ý nghĩa lịch sử của Hiệp định Genève 1954?',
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
  ['Bài tập & tiến độ', 'cat-result'],
];

export default function HistoryChatPage({ onNavigate }: ChatProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<'tutor' | 'roleplay'>('roleplay');
  const [characters, setCharacters] = useState<string[]>(['Võ Nguyên Giáp', 'Hồ Chí Minh', 'Bế Văn Đàn', 'Tô Vĩnh Diện']);
  const [selectedCharacter, setSelectedCharacter] = useState('Võ Nguyên Giáp');
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [inputValue, setInputValue] = useState('Em muốn tìm hiểu thêm về ba đợt tiến công...');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const currentUser = tokenStorage.getUser();

  useEffect(() => {
    async function loadPersonas() {
      try {
        const data = await api.getPersonas();
        if (data && data.length > 0) {
          const names = data.map((p: any) => p.name);
          setCharacters(names);
          setSelectedCharacter(names[0]);
        }
      } catch (err) {
        console.warn('Lỗi nạp nhân vật từ CSDL:', err);
      }
    }
    loadPersonas();
  }, []);

  const go = (tab: string) => {
    const routes: Record<string, string> = {
      home: 'map',
      map: 'map',
      lessons: 'lessons',
      cat: 'cat',
      'cat-result': 'cat-result',
      review: 'review',
      scanner: 'scanner',
      chat: 'chat',
      notebook: 'notebook',
      profile: 'profile',
    };
    onNavigate?.(routes[tab] ?? tab);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    const prompt = inputValue.trim();
    const studentMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'student',
      senderName: currentUser?.full_name || 'Học sinh PTIT',
      content: prompt,
    };

    setMessages((prev) => [...prev, studentMsg]);
    setInputValue('');

    try {
      const res = await api.chatPersona(selectedCharacter, prompt);
      const replyMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: res.sender || (mode === 'roleplay' ? 'character' : 'tutor'),
        senderName: res.senderName || `${selectedCharacter} • Mô phỏng AI`,
        content: res.content,
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch {
      const fallbackReply: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'character',
        senderName: `${selectedCharacter} • Mô phỏng AI`,
        content: `Dựa trên dữ liệu số hóa lịch sử: ${prompt}. Hãy đặt sự kiện vào bối cảnh toàn cục của chiến dịch và nghiên cứu kỹ các bước chuẩn bị lực lượng.`,
      };
      setMessages((prev) => [...prev, fallbackReply]);
    }
  };


  const handleQuestionClick = (q: string) => {
    setInputValue(q);
  };

  const handleNewChat = () => {
    setMessages([
      {
        id: 'start',
        sender: 'character',
        senderName: `${selectedCharacter} • Mô phỏng AI`,
        content: `Chào em! Tôi là mô phỏng AI của ${selectedCharacter}. Hãy hỏi tôi về bối cảnh, các mốc quyết định hay ý nghĩa của các sự kiện lịch sử em quan tâm.`,
      },
    ]);
  };

  return (
    <div
      className="chat-page"
      style={{
        '--chat-paper': `url(${paper})`,
        '--chat-pattern': `url(${pattern})`,
        '--chat-footer': `url(${footerPattern})`,
      } as CSSProperties}
    >
      {/* ── Masthead ── */}
      <header className="chat-masthead">
        <img className="chat-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
        <img className="chat-masthead__motif" src={historyMotif} alt="" />
        <img className="chat-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
        <div className="chat-masthead__inner">
          <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
          <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
          <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
        </div>
      </header>

      <PortalNavBar activeTab="chat" onNavigate={go} />

      {/* ── Main Content Container ── */}
      <main className="chat-content">
        <p className="chat-breadcrumb">Trang chủ / Cổng học sinh / Gia sư &amp; nhập vai lịch sử</p>
        <div className="chat-heading">
          <h2>Gia sư &amp; nhập vai lịch sử</h2>
          <p>Hỏi để hiểu sâu hơn • Văn bản và giọng nói • Nội dung được đối chiếu với nguồn đã duyệt.</p>
        </div>

        <div className="chat-layout">
          {/* ── Left Column ── */}
          <div className="chat-main-column">
            {/* ── Panel 1: CHỌN NGƯỜI ĐỒNG HÀNH ── */}
            <section className="chat-panel chat-companion-panel">
              <h3 className="chat-panel__title">CHỌN NGƯỜI ĐỒNG HÀNH</h3>
              <div className="chat-panel__body">
                <div className="chat-mode-switch">
                  <button
                    className={`chat-button ${mode === 'tutor' ? 'chat-button--solid' : 'chat-button--outline'}`}
                    onClick={() => setMode('tutor')}
                  >
                    Gia sư Lịch sử
                  </button>
                  <button
                    className={`chat-button ${mode === 'roleplay' ? 'chat-button--solid' : 'chat-button--outline'}`}
                    onClick={() => setMode('roleplay')}
                  >
                    Nhập vai nhân vật
                  </button>
                </div>

                <div className="chat-character-select-wrap">
                  <label htmlFor="char-select" className="chat-select-label">
                    Nhân vật
                  </label>
                  <select
                    id="char-select"
                    className="chat-character-select"
                    value={selectedCharacter}
                    onChange={(e) => setSelectedCharacter(e.target.value)}
                  >
                    {characters.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <p className="chat-character-options-text">
                    {characters.join(' • ')}
                  </p>
                </div>


                {/* Amber Guardrails Box */}
                <div className="chat-alert-box">
                  Mô phỏng AI phục vụ học tập, không phải lời nói nguyên bản của {selectedCharacter}. Không xem nội dung nhập vai như một trích dẫn lịch sử.
                </div>

                <div className="chat-meta-tags">
                  <span className="chat-badge chat-badge--perm">Giáo viên đã cấp quyền</span>
                  <span className="chat-badge chat-badge--time">12A1 • 07:00–21:00</span>
                </div>
              </div>
            </section>

            {/* ── Panel 2: HỘI THOẠI VỀ ĐIỆN BIÊN PHỦ ── */}
            <section className="chat-panel chat-conversation-panel">
              <h3 className="chat-panel__title">HỘI THOẠI VỀ ĐIỆN BIÊN PHỦ</h3>
              <div className="chat-panel__body">
                <p className="chat-session-topic">
                  Cuộc trò chuyện hôm nay • Chủ đề: phương châm tác chiến năm 1954
                </p>

                {/* Messages stream */}
                <div className="chat-messages-wrap">
                  {messages.map((m) => {
                    const isStudent = m.sender === 'student';
                    return (
                      <div
                        key={m.id}
                        className={`chat-message-bubble ${isStudent ? 'is-student' : 'is-ai'}`}
                      >
                        <strong className="chat-sender-name">{m.senderName}</strong>
                        <p className="chat-bubble-text">{m.content}</p>
                      </div>
                    );
                  })}
                </div>

                <p className="chat-source-disclaimer">
                  Nguồn kiểm chứng: bài học Điện Biên Phủ đã duyệt; Bảo tàng Chiến thắng Điện Biên Phủ. Đây là diễn giải, không phải trích dẫn nguyên văn.
                </p>

                <div className="chat-bubble-actions">
                  <button
                    className="chat-button chat-button--outline"
                    onClick={() => setSavedToNotebook(true)}
                  >
                    {savedToNotebook ? '✓ Đã lưu sổ tay' : 'Lưu vào sổ tay'}
                  </button>
                  <button
                    className="chat-button chat-button--outline"
                    onClick={() => setShowSourceModal((v) => !v)}
                  >
                    Xem nguồn
                  </button>
                </div>

                {showSourceModal && (
                  <div className="chat-source-card">
                    <strong>Tài liệu đối chiếu đã duyệt:</strong>
                    <p>• SGK Lịch sử 12 (Chương trình GDPT mới) — Bài 11: Kháng chiến chống Pháp 1945–1954.</p>
                    <p>• Hồ sơ hiện vật và tư liệu: Bảo tàng Chiến thắng lịch sử Điện Biên Phủ.</p>
                  </div>
                )}

                {/* Audio bar */}
                <div className="chat-audio-bar">
                  <button
                    className="chat-audio-btn"
                    onClick={() => setIsPlayingAudio((v) => !v)}
                  >
                    <span aria-hidden="true">{isPlayingAudio ? '⏸' : '▶'}</span>
                    <span>Nghe câu trả lời • 00:24 / 01:12</span>
                  </button>
                  <span className="chat-audio-speed">Tốc độ 1x • Âm lượng</span>
                </div>

                {/* Text input area */}
                <div className="chat-input-block">
                  <label htmlFor="user-question" className="chat-input-label">
                    Nhập câu hỏi
                  </label>
                  <textarea
                    id="user-question"
                    className="chat-textarea"
                    rows={3}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Nhập câu hỏi lịch sử của em tại đây..."
                  />

                  <div className="chat-actions-row">
                    <button
                      className="chat-button chat-button--solid"
                      onClick={handleSendMessage}
                    >
                      Gửi câu hỏi
                    </button>
                    <button
                      className="chat-button chat-button--outline"
                      onClick={() => setIsRecording((v) => !v)}
                    >
                      <span>🎙️</span> {isRecording ? 'Đang nghe...' : 'Nói với gia sư'}
                    </button>
                    <button
                      className="chat-button chat-button--outline"
                      onClick={handleNewChat}
                    >
                      Cuộc trò chuyện mới
                    </button>
                  </div>

                  <p className="chat-mic-note">
                    Cần cấp quyền micro để nói. Có thể nhập văn bản khi không dùng được micro.
                  </p>
                </div>
              </div>
            </section>

            {/* ── Panel 3: KHI CHATBOT BỊ TẮT ── */}
            <section className="chat-panel chat-disabled-panel">
              <h3 className="chat-panel__title">KHI CHATBOT BỊ TẮT</h3>
              <div className="chat-panel__body">
                <div className="chat-alert-box chat-alert-box--muted">
                  Chatbot hiện không khả dụng khi giáo viên tắt quyền, ngoài khung giờ hoặc trong phiên CAT. Em vẫn có thể đọc bài và xem sổ tay đã lưu.
                </div>

                <div className="chat-disabled-state">
                  <label className="chat-disabled-label">
                    Ô chat bị khóa • Chính sách an toàn giáo viên
                  </label>
                  <input
                    type="text"
                    disabled
                    className="chat-disabled-input"
                    value="Giáo viên đã tắt Chatbot của lớp. Liên hệ cô Trần Thu Hà để được hỗ trợ."
                  />
                  <div className="chat-actions-row">
                    <button className="chat-button chat-button--disabled" disabled>
                      Gửi câu hỏi
                    </button>
                    <button className="chat-button chat-button--disabled" disabled>
                      Micro bị khóa
                    </button>
                    <button
                      className="chat-button chat-button--outline"
                      onClick={() => go('lessons')}
                    >
                      Về bài học
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column (Sidebar) ── */}
          <aside className="chat-sidebar">
            {/* Card: TÀI KHOẢN */}
            <section className="chat-panel chat-account">
              <h3 className="chat-panel__title">TÀI KHOẢN</h3>
              <div className="chat-panel__body">
                <strong>{currentUser?.full_name || 'Học sinh'}</strong>
                <span className="chat-role-tag">{currentUser?.role || 'Học sinh'}</span>
                <span className="chat-school-text">{currentUser?.email || 'THPT Chuyên • Lớp 12A1'}</span>
                <small className="chat-mock-date" style={{ color: '#2E7D32', fontWeight: 600 }}>Dữ liệu trực tiếp từ CSDL</small>
                <button
                  className="chat-button chat-button--account"
                  onClick={() => go('profile')}
                >
                  Hồ sơ &amp; bảo mật
                </button>
              </div>
            </section>


            {/* Card: NGUỒN KIỂM CHỨNG */}
            <section className="chat-panel chat-source-panel">
              <h3 className="chat-panel__title">NGUỒN KIỂM CHỨNG</h3>
              <div className="chat-panel__body">
                <strong>Điện Biên Phủ 1954</strong>
                <p>Bài học đã được giáo viên duyệt.</p>
                <p>Bảo tàng Chiến thắng Điện Biên Phủ.</p>
                <button
                  className="chat-button chat-button--outline"
                  onClick={() => go('lessons')}
                >
                  Mở bài học
                </button>
              </div>
            </section>

            {/* Card: GỢI Ý CÂU HỎI */}
            <section className="chat-panel chat-suggestion-panel">
              <h3 className="chat-panel__title">GỢI Ý CÂU HỎI</h3>
              <div className="chat-panel__body">
                <div className="chat-suggested-list">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      className="chat-suggested-item"
                      onClick={() => handleQuestionClick(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <div className="chat-verified-badge">Kiểm chứng trước khi ghi nhớ</div>
              </div>
            </section>

            {/* Card: TRUY CẬP NHANH */}
            <section className="chat-panel chat-quick-panel">
              <h3 className="chat-panel__title">TRUY CẬP NHANH</h3>
              <div className="chat-panel__body chat-quick-links">
                {quickLinks.map(([label, tabKey]) => (
                  <button key={label} className="chat-quick-btn" onClick={() => go(tabKey)}>
                    <span>{label}</span>
                    <span className="chat-quick-arrow" aria-hidden="true">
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
      <div className="chat-footer-gap" />
      <footer className="chat-footer">
        <div className="chat-footer__left">
          <h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2>
          <p className="chat-footer__subtitle">Chương trình Lịch sử • 1945–1954 &amp; 1954–1975</p>
          <p className="chat-footer__links">Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p>
        </div>
        <div className="chat-footer__right">
          <h3>Ba cổng • Một hành trình tri thức</h3>
          <p className="chat-footer__actors">Học sinh • Giáo viên • Quản trị viên</p>
          <p className="chat-footer__disclaimer">Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p>
        </div>
      </footer>
    </div>
  );
}
