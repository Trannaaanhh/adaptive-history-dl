import { useEffect, useState } from 'react';
import type { ApiClient, KnowledgeGraphData, RoleAccount } from '../../../packages/shared-types';

type Props = { account: RoleAccount; tab: string; api: ApiClient; onNavigate: (tab: string) => void };

export default function TeacherStudio({ account, tab, api, onNavigate }: Props) {
  const [graph, setGraph] = useState<KnowledgeGraphData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    void api<KnowledgeGraphData>('/topics/graph', {}, true)
      .then(data => { if (!cancelled) { setGraph(data); setError(''); } })
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Không tải được chủ đề'); });
    return () => { cancelled = true; };
  }, [api]);

  return <div className="role-stack" data-testid="teacher-studio">
    <section className="role-hero role-hero-teacher"><div><span className="role-eyebrow">KHÔNG GIAN GIÁO VIÊN</span><h1>Xin chào, {account.full_name}</h1><p>Theo dõi nội dung giảng dạy và cấu trúc cây tri thức lịch sử.</p></div><div className="role-hero-symbol" aria-hidden="true">◈</div></section>
    {error && <div className="role-alert" role="alert">{error}</div>}
    {tab === 'overview' && <>
      <div className="role-stats"><article className="role-stat"><span>Chủ đề giảng dạy</span><strong>{graph?.nodes.length ?? '—'}</strong><small>Đã có trong hệ thống</small></article><article className="role-stat"><span>Quan hệ tiên quyết</span><strong>{graph?.edges.filter(edge => edge.relation_type === 'PREREQUISITE').length ?? '—'}</strong><small>Trong cây tri thức</small></article><article className="role-stat"><span>Tổng liên kết</span><strong>{graph?.edges.length ?? '—'}</strong><small>Giữa các chủ đề</small></article></div>
      <section className="role-panel"><div className="role-panel-heading"><div><span className="role-kicker">NỘI DUNG HỌC TẬP</span><h2>Chủ đề trong chương trình</h2></div><button className="role-button role-button-quiet" onClick={() => onNavigate('topics')}>Xem danh sách →</button></div><div className="role-topic-grid">{graph?.nodes.slice(0, 4).map((node, index) => <article className="role-topic role-topic-static" key={node.id}><span className="role-topic-number">{String(index + 1).padStart(2, '0')}</span><strong>{node.title}</strong><small>{node.historical_date || 'Chưa cập nhật thời gian'}</small></article>)}{!graph && <p>Đang tải nội dung…</p>}</div></section>
      <section className="role-panel role-prompt"><div><span className="role-kicker">PHÂN QUYỀN GIÁO VIÊN</span><h2>Tài khoản đã vào đúng phân hệ</h2><p>Giao diện này chỉ hiển thị khi API xác nhận role giáo viên.</p></div><span className="role-seal">TEACHER</span></section>
    </>}
    {tab === 'topics' && <section className="role-panel"><div className="role-panel-heading"><div><span className="role-kicker">CÂY SỰ KIỆN LỊCH SỬ</span><h2>Danh sách chủ đề</h2></div><span className="role-muted">{graph?.nodes.length ?? 0} chủ đề</span></div><div className="role-table-wrap"><table className="role-table"><thead><tr><th>Mã</th><th>Chủ đề</th><th>Thời gian</th><th>Liên kết đi</th></tr></thead><tbody>{graph?.nodes.map(node => <tr key={node.id}><td><code>{node.code}</code></td><td><strong>{node.title}</strong><small>{node.summary}</small></td><td>{node.historical_date || '—'}</td><td>{graph.edges.filter(edge => edge.source_topic_id === node.id).length}</td></tr>)}</tbody></table></div>{!graph && <p>Đang tải danh sách…</p>}</section>}
  </div>;
}
