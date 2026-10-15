import { useState, type CSSProperties, type FormEvent } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import './css/LessonDetailPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import pattern from '../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';
import dienBienPhu from '../../shell/src/assets/figma-home/dien-bien-phu.png';

type LessonProps = Pick<RemoteAppProps, 'onNavigate'>;

const sections = [
  ['summary', '01 · Bối cảnh'],
  ['context', '02 · Diễn biến'],
  ['campaign', '03 · Kết quả & ý nghĩa'],
  ['sources', '04 · Tư liệu & ghi chú'],
];

export default function LessonDetailPage({ onNavigate }: LessonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaMode, setMediaMode] = useState<'audio' | 'video' | null>(null);
  const [note, setNote] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [quizMessage, setQuizMessage] = useState('');

  const go = (tab: string) => {
    const routes: Record<string, string> = { home: 'map', notebook: 'map', map: 'map', lessons: 'lessons', cat: 'cat', chat: 'chat', profile: 'profile' };
    onNavigate?.(routes[tab] ?? tab);
  };

  const saveNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!note.trim()) {
      setNoteMessage('Hãy viết một ghi chú trước khi lưu.');
      return;
    }
    localStorage.setItem('adaptive-history-dien-bien-note', note.trim());
    setNoteMessage('Ghi chú đã được lưu trên thiết bị này.');
  };

  const checkLesson = () => {
    setQuizMessage('Bài học đã sẵn sàng. Chuyển sang phần kiểm tra thích ứng để luyện tập.');
    window.setTimeout(() => go('cat'), 500);
  };

  return <div className="lesson-page" style={{ '--lesson-paper': `url(${paper})`, '--lesson-pattern': `url(${pattern})`, '--lesson-footer': `url(${footerPattern})` } as CSSProperties}>
    <header className="lesson-masthead">
      <img className="lesson-masthead__statue" src={monument} alt="Tượng đài lịch sử" />
      <img className="lesson-masthead__motif" src={historyMotif} alt="" />
      <img className="lesson-masthead__drum" src={drum} alt="Họa tiết trống đồng" />
      <div className="lesson-masthead__inner"><p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p><h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1><span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span></div>
    </header>
    <nav className={`lesson-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng học sinh">
      <button className="lesson-nav__toggle" onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen}><span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Điều hướng</button>
      <div className="lesson-nav__items">{[['Trang chủ', 'home'], ['Bản đồ', 'map'], ['Bài học', 'lessons'], ['Bài tập', 'cat'], ['Gia sư', 'chat'], ['Sổ tay', 'notebook']].map(([label, tab]) => <button className={tab === 'lessons' ? 'is-current' : ''} key={tab} onClick={() => go(tab)}>{label}</button>)}</div>
    </nav>

    <main className="lesson-content">
      <p className="lesson-breadcrumb">Trang chủ / Cổng học sinh / Chiến thắng Điện Biên Phủ 1954</p>
      <div className="lesson-heading"><h2>Chiến thắng Điện Biên Phủ 1954</h2><p>13/03/1954–07/05/1954 · Điện Biên · Bản tổng kết: 1945–1954</p></div>
      <div className="lesson-layout">
        <div className="lesson-main-column">
          <section id="summary" className="lesson-panel">
            <h3 className="lesson-panel__title">Tóm tắt bài học</h3>
            <div className="lesson-panel__body lesson-summary">
              <figure className="lesson-hero-image"><img src={dienBienPhu} alt="Chiến sĩ Việt Nam cắm cờ trên chiến trường Điện Biên Phủ" /><figcaption>Chiến sĩ Điện Biên trên chiến trường sau chiến thắng Điện Biên Phủ.</figcaption></figure>
              <p className="lesson-lead">Sau 56 ngày đêm chiến đấu, quân đội Việt Nam đánh bại tập đoàn cứ điểm Điện Biên Phủ. Chiến thắng góp phần quyết định kết thúc cuộc kháng chiến chống thực dân Pháp, tạo cơ sở cho việc ký Hiệp định Genève.</p>
              <div className="lesson-meta"><strong>Mastery 72%</strong><span>Đã học 8 phút</span><button className="lesson-button lesson-button--primary" onClick={checkLesson}>Làm kiểm tra CAT</button></div>
              {quizMessage && <p className="lesson-status" role="status">{quizMessage}</p>}
            </div>
          </section>

          <section id="context" className="lesson-panel">
            <h3 className="lesson-panel__title">Bối cảnh &amp; nguyên nhân</h3>
            <div className="lesson-panel__body lesson-prose">
              <p>Trong kế hoạch Nava, Pháp xây dựng Điện Biên Phủ thành tập đoàn cứ điểm mạnh ở Tây Bắc, nhằm thu hút và tiêu diệt lực lượng chủ lực của Việt Nam.</p>
              <p>Ta quyết định mở chiến dịch để tiêu diệt tập đoàn cứ điểm, giải phóng vùng Tây Bắc và tạo chuyển biến lớn cho cuộc kháng chiến. Phương châm tác chiến chuyển từ “đánh nhanh, thắng nhanh” sang “đánh chắc, tiến chắc”, bảo đảm an toàn cho lực lượng.</p>
            </div>
          </section>

          <section id="campaign" className="lesson-panel">
            <h3 className="lesson-panel__title">Diễn biến chính</h3>
            <div className="lesson-panel__body">
              <div className="lesson-phases">
                <article><small>Đợt 1 · 13–17/03</small><h4>Tiến công phía Bắc</h4><p>Đánh các cứ điểm Him Lam, Độc Lập và Bản Kéo, phá vỡ hệ thống phòng ngự phía Bắc.</p></article>
                <article><small>Đợt 2 · 30/03–26/04</small><h4>Siết chặt vòng vây</h4><p>Tiến công các cứ điểm phía Đông, phát triển chiến hào, không cho địch rút lui hoặc tiếp viện.</p></article>
                <article><small>Đợt 3 · 01–07/05</small><h4>Tổng công kích</h4><p>Tổng công kích các cứ điểm còn lại. Ngày 07/05, chỉ huy Pháp ở Điện Biên Phủ đầu hàng, chiến dịch toàn thắng.</p></article>
              </div>
            </div>
          </section>

          <section className="lesson-panel">
            <h3 className="lesson-panel__title">Kết quả &amp; ý nghĩa</h3>
            <div className="lesson-panel__body lesson-prose lesson-outcomes">
              <ul><li>Tiêu diệt và bắt sống lượng lớn quân địch, phá tan kế hoạch Nava.</li><li>Làm thay đổi cục diện chiến tranh, tạo điều kiện thuận lợi cho đàm phán Genève.</li><li>Cổ vũ phong trào giải phóng dân tộc và khẳng định ý chí độc lập của nhân dân Việt Nam.</li></ul>
              <h4>Câu hỏi suy ngẫm</h4><p>Vì sao việc thay đổi phương châm tác chiến có ý nghĩa quan trọng đối với thắng lợi của chiến dịch?</p>
            </div>
          </section>

          <section id="sources" className="lesson-panel">
            <h3 className="lesson-panel__title">Tư liệu đa phương tiện</h3>
            <div className="lesson-panel__body">
              <div className="lesson-media-grid">
                <article><strong>Ảnh · Hồi ký Điện Biên</strong><span>Ảnh tư liệu chiến trường · 01 ảnh</span><button className="lesson-button" onClick={() => setMediaMode('audio')}>Mở bài đọc</button></article>
                <article><strong>Audio · 56 ngày đêm</strong><span>{mediaMode === 'audio' ? 'Chưa có tệp audio trong bộ tài nguyên hiện tại.' : '00:00 / 04:32'}</span><button className="lesson-button" onClick={() => setMediaMode('audio')}>{mediaMode === 'audio' ? 'Đã chọn audio' : 'Nghe thuyết minh'}</button></article>
                <article><strong>Video · Diễn biến chiến dịch</strong><span>{mediaMode === 'video' ? 'Chưa có tệp video trong bộ tài nguyên hiện tại.' : 'Tư liệu lịch sử · 06:15'}</span><button className="lesson-button" onClick={() => setMediaMode('video')}>{mediaMode === 'video' ? 'Đã chọn video' : 'Xem video'}</button></article>
              </div>
              <p className="lesson-source-note">Ảnh minh họa được lưu trong tài nguyên dự án. Audio và video sẽ được bật khi có tệp nguồn phù hợp.</p>
            </div>
          </section>

          <section className="lesson-panel">
            <h3 className="lesson-panel__title">Ghi chú của em</h3>
            <form className="lesson-panel__body lesson-note-form" onSubmit={saveNote}>
              <label htmlFor="lesson-note">Ghi chú bài học</label>
              <textarea id="lesson-note" value={note} onChange={event => setNote(event.target.value)} placeholder="Ghi lại bài học, mốc thời gian và kết quả chiến dịch Điện Biên Phủ..." rows={4} />
              <div className="lesson-note-actions"><button type="submit" className="lesson-button lesson-button--primary">Lưu vào sổ tay</button><button type="button" className="lesson-button" onClick={checkLesson}>Làm kiểm tra</button></div>
              {noteMessage && <p className="lesson-status" role="status">{noteMessage}</p>}
            </form>
          </section>
        </div>

        <aside className="lesson-sidebar">
          <section className="lesson-panel lesson-account"><h3 className="lesson-panel__title">Tài khoản</h3><div className="lesson-panel__body"><strong>Nguyễn Minh Anh</strong><b>Học sinh</b><span>THPT Nguyễn Du · Lớp 12A1</span><small>Dữ liệu minh họa · 12/10/2026</small><button className="lesson-button" onClick={() => go('profile')}>Hồ sơ &amp; bảo mật</button></div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Trong bài này</h3><div className="lesson-panel__body lesson-toc">{sections.map(([id, label]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{label}</button>)}</div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Bài liên quan</h3><div className="lesson-panel__body lesson-related"><article><strong>Kế hoạch Nava 1953</strong><small>52% · Cần ôn</small><button onClick={() => setNote('Kế hoạch Nava: Pháp tập trung xây dựng tập đoàn cứ điểm Điện Biên Phủ.')}>Ôn 3 phút</button></article><article><strong>Tây Bắc 1952</strong><small>68% · Củng cố</small></article><article><strong>Hiệp định Genève 1954</strong><small>Khóa · Chưa đủ tiên quyết</small></article></div></section>
          <section className="lesson-panel"><h3 className="lesson-panel__title">Truy cập nhanh</h3><div className="lesson-panel__body lesson-quick-links">{[['Bản đồ tri thức', 'map'], ['Bài học & CAT', 'lessons'], ['Ôn tập 3 phút', 'cat'], ['Quét ảnh tư liệu', 'scanner'], ['Gia sư & nhập vai', 'chat'], ['Sổ tay học tập', 'notebook'], ['Bài tập & tiến độ', 'cat']].map(([label, tab]) => <button key={label} onClick={() => go(tab)}>{label}<span aria-hidden="true">›</span></button>)}</div></section>
        </aside>
      </div>
    </main>
    <div className="lesson-footer-gap" />
    <footer className="lesson-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử · 1945–1954 &amp; 1954–1975</p><p>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</p></div><div><h3>Ba cổng · Một hành trình tri thức</h3><p>Học sinh · Giáo viên · Quản trị viên</p><p>Học tập thích ứng và kết nối tri thức lịch sử</p></div></footer>
  </div>;
}
