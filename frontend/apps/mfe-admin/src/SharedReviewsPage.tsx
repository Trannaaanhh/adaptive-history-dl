import {useState, type FormEvent} from 'react';
import {apiFetch, historyLevelLabel, type RemoteAppProps} from '@adaptive-history/shared-types';
import {Feedback, Load, useAction, useData, WorkflowFrame} from '../../shell/src/components/WorkflowUI';
import {statusLabel} from '../../shell/src/components/SchoolContext';

type Review = {
  id: string;
  status: string;
  classroom_name: string;
  owner_name: string;
  created_at: string;
  review_note: string | null;
  snapshot: {
    sources: {title: string; source_url?: string; usage_rights?: string}[];
    questions: {content: string; options: string[]; correct_index: number; cognitive_level: string; explanation: string; source_quote: string}[];
  };
};

const endpoint = '/api/v1/admin/shared-reviews';

export default function SharedReviewsPage({onNavigate}: Pick<RemoteAppProps, 'onNavigate'>) {
  const queue = useData<Review[]>(endpoint);
  const action = useAction();
  const requestedId = new URLSearchParams(location.search).get('requestId');
  const [view, setView] = useState<'pending' | 'history' | null>(null);
  const requestedReview = queue.data?.find(review => review.id === requestedId);
  const activeView = view ?? (requestedReview && requestedReview.status !== 'PENDING' ? 'history' : 'pending');
  const rows = queue.data?.filter(review => (review.status === 'PENDING') === (activeView === 'pending'));

  function decide(event: FormEvent<HTMLFormElement>, review: Review) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void action.run(async () => {
      await apiFetch(endpoint + '/' + review.id, {
        method: 'POST',
        body: JSON.stringify({
          decision: fields.get('decision'),
          note: fields.get('note'),
          historical_fact_verified: fields.has('historical_fact_verified'),
        }),
      });
      queue.refresh();
      action.setMessage('Đã lưu kết luận cho phiên bản này. Bạn có thể mở Lịch sử thẩm định để xem lại.');
    });
  }

  return <WorkflowFrame role="ADMIN" title="Đề dùng chung" onNavigate={onNavigate}>
    <Feedback {...action}/>
    <p>Đối chiếu câu hỏi, đáp án, ma trận và nguồn trước khi kết luận. Việc xuất bản tài liệu nguồn được xử lý trong mục Tài liệu giáo viên gửi.</p>
    <div className="workflow-row" aria-label="Nhóm đề">
      <button aria-pressed={activeView === 'pending'} onClick={() => setView('pending')}>Chờ thẩm định</button>
      <button aria-pressed={activeView === 'history'} onClick={() => setView('history')}>Lịch sử thẩm định</button>
    </div>
    <Load {...queue}/>
    {rows?.length === 0 && !queue.loading && !queue.error && <p>Chưa có đề trong nhóm này.</p>}
    {rows?.map(review => {
      const matrix = new Map<string, number>();
      for (const question of review.snapshot.questions) {
        const level = historyLevelLabel(question.cognitive_level);
        matrix.set(level, (matrix.get(level) ?? 0) + 1);
      }
      return <details key={review.id} open={review.id === requestedId || undefined} data-notification-id={review.id}>
        <summary>{review.classroom_name} · {review.owner_name} · {review.snapshot.questions.length} câu · {statusLabel(review.status)} · {new Date(review.created_at).toLocaleDateString('vi-VN')}</summary>
        {review.review_note && <p>{review.review_note}</p>}
        <h3>Ma trận đề</h3>
        <ul>{[...matrix].map(([level,count]) => <li key={level}>{level} · {count} câu</li>)}</ul>
        <h3>Nguồn</h3>
        <ul>{review.snapshot.sources.map((source,index) => <li key={index}>{source.title} · {source.usage_rights || 'Chưa khai báo quyền sử dụng'} {source.source_url && <a href={source.source_url} target="_blank" rel="noreferrer">Mở nguồn</a>}</li>)}</ul>
        <h3>Câu hỏi và đáp án</h3>
        <ol>{review.snapshot.questions.map((question,index) => <li key={index}>
          <strong>{question.content}</strong>
          <ol type="A">{question.options.map((option,i) => <li key={i}>{option}{i === question.correct_index ? ' (Đáp án đúng)' : ''}</li>)}</ol>
          <p>{question.explanation}</p>
          <blockquote>{question.source_quote}</blockquote>
        </li>)}</ol>
        {review.status === 'PENDING' && <form onSubmit={event => decide(event,review)}>
          <label>Kết luận<select name="decision"><option value="NEEDS_REVISION">Yêu cầu chỉnh sửa</option><option value="APPROVED">Thông qua chuyên môn</option><option value="REJECTED">Không thông qua</option></select></label>
          <label>Nhận xét<textarea name="note" required minLength={5} maxLength={2000}/></label>
          <label><input type="checkbox" name="historical_fact_verified"/> Tôi đã đối chiếu sự kiện với nguồn</label>
          <button disabled={action.busy}>Xác nhận thẩm định</button>
        </form>}
      </details>;
    })}
  </WorkflowFrame>;
}
