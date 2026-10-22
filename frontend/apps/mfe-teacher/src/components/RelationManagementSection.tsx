import React, { useState } from 'react';
import type { GraphEdge, Topic } from '@adaptive-history/shared-types';

interface RelationManagementSectionProps {
  topics: Topic[];
  edges: GraphEdge[];
  isLoading: boolean;
  isTeacher: boolean;
  onCreateRelation: (sourceTopicId: string, targetTopicId: string) => Promise<void>;
  onDeleteRelationClick: (edge: GraphEdge, sourceTitle: string, targetTitle: string) => void;
}

export const RelationManagementSection: React.FC<RelationManagementSectionProps> = ({
  topics,
  edges,
  isLoading,
  isTeacher,
  onCreateRelation,
  onDeleteRelationClick,
}) => {
  const [sourceId, setSourceId] = useState<string>('');
  const [targetId, setTargetId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [clientError, setClientError] = useState<string | null>(null);

  // Lookup map for fast title/code resolution
  const topicMap = new Map<string, Topic>(topics.map((t) => [t.id, t]));

  const isSelfLoop = Boolean(sourceId && targetId && sourceId === targetId);
  const canSubmit =
    Boolean(sourceId) &&
    Boolean(targetId) &&
    !isSelfLoop &&
    !isSubmitting &&
    !isLoading &&
    isTeacher;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClientError(null);

    if (!sourceId || !targetId) {
      setClientError('Vui lòng chọn cả chủ đề nguồn và chủ đề đích.');
      return;
    }

    if (sourceId === targetId) {
      setClientError('Chủ đề nguồn và chủ đề đích phải khác nhau (không được tạo vòng lặp bản thân).');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateRelation(sourceId, targetId);
      // Reset form on success
      setSourceId('');
      setTargetId('');
      setClientError(null);
    } catch {
      // Error handled and toasted by parent handler
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="hist-section" aria-labelledby="relation-section-heading">
      <div className="hist-section__pill">
        <h2 className="hist-section__pill-text" id="relation-section-heading">
          QUAN HỆ TIÊN QUYẾT (DAG)
        </h2>
      </div>

      <div className="hist-section__card">
        {/* Create Relation Form */}
        <form onSubmit={handleSubmit} className="hist-relation-form">
          <div className="hist-grid-3" style={{ alignItems: 'flex-start' }}>
            {/* Source Topic */}
            <div className="hist-field">
              <label htmlFor="relation-source" className="hist-label">
                Chủ đề tiên quyết (Nguồn) <span className="hist-req">*</span>
              </label>
              <select
                id="relation-source"
                className="hist-select"
                value={sourceId}
                onChange={(e) => {
                  setSourceId(e.target.value);
                  setClientError(null);
                }}
                disabled={isSubmitting || !isTeacher}
              >
                <option value="">-- Chọn chủ đề nguồn --</option>
                {topics.map((t) => (
                  <option key={`src-${t.id}`} value={t.id}>
                    {t.code} • {t.title}
                  </option>
                ))}
              </select>
              <span className="hist-help">Chủ đề cần học trước</span>
            </div>

            {/* Relation Type Fixed Indicator */}
            <div className="hist-field">
              <label htmlFor="relation-type-display" className="hist-label">
                Loại quan hệ
              </label>
              <input
                id="relation-type-display"
                type="text"
                className="hist-input"
                value="Tiên quyết (PREREQUISITE)"
                readOnly
                disabled
                style={{
                  fontWeight: 700,
                  color: 'var(--hist-red)',
                  backgroundColor: 'var(--chip-red-bg)',
                  cursor: 'default',
                }}
              />
              <span className="hist-help">Mũi tên định hướng một chiều (A → B)</span>
            </div>

            {/* Target Topic */}
            <div className="hist-field">
              <label htmlFor="relation-target" className="hist-label">
                Chủ đề kế tiếp (Đích) <span className="hist-req">*</span>
              </label>
              <select
                id="relation-target"
                className="hist-select"
                value={targetId}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setClientError(null);
                }}
                disabled={isSubmitting || !isTeacher}
              >
                <option value="">-- Chọn chủ đề đích --</option>
                {topics.map((t) => (
                  <option key={`tgt-${t.id}`} value={t.id}>
                    {t.code} • {t.title}
                  </option>
                ))}
              </select>
              <span className="hist-help">Chủ đề phụ thuộc cần chủ đề nguồn</span>
            </div>
          </div>

          {/* Validation Warnings */}
          {isSelfLoop && (
            <div
              className="hist-notice hist-notice--error"
              role="alert"
              style={{ marginTop: 12, marginBottom: 4 }}
            >
              ⚠ Chủ đề nguồn và chủ đề đích phải khác nhau. Một chủ đề không thể là tiên quyết của chính nó.
            </div>
          )}

          {clientError && (
            <div
              className="hist-notice hist-notice--error"
              role="alert"
              style={{ marginTop: 12, marginBottom: 4 }}
            >
              {clientError}
            </div>
          )}

          {/* Action Row */}
          <div
            className="hist-btn-row"
            style={{ justifyContent: 'flex-end', marginTop: 16, alignItems: 'center' }}
          >
            {!isTeacher && (
              <span className="hist-help" style={{ color: 'var(--hist-red)', marginRight: 'auto' }}>
                * Cần quyền Giáo viên để thiết lập quan hệ tiên quyết.
              </span>
            )}
            <button
              type="submit"
              className="hist-btn hist-btn--primary"
              disabled={!canSubmit}
            >
              {isSubmitting ? 'Đang kiểm tra DAG & tạo...' : '+ Thiết lập quan hệ'}
            </button>
          </div>
        </form>

        <hr className="hist-divider" style={{ margin: '28px 0 20px' }} />

        {/* Existing Relations List */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <h3
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: 'var(--hist-ink)',
                margin: 0,
              }}
            >
              Danh sách quan hệ tiên quyết ({edges.length})
            </h3>
            <span className="hist-footnote" style={{ color: 'var(--hist-muted)' }}>
              Kiểm tra tính phi chu trình (DAG) được đảm bảo tự động
            </span>
          </div>

          {edges.length === 0 ? (
            <div className="hist-empty-state" style={{ padding: '24px 16px' }}>
              <div className="hist-empty-state__title">
                Chưa có quan hệ tiên quyết nào giữa các chủ đề.
              </div>
              <p className="hist-empty-state__desc">
                Chọn chủ đề nguồn và chủ đề đích ở biểu mẫu bên trên để thiết lập cây tiên quyết.
              </p>
            </div>
          ) : (
            <div className="hist-table-wrap">
              <table className="hist-table" aria-label="Bảng quan hệ tiên quyết giữa các chủ đề">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '40%' }}>
                      Chủ đề nguồn (Cần học trước)
                    </th>
                    <th scope="col" style={{ width: '15%', textAlign: 'center' }}>
                      Quan hệ
                    </th>
                    <th scope="col" style={{ width: '40%' }}>
                      Chủ đề đích (Phụ thuộc)
                    </th>
                    <th scope="col" style={{ width: '5%', textAlign: 'center' }}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {edges.map((edge) => {
                    const srcTopic = topicMap.get(edge.source);
                    const tgtTopic = topicMap.get(edge.target);
                    const srcLabel = srcTopic ? `${srcTopic.code} • ${srcTopic.title}` : edge.source;
                    const tgtLabel = tgtTopic ? `${tgtTopic.code} • ${tgtTopic.title}` : edge.target;

                    return (
                      <tr key={edge.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--hist-ink)' }}>
                            {srcTopic ? srcTopic.title : edge.source}
                          </div>
                          {srcTopic && (
                            <div className="hist-footnote" style={{ color: 'var(--hist-muted)' }}>
                              Mã: {srcTopic.code}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className="hist-chip hist-chip--red"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontWeight: 700,
                              fontSize: 13,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <span>➔</span>
                            <span>TIÊN QUYẾT</span>
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--hist-ink)' }}>
                            {tgtTopic ? tgtTopic.title : edge.target}
                          </div>
                          {tgtTopic && (
                            <div className="hist-footnote" style={{ color: 'var(--hist-muted)' }}>
                              Mã: {tgtTopic.code}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            className="hist-table-btn hist-table-btn--delete"
                            title="Xóa quan hệ tiên quyết"
                            aria-label={`Xóa quan hệ giữa ${srcLabel} và ${tgtLabel}`}
                            disabled={!isTeacher}
                            onClick={() =>
                              onDeleteRelationClick(
                                edge,
                                srcTopic?.title ?? edge.source,
                                tgtTopic?.title ?? edge.target
                              )
                            }
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
