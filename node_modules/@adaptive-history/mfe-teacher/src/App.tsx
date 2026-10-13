import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Chapter,
  ChapterCreatePayload,
  ChapterUpdatePayload,
  GraphEdge,
  GraphNode,
  Lesson,
  LessonCreatePayload,
  LessonDetail,
  LessonUpdatePayload,
  Topic,
  TopicCreatePayload,
  TopicUpdatePayload,
} from '@adaptive-history/shared-types';
import { chapterApi, graphApi, lessonApi, relationApi, topicApi } from './api/curriculumApi';
import { ApiError } from './api/httpClient';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DongSonWatermarkSvg, HistoricalBanner } from './components/HistoricalBanner';
import { TeacherNav } from './components/TeacherNav';
import { HistoricalFooter } from './components/HistoricalFooter';
import { CurriculumHierarchySection } from './components/CurriculumHierarchySection';
import { KnowledgeGraphCanvas } from './components/KnowledgeGraphCanvas';
import { RelationManagementSection } from './components/RelationManagementSection';
import { LessonEditorSection } from './components/LessonEditorSection';
import { TeacherSidebar } from './components/TeacherSidebar';
import { TopicModal } from './components/TopicModal';
import { ChapterModal } from './components/ChapterModal';
import { ConfirmDeleteModal, type DeleteTarget } from './components/ConfirmDeleteModal';
import { LessonDetailModal } from './components/LessonDetailModal';
import { ToastContainer, type ToastItem } from './components/ToastContainer';

export interface TeacherAppProps {
  /**
   * Set to true if embedded inside a host shell that already renders the historical banner & footer.
   * Defaults to false so standalone mfe-teacher renders the full Figma design.
   */
  embeddedInShell?: boolean;
}

const TeacherStudioContent: React.FC<TeacherAppProps> = ({ embeddedInShell = false }) => {
  const { isTeacher, login } = useAuth();

  // Hierarchy data state
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [lessons, setLessons] = useState<Lesson[]>([]);

  // Knowledge Graph state
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphEdge[]>([]);
  const [isLoadingGraph, setIsLoadingGraph] = useState<boolean>(true);
  const [graphError, setGraphError] = useState<string | null>(null);

  // Active lesson state for Editor and Detail Modal
  const [editingLesson, setEditingLesson] = useState<LessonDetail | null>(null);
  const [viewingLesson, setViewingLesson] = useState<LessonDetail | null>(null);

  // Loading states (granular, never blocking whole page unnecessarily)
  const [isLoadingTopics, setIsLoadingTopics] = useState<boolean>(true);
  const [isLoadingChapters, setIsLoadingChapters] = useState<boolean>(false);
  const [isLoadingLessons, setIsLoadingLessons] = useState<boolean>(false);
  const [isLoadingLessonDetail, setIsLoadingLessonDetail] = useState<boolean>(false);
  const [isLoadingViewDetail, setIsLoadingViewDetail] = useState<boolean>(false);

  // Error states
  const [pageError, setPageError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState<boolean>(false);
  const [isQuickLoggingIn, setIsQuickLoggingIn] = useState<boolean>(false);
  const [viewDetailError, setViewDetailError] = useState<string | null>(null);

  // Modal states
  const [topicModal, setTopicModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    topic: Topic | null;
  }>({ isOpen: false, mode: 'create', topic: null });

  const [chapterModal, setChapterModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    chapter: Chapter | null;
  }>({ isOpen: false, mode: 'create', chapter: null });

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const lessonEditorRef = useRef<HTMLElement>(null);

  // Request sequence guards to avoid race conditions
  const chapterReqSeq = useRef(0);
  const lessonReqSeq = useRef(0);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Derived selections (no duplicate state)
  const selectedTopic = useMemo(
    () => topics.find((t) => t.id === selectedTopicId) ?? null,
    [topics, selectedTopicId]
  );

  const selectedChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) ?? null,
    [chapters, selectedChapterId]
  );

  // 1. Fetch Topics list
  const fetchTopics = useCallback(
    async (preferredTopicId?: string) => {
      setIsLoadingTopics(true);
      setPageError(null);
      setIsUnauthorized(false);

      try {
        const list = await topicApi.list();
        setTopics(list);

        if (preferredTopicId !== undefined) {
          setSelectedTopicId(preferredTopicId);
        } else {
          setSelectedTopicId((currentId) => {
            if (currentId && list.some((t) => t.id === currentId)) {
              return currentId;
            }
            return list[0]?.id ?? '';
          });
        }
      } catch (err) {
        if (err instanceof ApiError) {
          setPageError(err.userMessage);
          if (err.status === 401) {
            setIsUnauthorized(true);
          }
        } else {
          setPageError('Đã xảy ra lỗi. Vui lòng thử lại.');
        }
      } finally {
        setIsLoadingTopics(false);
      }
    },
    []
  );

  // 2. Fetch Chapters for a given topicId
  const fetchChaptersForTopic = useCallback(
    async (topicId: string, options?: { preferredChapterId?: string; autoSelectFirst?: boolean }) => {
      const seq = ++chapterReqSeq.current;
      if (!topicId) {
        setChapters([]);
        setSelectedChapterId('');
        setLessons([]);
        setEditingLesson(null);
        return;
      }

      setIsLoadingChapters(true);
      try {
        const list = await chapterApi.list({ topicId });
        if (seq !== chapterReqSeq.current) return;
        setChapters(list);

        if (options?.preferredChapterId !== undefined) {
          setSelectedChapterId(options.preferredChapterId);
        } else if (options?.autoSelectFirst !== false) {
          setSelectedChapterId((currentId) => {
            if (currentId && list.some((c) => c.id === currentId)) {
              return currentId;
            }
            return list[0]?.id ?? '';
          });
        }
      } catch (err) {
        if (seq !== chapterReqSeq.current) return;
        if (err instanceof ApiError) {
          pushToast('error', err.userMessage);
          if (err.status === 404) {
            fetchTopics('');
          }
        } else {
          pushToast('error', 'Đã xảy ra lỗi khi tải danh sách chương.');
        }
      } finally {
        if (seq === chapterReqSeq.current) {
          setIsLoadingChapters(false);
        }
      }
    },
    [fetchTopics, pushToast]
  );

  // 3. Fetch Lessons for a given chapterId
  const fetchLessonsForChapter = useCallback(
    async (chapterId: string) => {
      const seq = ++lessonReqSeq.current;
      if (!chapterId) {
        setLessons([]);
        setEditingLesson(null);
        return;
      }

      setIsLoadingLessons(true);
      try {
        const list = await lessonApi.list({ chapterId });
        if (seq !== lessonReqSeq.current) return;
        setLessons(list);
      } catch (err) {
        if (seq !== lessonReqSeq.current) return;
        if (err instanceof ApiError) {
          pushToast('error', err.userMessage);
          if (err.status === 404 && selectedTopicId) {
            fetchChaptersForTopic(selectedTopicId, { preferredChapterId: '' });
          }
        } else {
          pushToast('error', 'Đã xảy ra lỗi khi tải danh sách bài học.');
        }
      } finally {
        if (seq === lessonReqSeq.current) {
          setIsLoadingLessons(false);
        }
      }
    },
    [fetchChaptersForTopic, pushToast, selectedTopicId]
  );

  // 4. Fetch Knowledge Graph (Topics as nodes, PREREQUISITE as edges)
  const fetchGraph = useCallback(async () => {
    setIsLoadingGraph(true);
    setGraphError(null);
    try {
      const data = await graphApi.getGraph();
      setGraphNodes(data.nodes || []);
      setGraphEdges(data.edges || []);
    } catch (err) {
      if (err instanceof ApiError) {
        setGraphError(err.userMessage);
      } else {
        setGraphError('Không thể tải sơ đồ cây sự kiện.');
      }
    } finally {
      setIsLoadingGraph(false);
    }
  }, []);

  // Mount effect: fetch Topic list and Knowledge Graph
  useEffect(() => {
    fetchTopics();
    fetchGraph();
  }, [fetchTopics, fetchGraph]);

  // Effect when selectedTopicId changes: clear stale Chapter & Lesson, then fetch Chapters
  useEffect(() => {
    setSelectedChapterId('');
    setChapters([]);
    setLessons([]);
    setEditingLesson(null);

    if (selectedTopicId) {
      fetchChaptersForTopic(selectedTopicId, { autoSelectFirst: true });
    }
  }, [selectedTopicId, fetchChaptersForTopic]);

  // Effect when selectedChapterId changes: clear stale Lesson state, then fetch Lessons
  useEffect(() => {
    setLessons([]);
    setEditingLesson(null);

    if (selectedChapterId) {
      fetchLessonsForChapter(selectedChapterId);
    }
  }, [selectedChapterId, fetchLessonsForChapter]);

  // Handlers for Topic selection & Chapter selection
  const handleSelectTopic = (nextTopicId: string) => {
    if (nextTopicId === selectedTopicId) return;
    setSelectedTopicId(nextTopicId);
  };

  const handleSelectChapter = (nextChapterId: string) => {
    if (nextChapterId === selectedChapterId) return;
    setSelectedChapterId(nextChapterId);
  };

  // Topic CRUD handlers
  const handleTopicModalSubmit = async (
    payload: TopicCreatePayload | TopicUpdatePayload
  ) => {
    if (topicModal.mode === 'create') {
      const created = await topicApi.create(payload as TopicCreatePayload);
      const updatedList = await topicApi.list();
      setTopics(updatedList);
      setSelectedTopicId(created.id);
      pushToast('success', `Đã tạo chủ đề "${created.title}".`);
      fetchGraph();
    } else if (topicModal.topic) {
      const updated = await topicApi.update(topicModal.topic.id, payload);
      setTopics((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      pushToast('success', `Đã cập nhật chủ đề "${updated.title}".`);
      fetchGraph();
    }
  };

  // Chapter CRUD handlers
  const handleChapterModalSubmit = async (
    payload: ChapterCreatePayload | ChapterUpdatePayload
  ) => {
    if (!selectedTopicId) return;
    if (chapterModal.mode === 'create') {
      const created = await chapterApi.create(payload as ChapterCreatePayload);
      const updatedChapters = await chapterApi.list({ topicId: selectedTopicId });
      setChapters(updatedChapters);
      setSelectedChapterId(created.id);
      pushToast('success', `Đã tạo chương "${created.title}".`);
    } else if (chapterModal.chapter) {
      const updated = await chapterApi.update(chapterModal.chapter.id, payload);
      setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      pushToast('success', `Đã cập nhật chương "${updated.title}".`);
    }
  };

  // Lesson CRUD handlers
  const handleCreateLesson = async (payload: LessonCreatePayload) => {
    if (!selectedChapterId) return;
    const created = await lessonApi.create(payload);
    await fetchLessonsForChapter(selectedChapterId);
    pushToast('success', `Đã thêm bài học "${created.title}".`);
  };

  const handleUpdateLesson = async (id: string, payload: LessonUpdatePayload) => {
    if (!selectedChapterId) return;
    const updated = await lessonApi.update(id, payload);
    setEditingLesson(updated);
    setLessons((prev) =>
      prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
    );
    pushToast('success', `Đã lưu bài học "${updated.title}".`);
  };

  const handleEditLessonRowClick = async (lesson: Lesson) => {
    setIsLoadingLessonDetail(true);
    lessonEditorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const detail = await lessonApi.get(lesson.id);
      setEditingLesson(detail);
    } catch (err) {
      if (err instanceof ApiError) {
        pushToast('error', err.userMessage);
        if (err.status === 404 && selectedChapterId) {
          fetchLessonsForChapter(selectedChapterId);
        }
      } else {
        pushToast('error', 'Không thể tải chi tiết bài học để chỉnh sửa.');
      }
    } finally {
      setIsLoadingLessonDetail(false);
    }
  };

  const handleViewLessonRowClick = async (lesson: Lesson) => {
    setIsDetailModalOpen(true);
    setViewDetailError(null);

    if (editingLesson && editingLesson.id === lesson.id) {
      setViewingLesson(editingLesson);
      return;
    }

    setIsLoadingViewDetail(true);
    setViewingLesson(null);
    try {
      const detail = await lessonApi.get(lesson.id);
      setViewingLesson(detail);
    } catch (err) {
      if (err instanceof ApiError) {
        setViewDetailError(err.userMessage);
        if (err.status === 404 && selectedChapterId) {
          fetchLessonsForChapter(selectedChapterId);
        }
      } else {
        setViewDetailError('Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } finally {
      setIsLoadingViewDetail(false);
    }
  };

  // Delete confirmation handler (Topic / Chapter / Lesson)
  const handleConfirmDelete = async (target: DeleteTarget) => {
    if (target.type === 'topic') {
      await topicApi.delete(target.id);
      // Clear stale state when selected Topic is deleted
      const remaining = topics.filter((t) => t.id !== target.id);
      setTopics(remaining);
      if (selectedTopicId === target.id) {
        setSelectedTopicId('');
        setSelectedChapterId('');
        setChapters([]);
        setLessons([]);
        setEditingLesson(null);
      }
      pushToast('success', `Đã xóa chủ đề "${target.title}".`);
      fetchGraph();
      return;
    }

    if (target.type === 'relation') {
      await relationApi.delete(target.id);
      pushToast('success', `Đã xóa quan hệ "${target.title}".`);
      fetchGraph();
      return;
    }

    if (target.type === 'chapter') {
      await chapterApi.delete(target.id);
      const remainingChapters = chapters.filter((c) => c.id !== target.id);
      setChapters(remainingChapters);
      // Per Section G: After deleting selected Chapter, reset selected Chapter & clear lesson list
      if (selectedChapterId === target.id) {
        setSelectedChapterId('');
        setLessons([]);
        setEditingLesson(null);
      }
      pushToast('success', `Đã xóa chương "${target.title}".`);
      return;
    }

    if (target.type === 'lesson') {
      await lessonApi.delete(target.id);
      setLessons((prev) => prev.filter((l) => l.id !== target.id));
      if (editingLesson?.id === target.id) {
        setEditingLesson(null);
      }
      if (viewingLesson?.id === target.id) {
        setViewingLesson(null);
        setIsDetailModalOpen(false);
      }
      pushToast('success', `Đã xóa bài học "${target.title}".`);
    }
  };

  // Knowledge Graph relation handlers
  const handleCreateRelation = async (sourceTopicId: string, targetTopicId: string) => {
    try {
      await relationApi.create({
        source_topic_id: sourceTopicId,
        target_topic_id: targetTopicId,
        relation_type: 'PREREQUISITE',
      });
      pushToast('success', 'Đã thiết lập quan hệ tiên quyết thành công.');
      await fetchGraph();
    } catch (err) {
      if (err instanceof ApiError) {
        pushToast('error', err.userMessage);
      } else {
        pushToast('error', 'Không thể tạo quan hệ tiên quyết. Vui lòng thử lại.');
      }
      throw err;
    }
  };

  const handleDeleteRelationClick = (
    edge: GraphEdge,
    sourceTitle: string,
    targetTitle: string
  ) => {
    setDeleteTarget({
      type: 'relation',
      id: edge.id,
      code: 'TIÊN QUYẾT',
      title: `${sourceTitle} → ${targetTitle}`,
    });
  };

  const handleQuickTeacherLogin = async () => {
    if (isQuickLoggingIn) return;
    setIsQuickLoggingIn(true);
    try {
      await login('giaovien1', 'secret');
      pushToast('success', 'Đã đăng nhập tài khoản Giáo viên (Trần Thu Hà).');
      await fetchTopics();
      await fetchGraph();
    } catch (err) {
      if (err instanceof ApiError) {
        pushToast('error', err.userMessage);
      } else {
        pushToast('error', 'Không thể đăng nhập nhanh. Vui lòng mở Hồ sơ & bảo mật.');
      }
    } finally {
      setIsQuickLoggingIn(false);
    }
  };

  const handleRefreshAll = useCallback(() => {
    fetchTopics(selectedTopicId || undefined);
    fetchGraph();
    if (selectedTopicId) {
      fetchChaptersForTopic(selectedTopicId, {
        preferredChapterId: selectedChapterId || undefined,
      });
    }
    if (selectedChapterId) {
      fetchLessonsForChapter(selectedChapterId);
    }
  }, [
    fetchChaptersForTopic,
    fetchLessonsForChapter,
    fetchTopics,
    fetchGraph,
    selectedChapterId,
    selectedTopicId,
  ]);

  return (
    <div className="hist-page">
      {/* Background Watermark Ornaments from Figma */}
      <DongSonWatermarkSvg className="hist-watermark hist-watermark--top-left" />
      <DongSonWatermarkSvg className="hist-watermark hist-watermark--top-right" />
      <DongSonWatermarkSvg className="hist-watermark hist-watermark--bottom-left" />

      {!embeddedInShell && <HistoricalBanner />}
      {!embeddedInShell && <TeacherNav activeItem="events" />}

      <main className="hist-main-sheet">
        <div className="hist-breadcrumb">
          Trang chủ / Cổng giáo viên / Trình biên soạn cây sự kiện
        </div>

        <div className="hist-page-header">
          <h1 className="hist-page-header__title">Trình biên soạn cây sự kiện</h1>
          <p className="hist-page-header__desc">
            {topics.length} chủ đề • {chapters.length} chương (trong chủ đề đang chọn) •{' '}
            {lessons.length} bài học (trong chương đang chọn) • Quản lý chương trình Chủ đề → Chương → Bài học.
          </p>
        </div>

        {pageError && (
          <div
            className="hist-notice hist-notice--error"
            role="alert"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <span>{pageError}</span>
            <div className="hist-btn-row" style={{ width: 'auto' }}>
              {isUnauthorized && (
                <button
                  type="button"
                  className="hist-btn hist-btn--primary hist-btn--sm"
                  disabled={isQuickLoggingIn}
                  onClick={handleQuickTeacherLogin}
                >
                  {isQuickLoggingIn ? 'Đang đăng nhập...' : 'Đăng nhập Giáo viên (giaovien1)'}
                </button>
              )}
              <button
                type="button"
                className="hist-btn hist-btn--outline hist-btn--sm"
                onClick={() => fetchTopics()}
              >
                Thử tải lại
              </button>
            </div>
          </div>
        )}

        <div className="hist-columns">
          {/* LEFT MAIN EDITOR COLUMN */}
          <div className="hist-col-main">
            <CurriculumHierarchySection
              topics={topics}
              selectedTopicId={selectedTopicId}
              selectedTopic={selectedTopic}
              chapters={chapters}
              selectedChapterId={selectedChapterId}
              selectedChapter={selectedChapter}
              lessons={lessons}
              activeLessonId={editingLesson?.id ?? null}
              isTeacher={isTeacher}
              isLoadingTopics={isLoadingTopics}
              isLoadingChapters={isLoadingChapters}
              isLoadingLessons={isLoadingLessons}
              onSelectTopic={handleSelectTopic}
              onSelectChapter={handleSelectChapter}
              onCreateTopicClick={() =>
                setTopicModal({ isOpen: true, mode: 'create', topic: null })
              }
              onEditTopicClick={(topic) =>
                setTopicModal({ isOpen: true, mode: 'edit', topic })
              }
              onDeleteTopicClick={(topic) =>
                setDeleteTarget({
                  type: 'topic',
                  id: topic.id,
                  code: topic.code,
                  title: topic.title,
                })
              }
              onCreateChapterClick={() =>
                setChapterModal({ isOpen: true, mode: 'create', chapter: null })
              }
              onEditChapterClick={(chapter) =>
                setChapterModal({ isOpen: true, mode: 'edit', chapter })
              }
              onDeleteChapterClick={(chapter) =>
                setDeleteTarget({
                  type: 'chapter',
                  id: chapter.id,
                  code: chapter.code,
                  title: chapter.title,
                })
              }
              onCreateLessonClick={() => {
                setEditingLesson(null);
                lessonEditorRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              }}
              onEditLessonClick={handleEditLessonRowClick}
              onDeleteLessonClick={(lesson) =>
                setDeleteTarget({
                  type: 'lesson',
                  id: lesson.id,
                  code: lesson.code,
                  title: lesson.title,
                })
              }
              onViewLessonClick={handleViewLessonRowClick}
            />

            <KnowledgeGraphCanvas
              nodes={graphNodes}
              edges={graphEdges}
              isLoading={isLoadingGraph}
              error={graphError}
              selectedTopicId={selectedTopicId}
              onRefreshGraph={fetchGraph}
              onSelectNodeTopic={handleSelectTopic}
              onToast={pushToast}
            />

            <RelationManagementSection
              topics={topics}
              edges={graphEdges}
              isLoading={isLoadingGraph}
              isTeacher={isTeacher}
              onCreateRelation={handleCreateRelation}
              onDeleteRelationClick={handleDeleteRelationClick}
            />

            <LessonEditorSection
              sectionRef={lessonEditorRef}
              selectedTopic={selectedTopic}
              selectedChapter={selectedChapter}
              editingLesson={editingLesson}
              isLoadingLessonDetail={isLoadingLessonDetail}
              defaultOrderIndex={lessons.length + 1}
              isTeacher={isTeacher}
              onCreateLesson={handleCreateLesson}
              onUpdateLesson={handleUpdateLesson}
              onRequestDeleteLesson={(lesson) =>
                setDeleteTarget({
                  type: 'lesson',
                  id: lesson.id,
                  code: lesson.code,
                  title: lesson.title,
                })
              }
              onResetToCreate={() => setEditingLesson(null)}
            />
          </div>

          {/* RIGHT SIDEBAR COLUMN */}
          <TeacherSidebar
            selectedTopic={selectedTopic}
            selectedChapter={selectedChapter}
            topicsCount={topics.length}
            chaptersCount={chapters.length}
            lessonsCount={lessons.length}
            activeLessonTitle={editingLesson?.title ?? null}
            onRefreshData={handleRefreshAll}
            onAuthSuccess={(msg) => pushToast('success', msg)}
          />
        </div>
      </main>

      {!embeddedInShell && <HistoricalFooter />}

      {/* MODALS */}
      <TopicModal
        isOpen={topicModal.isOpen}
        mode={topicModal.mode}
        initialTopic={topicModal.topic}
        defaultOrderIndex={topics.length + 1}
        onClose={() => setTopicModal((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={handleTopicModalSubmit}
      />

      <ChapterModal
        isOpen={chapterModal.isOpen}
        mode={chapterModal.mode}
        parentTopic={selectedTopic}
        initialChapter={chapterModal.chapter}
        defaultOrderIndex={chapters.length + 1}
        onClose={() => setChapterModal((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={handleChapterModalSubmit}
      />

      <ConfirmDeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <LessonDetailModal
        isOpen={isDetailModalOpen}
        isLoading={isLoadingViewDetail}
        error={viewDetailError}
        lesson={viewingLesson}
        topic={selectedTopic}
        chapter={selectedChapter}
        canEdit={isTeacher}
        onClose={() => setIsDetailModalOpen(false)}
        onEditLesson={(lessonDetail) => {
          setEditingLesson(lessonDetail);
          lessonEditorRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export const TeacherApp: React.FC<TeacherAppProps> = (props) => (
  <AuthProvider>
    <TeacherStudioContent {...props} />
  </AuthProvider>
);

export default TeacherApp;
