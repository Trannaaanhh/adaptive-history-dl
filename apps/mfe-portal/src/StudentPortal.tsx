import { useEffect, useRef, useState } from 'react';
import type { ApiClient, CATQuestion, KnowledgeGraphData, RoleAccount, TopicNode } from '../../../packages/shared-types';

type Props = { account: RoleAccount; tab: string; api: ApiClient; onNavigate: (tab: string) => void };
type CATStart = { session_id: string; question: CATQuestion | null; is_completed: boolean };
type CATAnswer = { is_correct: boolean; explanation: string | null; is_finished: boolean; next_question: CATQuestion | null };

const colorName: Record<string, string> = { GREEN: 'Đã thành thạo', YELLOW: 'Cần ôn tập', RED: 'Cần củng cố', GRAY: 'Chưa đánh giá' };

export default function StudentPortal({ account, tab, api, onNavigate }: Props) {
  const [graph, setGraph] = useState<KnowledgeGraphData | null>(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [question, setQuestion] = useState<CATQuestion | null>(null);
  const [choice, setChoice] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(0);
  const questionStartedAt = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;
    void api<KnowledgeGraphData>('/topics/graph', {}, true)
      .then(data => { if (!cancelled) { setGraph(data); setError(''); } })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Không tải được cây tri thức'); });
    return () => { cancelled = true; };
  }, [api]);

  const selected = graph?.nodes.find(node => node.id === selectedId) || graph?.nodes[0];
  const completed = graph?.nodes.filter(node => node.color_status === 'GREEN').length || 0;

  async function startExam(topic: TopicNode | null = null) {
    setBusy(true); setError(''); setFeedback(''); setChoice(''); setAnswered(0);
    try {
      const response = await api<CATStart>(`/cat/start?student_id=${encodeURIComponent(account.id)}`, {
        method: 'POST', body: JSON.stringify({ topic_id: topic?.id || null })
      }, true);
      setSessionId(response.session_id);
      setQuestion(response.question);
      questionStartedAt.current = Date.now();
      onNavigate('exam');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không bắt đầu được bài kiểm tra'); }
    finally { setBusy(false); }
  }

  async function submitAnswer() {
    if (!question || !choice || !sessionId) return;
    setBusy(true); setError('');
    try {
      const result = await api<CATAnswer>('/cat/submit', {
        method: 'POST', body: JSON.stringify({ session_id: sessionId, question_id: question.id, selected_option_id: choice, response_time_seconds: Math.max(1, Math.round((Date.now() - questionStartedAt.current) / 1000)) })
      }, true);
      setAnswered(count => count + 1);
      setFeedback(`${result.is_correct ? 'Chính xác.' : 'Chưa đúng.'} ${result.explanation || ''}`);
      setQuestion(result.next_question);
      questionStartedAt.current = Date.now();
      setChoice('');
      if (result.is_finished) {
        setSessionId('');
        void api<KnowledgeGraphData>('/topics/graph', {}, true).then(setGraph).catch(() => undefined);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không gửi được đáp án'); }
    finally { setBusy(false); }
  }

  return <div className="role-stack" data-testid="student-portal">
    <section className="role-hero role-hero-student">
      <div><span className="role-eyebrow">KHÔNG GIAN HỌC SINH</span><h1>Chào {account.full_name}</h1><p>Khám phá các chủ đề Lịch sử Việt Nam và theo dõi tiến độ học tập của em.</p></div>
      <div className="role-hero-symbol" aria-hidden="true">✦</div>
    </section>
    {error && <div className="role-alert" role="alert">{error}</div>}

    {tab === 'overview' && <>
      <div className="role-stats"><article className="role-stat"><span>Chủ đề hiện có</span><strong>{graph?.nodes.length ?? '—'}</strong><small>Trong cây tri thức</small></article><article className="role-stat"><span>Đã thành thạo</span><strong>{graph ? completed : '—'}</strong><small>Chủ đề màu xanh</small></article><article className="role-stat"><span>Quan hệ kiến thức</span><strong>{graph?.edges.length ?? '—'}</strong><small>Kết nối giữa các chủ đề</small></article></div>
      <section className="role-panel"><div className="role-panel-heading"><div><span className="role-kicker">BẮT ĐẦU TỪ ĐÂY</span><h2>Các chủ đề lịch sử</h2></div><button className="role-button role-button-quiet" onClick={() => onNavigate('map')}>Xem tất cả →</button></div>
        <div className="role-topic-grid">{graph?.nodes.slice(0, 4).map((node, index) => <button className="role-topic" key={node.id} onClick={() => { setSelectedId(node.id); onNavigate('map'); }}><span className="role-topic-number">{String(index + 1).padStart(2, '0')}</span><strong>{node.title}</strong><span className={`role-badge role-badge-${node.color_status.toLowerCase()}`}>{colorName[node.color_status] || node.color_status}</span></button>)}{!graph && <p>Đang tải các chủ đề…</p>}</div>
      </section>
      <section className="role-panel role-prompt"><div><span className="role-kicker">BÀI KIỂM TRA THÍCH ỨNG</span><h2>Kiểm tra mức độ hiểu bài</h2><p>Câu hỏi được chọn theo quá trình làm bài của em.</p></div><button className="role-button" disabled={busy} onClick={() => void startExam()}>Bắt đầu làm bài</button></section>
    </>}

    {tab === 'map' && <section className="role-panel"><div className="role-panel-heading"><div><span className="role-kicker">CÂY TRI THỨC</span><h2>Khám phá chủ đề</h2></div><span className="role-muted">{graph?.nodes.length ?? 0} chủ đề</span></div>
      <div className="role-split"><div className="role-list">{graph?.nodes.map(node => <button key={node.id} className={`role-list-item ${selected?.id === node.id ? 'is-selected' : ''}`} onClick={() => setSelectedId(node.id)}><span className={`role-dot role-dot-${node.color_status.toLowerCase()}`} /><span>{node.title}</span><small>{node.historical_date || ''}</small></button>)}{!graph && <p>Đang tải cây tri thức…</p>}</div>
        <div className="role-detail">{selected ? <><span className="role-kicker">{selected.code}</span><h2>{selected.title}</h2><span className={`role-badge role-badge-${selected.color_status.toLowerCase()}`}>{colorName[selected.color_status] || selected.color_status}</span><p>{selected.summary}</p><div className="role-detail-meta"><span>Thời gian</span><strong>{selected.historical_date || 'Chưa cập nhật'}</strong></div><div className="role-detail-meta"><span>Mức độ thành thạo</span><strong>{selected.color_status === 'GRAY' ? 'Chưa đánh giá' : `${Math.round((selected.mastery_score || 0) * 100)}%`}</strong></div><button className="role-button" disabled={busy} onClick={() => void startExam(selected)}>Làm bài về chủ đề này</button></> : <p>Chưa có chủ đề nào.</p>}</div></div>
    </section>}

    {tab === 'exam' && <section className="role-panel role-exam"><div className="role-panel-heading"><div><span className="role-kicker">KIỂM TRA THÍCH ỨNG</span><h2>{question ? `Câu ${answered + 1}` : 'Bài kiểm tra'}</h2></div>{sessionId && <span className="role-muted">Đã trả lời {answered} câu</span>}</div>
      {feedback && <div className="role-feedback" role="status">{feedback}</div>}
      {question ? <><h3>{question.content}</h3><div className="role-choices">{question.options.map(option => <label key={option.id} className={`role-choice ${choice === option.id ? 'is-selected' : ''}`}><input type="radio" name="answer" value={option.id} checked={choice === option.id} onChange={() => setChoice(option.id)} /><b>{option.option_key}</b><span>{option.content}</span></label>)}</div><button className="role-button" disabled={!choice || busy} onClick={() => void submitAnswer()}>{busy ? 'Đang gửi…' : 'Xác nhận đáp án'}</button></> : <div className="role-empty"><p>{answered ? 'Bài kiểm tra đã hoàn thành. Bạn có thể xem lại cây tri thức hoặc bắt đầu bài mới.' : 'Chọn một chủ đề hoặc bắt đầu bài kiểm tra chung.'}</p><button className="role-button" disabled={busy} onClick={() => void startExam()}>Bắt đầu bài mới</button></div>}
    </section>}
  </div>;
}
