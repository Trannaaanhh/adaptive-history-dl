import {HistoryMasthead,HistoryNavigation,HistoryFooter,historySurface} from '../../shell/src/components/HistoryChrome';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { api, tokenStorage, type AuthUser, type CATSessionState, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import {Scope} from '../../shell/src/components/WorkflowUI';
import {readLearningScope} from './learningScope';
import { navigateCat, questionStartedAt, rememberCat, restoreOrStartCat, stopLabels } from './catSession';
import './css/CatExamPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type CatProps = Pick<RemoteAppProps, 'onNavigate'>;

export default function CatExamPage({ onNavigate }: CatProps) {
  const [session, setSession] = useState<CATSessionState | null>(null);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [scope,setScope]=useState(readLearningScope);
  const busy = useRef(false);
  const request = useRef<{ question: string; option: string; id: string } | null>(null);
  const startedAt = useRef(Date.now());
  const topic = new URLSearchParams(window.location.search).get('topicId') || undefined;
  const user = tokenStorage.getUser<AuthUser>();
  const question = session?.question;
  const go = (tab: string) => navigateCat(tab, onNavigate, session?.session_id);

  async function load(fresh = false) {
    setLoading(true);
    setError('');
    try {
      const current = await restoreOrStartCat(topic, fresh,scope);
      setSession(current);
      setSelected('');
      setNotice('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không tải được phiên CAT.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    restoreOrStartCat(topic).then(current => {
      if (active) setSession(current);
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : 'Không tải được phiên CAT.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [topic]);

  useEffect(() => {
    if (!session || !question || session.is_completed) return;
    startedAt.current = questionStartedAt(session.session_id, question.id);
    const update = () => setSeconds(Math.min(86400, Math.max(0, Math.floor((Date.now() - startedAt.current) / 1000))));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session?.session_id, question?.id, session?.is_completed]);

  const accept = (current: CATSessionState) => {
    setSession(current);
    rememberCat(current, topic);
    setSelected('');
    request.current = null;
  };

  async function submitAnswer() {
    if (!session || !question || !selected || busy.current || loading || confirming) return;
    busy.current = true;
    setSubmitting(true);
    setError('');
    setNotice('');
    if (request.current?.question !== question.id || request.current?.option !== selected) {
      request.current = { question: question.id, option: selected, id: crypto.randomUUID() };
    }
    try {
      await api.submitCat(session.session_id, question.id, selected, seconds, request.current.id);
      // GET is authoritative when another tab has already advanced the same session.
      accept(await api.getCatSession(session.session_id));
      setNotice('Đã ghi nhận đáp án. Câu tiếp theo được chọn theo năng lực hiện tại.');
    } catch (failure) {
      // A response can be lost after commit. Reconcile before offering an exact retry.
      try {
        const current = await api.getCatSession(session.session_id);
        if (current.is_completed || current.question?.id !== question.id) {
          accept(current);
          setNotice('Đã khôi phục trạng thái bài làm từ máy chủ.');
          return;
        }
      } catch { /* Preserve the original submission error. */ }
      setError(failure instanceof Error ? failure.message : 'Không nộp được đáp án. Vui lòng thử lại.');
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function finishExam() {
    if (!session || busy.current || loading) return;
    busy.current = true;
    setSubmitting(true);
    setError('');
    try {
      const result = await api.finishCat(session.session_id);
      accept(result.session);
      navigateCat('cat-result', onNavigate, session.session_id);
    } catch (failure) {
      try {
        const current = await api.getCatSession(session.session_id);
        accept(current);
        if (current.is_completed) {
          navigateCat('cat-result', onNavigate, current.session_id);
          return;
        }
      } catch { /* Keep the original finish error for retry. */ }
      setError(failure instanceof Error ? failure.message : 'Không kết thúc được bài. Vui lòng thử lại.');
    } finally {
      busy.current = false;
      setSubmitting(false);
      setConfirming(false);
    }
  }

  return (
    <div className="history-home cat-page" style={{...historySurface,
      '--cat-paper': `url(${paper})`,
      '--cat-footer': `url(${footerPattern})`
    } as CSSProperties}>
      <HistoryMasthead/>
      <HistoryNavigation role="STUDENT" activeTab="cat" onNavigate={go}/>
      <main className="cat-content">

        <p className="cat-breadcrumb">Học sinh / Ôn tập / Kiểm tra để gợi ý ôn tập</p>
        <div className="cat-heading">
          <h2>Kiểm tra để gợi ý ôn tập</h2><p>Làm một bài kiểm tra ngắn để biết nội dung em nên củng cố. Đây không phải bài giáo viên giao và không thay thế điểm của bài được giao.</p>
          <ol className="cat-how-it-works"><li><strong>Chọn phạm vi</strong><span>Chọn khối lớp và bộ sách em đang học.</span></li><li><strong>Trả lời từng câu</strong><span>Hệ thống dùng câu trả lời trước để chọn câu tiếp theo.</span></li><li><strong>Xem hướng ôn tập</strong><span>Khi kết thúc, xem kết quả ước lượng và gợi ý học tiếp.</span></li></ol>
        </div>
        <section className="cat-scope workflow-content" aria-label="Phạm vi CAT"><h3>Chọn nội dung kiểm tra</h3><Scope grade={scope.grade||12} book={scope.textbook||''} onGrade={grade=>setScope({...scope,grade})} onBook={textbook=>setScope({...scope,textbook:textbook as NonNullable<typeof scope.textbook>})}/><button disabled={loading||submitting||confirming||!scope.textbook?.trim()} onClick={()=>void load(true)}>Bắt đầu kiểm tra</button>{session&&<p>Bài đang mở: khối {session.config.grade||'chưa ghi nhận'} · {session.config.textbook||'chưa ghi nhận bộ sách'}</p>}</section>
        {error && <div className="cat-feedback is-wrong" role="alert">
          <p>{error}</p>
          {!session && <button className="cat-button" disabled={loading} onClick={() => void load()}>Thử lại</button>}
          {!session&&<p>Hãy kiểm tra lại khối và bộ sách ở phía trên. Nếu phạm vi đúng nhưng chưa đủ câu hỏi, em có thể tự học trước và nhờ giáo viên bổ sung câu hỏi đã duyệt.</p>}
          {!session&&<button className="cat-button" onClick={()=>go('library')}>Chọn tài liệu tự học</button>}
          {session && <button className="cat-button" disabled={submitting} onClick={() => void load()}>Tải lại trạng thái</button>}
        </div>}
        <div className="cat-layout">
          <div className="cat-main-column">
            <section className="cat-panel cat-question-panel" aria-busy={loading || submitting}>
              <h3 className="cat-panel__title">Câu hỏi thích ứng</h3>
              <div className="cat-panel__body">
                {loading ? <p role="status">Đang tải phiên kiểm tra…</p>
                  : session?.is_completed ? <div className="cat-complete">
                    <span aria-hidden="true">✓</span>
                    <h4>Đã kết thúc bài kiểm tra</h4>
                    <p>{session.stop_reason ? stopLabels[session.stop_reason] : 'Phiên kiểm tra đã kết thúc.'}</p>
                    <p>{session.precision_reached ? 'Kết quả đã đạt độ chính xác yêu cầu.' : 'Kết quả chưa đạt độ chính xác mục tiêu; hãy đọc độ bất định trên trang kết quả.'}</p>
                    <div className="cat-actions">
                      <button className="cat-button cat-button--primary" onClick={() => go('cat-result')}>Xem kết quả</button>
                      <button className="cat-button" onClick={() => void load(true)}>Làm bài mới</button>
                    </div>
                  </div>
                  : question ? <>
                    <div className="cat-question-meta">
                      <span>Câu {session!.step_number} · Phiên {session!.session_id.slice(0, 8)}</span>
                      <span>Đã trả lời {session!.total_questions_answered}/{session!.config.max_questions} câu tối đa</span>
                      <span className="cat-timer">Thời gian câu này: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
                    </div>
                    <h4 className="cat-question-prompt" id="cat-question">{question.content}</h4>
                    <div className="cat-options" role="radiogroup" aria-labelledby="cat-question">
                      {question.options.map(option => <button
                        type="button" role="radio" aria-checked={selected === option.id} key={option.id}
                        className={`cat-option ${selected === option.id ? 'is-selected' : ''}`}
                        disabled={submitting} onClick={() => setSelected(option.id)}>
                        <span className="cat-option__key"><i aria-hidden="true">{selected === option.id ? '●' : '○'}</i> {option.option_key}</span>
                        <span>{option.content}</span>
                      </button>)}
                    </div>
                    <div className="cat-actions">
                      <button className="cat-button cat-button--primary" disabled={!selected || submitting || confirming} onClick={() => void submitAnswer()}>
                        {submitting ? 'Đang ghi nhận…' : 'Nộp đáp án'}
                      </button>
                      <button className="cat-button" disabled={submitting || confirming} onClick={() => {
                        if (busy.current) return;
                        if (session!.total_questions_answered < session!.config.min_questions) {
                          setError(`Cần trả lời tối thiểu ${session!.config.min_questions} câu trước khi kết thúc bài. Bạn đã trả lời ${session!.total_questions_answered} câu.`);
                        } else setConfirming(true);
                      }}>Nộp bài / Kết thúc bài</button>
                    </div>
                    <p className="cat-selection-note">Đáp án và giải thích được hiển thị sau khi kết thúc bài kiểm tra.</p>
                  </> : <p>Chưa có câu hỏi để bắt đầu. Kiểm tra phạm vi ở phía trên hoặc chọn tài liệu tự học trong lúc chờ câu hỏi được bổ sung.</p>}
                {notice && <p className="cat-feedback" role="status">{notice}</p>}
              </div>
            </section>
            {session && <section className="cat-panel cat-progress-panel">
              <h3 className="cat-panel__title">Tiến trình làm bài</h3>
              <div className="cat-panel__body">
                <progress aria-label="Số câu đã trả lời" max={session.config.max_questions} value={session.total_questions_answered} />
                <p>Đã trả lời {session.total_questions_answered} câu · Tối thiểu {session.config.min_questions}, tối đa {session.config.max_questions} câu.</p>
                <div className="cat-progress-tip">
                  Bài kiểm tra có thể kết thúc sớm khi đủ số câu tối thiểu và đạt độ chính xác yêu cầu.
                  Bạn có thể tải lại trang để tiếp tục phiên đang làm.
                </div>
              </div>
            </section>}
          </div>
          <aside className="cat-sidebar">
            <section className="cat-panel cat-account">
              <h3 className="cat-panel__title">Tài khoản học sinh</h3>
              <div className="cat-panel__body">
                <strong>{user?.full_name || 'Chưa đăng nhập'}</strong>
                {user?.email && <span>{user.email}</span>}
                <button className="cat-button" onClick={() => go('profile')}>Hồ sơ &amp; bảo mật</button>
              </div>
            </section>
            <section className="cat-panel cat-rules">
              <h3 className="cat-panel__title">Hướng dẫn</h3>
              <div className="cat-panel__body"><ul>
                <li>Mỗi câu chỉ được trả lời một lần.</li>
                <li>Đọc kỹ câu hỏi trước khi nộp đáp án.</li>
                <li>Nếu mất kết nối, thử lại hoặc tải lại trạng thái để tiếp tục.</li>
              </ul></div>
            </section>
          </aside>
        </div>
      </main>
      {confirming && <div className="cat-confirm-overlay">
        <section className="cat-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cat-finish-title" aria-describedby="cat-finish-description"
          onKeyDown={event => {
            if (event.key === 'Escape' && !submitting) setConfirming(false);
            if (event.key === 'Tab') {
              const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
              const next = event.shiftKey ? buttons[buttons.length - 1] : buttons[0];
              if (event.target === (event.shiftKey ? buttons[0] : buttons[buttons.length - 1])) { event.preventDefault(); next?.focus(); }
            }
          }}>
          <h3 id="cat-finish-title">Kết thúc bài kiểm tra?</h3>
          <p id="cat-finish-description">Đã ghi nhận {session?.total_questions_answered} câu trả lời. Câu hiện tại chưa nộp sẽ không được tính. Sau khi kết thúc, bạn không thể trả lời thêm.</p>
          <div className="cat-actions">
            <button autoFocus className="cat-button" disabled={submitting} onClick={() => setConfirming(false)}>Tiếp tục làm bài</button>
            <button className="cat-button cat-button--primary" disabled={submitting} onClick={() => void finishExam()}>{submitting ? 'Đang kết thúc…' : 'Xác nhận kết thúc'}</button>
          </div>
        </section>
      </div>}
      <HistoryFooter/>
    </div>
  );
}
