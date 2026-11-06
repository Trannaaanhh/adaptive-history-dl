import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import { WorkflowFrame, useData, Load } from '../../shell/src/components/WorkflowUI';
import { useSchoolClasses } from '../../shell/src/components/SchoolContext';
import {
  lessonPlansApi,
  type LessonPlanActivity,
  type LessonPlanContent,
  type LessonPlanResponse,
  type LessonPlanSummary,
  type LessonPlanVersionSummary,
} from './api/lessonPlansApi';
import './css/TeacherLessonPlans.css';
import {requestNavigation} from '../../shell/src/navigationGuard';
import useUnsavedLessonPlan from './useUnsavedLessonPlan';
import LessonPlanAiPanel from './components/LessonPlanAiPanel';
import SlideStudioPage from './SlideStudioPage';

interface LessonItem {
  id: string;
  title: string;
  chapter_id?: string;
  order_index?: number;
}

interface DocItem {
  id: string;
  title: string;
  grade: number;
  textbook: string;
  status: string;
}

type MainViewTab = 'list' | 'editor' | 'slides' | 'presentation';

export default function TeacherLessonPlansPage({ onNavigate }: Pick<RemoteAppProps, 'onNavigate'>) {
  const school = useSchoolClasses();
  const lessonsData = useData<LessonItem[]>('/api/v1/lessons');
  const docsData = useData<DocItem[]>('/api/v1/teacher/documents');

  // Điều hướng nội bộ
  const [activeTab, setActiveTab] = useState<MainViewTab>('list');

  // Danh sách giáo án
  const [plans, setPlans] = useState<LessonPlanSummary[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [plansError, setPlansError] = useState('');
  const [filterClassId, setFilterClassId] = useState(school.activeClassId || '');
  const [searchTitle, setSearchTitle] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const listRequest = useRef(0);

  // Trạng thái soạn thảo giáo án
  const [editingPlanId, setEditingPlanId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('ah_active_lesson_plan_id');
      if (saved) {
        localStorage.removeItem('ah_active_lesson_plan_id');
        return saved;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [wizardStep, setWizardStep] = useState<number>(0);
  const [studioPlanId,setStudioPlanId]=useState<string|null>(editingPlanId);
  useEffect(()=>{setStudioPlanId(editingPlanId);},[editingPlanId]);
  const [planTitle, setPlanTitle] = useState('');
  const [planClassId, setPlanClassId] = useState('');
  const [planLessonId, setPlanLessonId] = useState('');
  const [planDuration, setPlanDuration] = useState<number>(45);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [objectives, setObjectives] = useState<string[]>(['']);
  const [preparation, setPreparation] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [activities, setActivities] = useState<LessonPlanActivity[]>([]);
  const [planRevision, setPlanRevision] = useState<number>(1);
  const [saveNote, setSaveNote] = useState('');

  // Trạng thái lưu
  const [saveStatus, setSaveStatus] = useState<'clean' | 'dirty' | 'saving' | 'error'>('clean');
  const [saveMessage, setSaveMessage] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveConflict, setSaveConflict] = useState(false);
  useUnsavedLessonPlan(activeTab === 'editor' && hasUnsavedChanges);
  function markDirty() {
    setHasUnsavedChanges(true);
    setSaveStatus('dirty');
    setSaveMessage('Có thay đổi chưa lưu.');
  }
  function switchTab(tab: MainViewTab) {
    const keepsStudio=(activeTab==='slides'||activeTab==='presentation')&&(tab==='slides'||tab==='presentation');
    if (tab !== activeTab && activeTab !== 'list' && !keepsStudio && !requestNavigation()) return;
    setActiveTab(tab);
  }

  // Lịch sử phiên bản modal
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionPlanId, setVersionPlanId] = useState<string | null>(null);
  const [versionPlanRevision, setVersionPlanRevision] = useState(1);
  const [versions, setVersions] = useState<LessonPlanVersionSummary[]>([]);
  const [versionTotal,setVersionTotal]=useState(0);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [selectedVersionSnapshot, setSelectedVersionSnapshot] = useState<any | null>(null);
  const versionDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (showVersionModal && versionDialog.current && !versionDialog.current.open) versionDialog.current.showModal();
  }, [showVersionModal]);

  // Tải danh sách giáo án
  const fetchPlans = async () => {
    const request = ++listRequest.current;
    try {
      setLoadingPlans(true);
      setPlansError('');
      const res = await lessonPlansApi.list({
        classroom_id: filterClassId || undefined,
        limit: 20, offset: page * 20, q: searchTitle,
      });
      if (request !== listRequest.current) return;
      setPlans(res.items); setTotal(res.total);
    } catch (err: any) {
      if (request === listRequest.current) setPlansError(err.message || 'Không thể tải danh sách giáo án');
    } finally {
      if (request === listRequest.current) setLoadingPlans(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'list') {
      fetchPlans();
    }
  }, [filterClassId, activeTab, searchTitle, page]);

  // Nếu có editingPlanId ban đầu từ trang Hôm nay
  useEffect(() => {
    if (editingPlanId) {
      loadPlanForEdit(editingPlanId);
    }
  }, []);

  // Nạp giáo án để sửa
  const loadPlanForEdit = async (id: string) => {
    try {
      setSaveStatus('saving');
      setSaveMessage('Đang nạp dữ liệu giáo án...');
      const p = await lessonPlansApi.get(id);
      setEditingPlanId(p.id);
      setPlanTitle(p.title);
      setPlanClassId(p.classroom_id);
      setPlanLessonId(p.lesson_id);
      setPlanDuration(p.duration_minutes);
      setObjectives(p.objectives.length > 0 ? p.objectives : ['']);
      setPreparation(p.content.preparation || '');
      setConclusion(p.content.conclusion || '');
      setActivities(p.content.activities || []);
      setPlanRevision(p.revision);
      setSelectedDocIds([]);
      setSaveNote('');
      setHasUnsavedChanges(false);
      setSaveConflict(false);
      setSaveStatus('clean');
      setSaveMessage(`Đã nạp bản nháp phiên bản v${p.revision}`);
      setActiveTab('editor');
      setWizardStep(0);
    } catch (err: any) {
      setSaveStatus('error');
      setSaveMessage(err.message || 'Lỗi khi tải chi tiết giáo án');
      setPlansError(err.message || 'Lỗi khi tải chi tiết giáo án');
    }
  };

  // Khởi tạo tạo mới
  const initNewPlan = () => {
    if (activeTab !== 'list' && !requestNavigation()) return;
    setEditingPlanId(null);
    setPlanTitle('');
    setPlanClassId(school.activeClassId || school.classes[0]?.id || '');
    setPlanLessonId(lessonsData.data?.[0]?.id || '');
    setPlanDuration(45);
    setObjectives(['Nêu được các nội dung và sự kiện chính của bài học.']);
    setPreparation('Phiếu học tập, tư liệu lịch sử, máy chiếu.');
    setConclusion('Củng cố kiến thức trọng tâm và giao nhiệm vụ tìm hiểu tiếp theo.');
    setActivities([
      {
        id: 'hd_khoi_dong',
        title: 'Hoạt động khởi động: Đố vui lịch sử',
        duration_minutes: 5,
        teacher_activity: 'Trình chiếu hình ảnh gợi mở và đặt câu hỏi định hướng.',
        student_activity: 'Quan sát và thảo luận nhanh theo cặp.',
        assessment: 'Đánh giá tinh thần tích cực của học sinh.',
      },
      {
        id: 'hd_kham_pha',
        title: 'Hoạt động hình thành kiến thức: Tìm hiểu sự kiện trọng tâm',
        duration_minutes: 25,
        teacher_activity: 'Hướng dẫn đọc tư liệu và phát phiếu học tập cho các nhóm.',
        student_activity: 'Làm việc nhóm, ghi nhận các mốc sự kiện chính vào bảng tổng hợp.',
        assessment: 'Kiểm tra sản phẩm phiếu học tập của đại diện nhóm.',
      },
      {
        id: 'hd_luyen_tap',
        title: 'Hoạt động luyện tập & củng cố',
        duration_minutes: 15,
        teacher_activity: 'Đặt câu hỏi trắc nghiệm nhanh để kiểm tra mức độ nắm bài.',
        student_activity: 'Học sinh xung phong trả lời và giải thích lý do chọn phương án.',
        assessment: 'Chấm điểm nhanh câu trả lời.',
      },
    ]);
    setPlanRevision(1);
    setSaveNote('');
    setSelectedDocIds([]);
    setHasUnsavedChanges(true);
    setSaveConflict(false);
    markDirty();
    setSaveMessage('Bản nháp mới sẵn sàng để soạn.');
    setWizardStep(0);
    setActiveTab('editor');
  };

  // Tính tổng thời lượng các hoạt động
  const totalActivityDuration = useMemo(() => {
    return activities.reduce((sum, a) => sum + (Number(a.duration_minutes) || 0), 0);
  }, [activities]);

  const isDurationOver = totalActivityDuration > planDuration;

  // Xử lý lưu bản nháp
  const handleSaveDraft = async () => {
    // Validate
    if (!planTitle.trim()) {
      setSaveStatus('error');
      setSaveMessage('Vui lòng nhập tiêu đề giáo án.');
      setWizardStep(0);
      return;
    }
    if (!planClassId) {
      setSaveStatus('error');
      setSaveMessage('Vui lòng chọn lớp học.');
      setWizardStep(0);
      return;
    }
    if (!planLessonId) {
      setSaveStatus('error');
      setSaveMessage('Vui lòng chọn bài học.');
      setWizardStep(0);
      return;
    }
    const cleanObjectives = objectives.map((o) => o.trim()).filter(Boolean);
    if (cleanObjectives.length === 0) {
      setSaveStatus('error');
      setSaveMessage('Vui lòng nhập ít nhất một mục tiêu bài học.');
      setWizardStep(2);
      return;
    }

    if (isDurationOver) {
      setSaveStatus('error');
      setSaveMessage(
        `Tổng thời lượng các hoạt động (${totalActivityDuration} phút) vượt quá thời lượng bài dạy (${planDuration} phút).`
      );
      setWizardStep(3);
      return;
    }

    const contentPayload: LessonPlanContent = {
      schema_version: 1,
      preparation: preparation.trim(),
      activities: activities.map((a, i) => ({
        id: a.id.trim() || `hd_${i + 1}`,
        title: a.title.trim() || `Hoạt động ${i + 1}`,
        duration_minutes: Math.max(1, Number(a.duration_minutes) || 5),
        teacher_activity: a.teacher_activity?.trim() || '',
        student_activity: a.student_activity?.trim() || '',
        assessment: a.assessment?.trim() || '',
      })),
      conclusion: conclusion.trim(),
    };

    try {
      setSaveStatus('saving');
      setSaveConflict(false);
      setSaveMessage('Đang lưu bản nháp vào hệ thống...');

      if (editingPlanId) {
        // Cập nhật với revision
        const res = await lessonPlansApi.update(editingPlanId, {
          revision: planRevision,
          title: planTitle.trim(),
          lesson_id: planLessonId,
          objectives: cleanObjectives,
          duration_minutes: planDuration,
          content: contentPayload,
          note: saveNote.trim() || undefined,
        });
        setPlanRevision(res.revision);
        setHasUnsavedChanges(false);
        setSaveStatus('clean');
        setSaveMessage(`Đã lưu thành công bản nháp (Phiên bản v${res.revision}) lúc ${new Date().toLocaleTimeString('vi-VN')}`);
        setSaveNote('');
      } else {
        // Tạo mới
        const res = await lessonPlansApi.create({
          classroom_id: planClassId,
          lesson_id: planLessonId,
          title: planTitle.trim(),
          objectives: cleanObjectives,
          duration_minutes: planDuration,
          content: contentPayload,
        });
        setEditingPlanId(res.id);
        setPlanRevision(res.revision);
        setHasUnsavedChanges(false);
        setSaveStatus('clean');
        setSaveMessage(`Đã tạo giáo án mới (Phiên bản v${res.revision}) lúc ${new Date().toLocaleTimeString('vi-VN')}`);
      }
    } catch (err: any) {
      setSaveStatus('error');
      if (err.status === 409) {
        setSaveConflict(true);
        setSaveMessage(
          'Xung đột phiên bản: Giáo án đã được chỉnh sửa ở nơi khác. Thầy/Cô vui lòng tải lại phiên bản mới nhất.'
        );
      } else {
        setSaveMessage(err.message || 'Không thể lưu giáo án. Vui lòng thử lại.');
      }
    }
  };

  // Mở lịch sử phiên bản
  const openVersions = async (planId: string) => {
    try {
      setVersionPlanId(planId);
      setShowVersionModal(true);
      setLoadingVersions(true);
      setSelectedVersionSnapshot(null);
      const [res, current] = await Promise.all([lessonPlansApi.listVersions(planId), lessonPlansApi.get(planId)]);
      setVersionPlanRevision(current.revision);
      setVersions(res.items);
      setVersionTotal(res.total);
    } catch (err: any) {
      alert(err.message || 'Không thể tải lịch sử phiên bản');
    } finally {
      setLoadingVersions(false);
    }
  };

  // Xem snapshot của một phiên bản
  const viewVersionSnapshot = async (version: number) => {
    if (!versionPlanId) return;
    try {
      const v = await lessonPlansApi.getVersion(versionPlanId, version);
      setSelectedVersionSnapshot(v.snapshot);
    } catch (err: any) {
      alert(err.message || 'Không thể nạp nội dung phiên bản');
    }
  };

  // Khôi phục phiên bản
  const restoreVersion = async (version: number) => {
    if (!versionPlanId) return;
    const confirmed = window.confirm(
      `Thầy/Cô có chắc chắn muốn khôi phục giáo án về phiên bản v${version}? Một bản ghi khôi phục mới sẽ được tạo.${hasUnsavedChanges && activeTab === 'editor' ? ' Thay đổi chưa lưu trong trình soạn thảo sẽ bị thay thế.' : ''}`
    );
    if (!confirmed) return;

    try {
      const res = await lessonPlansApi.restoreVersion(versionPlanId, version, {
        revision: versionPlanRevision,
        note: `Khôi phục từ phiên bản v${version}`,
      });
      alert(`Đã khôi phục thành công! Phiên bản hiện tại là v${res.revision}.`);
      setShowVersionModal(false);
      // Nạp lại dữ liệu
      loadPlanForEdit(res.id);
    } catch (err: any) {
      alert(err.message || 'Không thể khôi phục phiên bản');
    }
  };

  // Map ID lớp và bài học sang tên
  const getClassName = (cid: string) => {
    const c = school.classes.find((x) => x.id === cid);
    return c ? `${c.name} (${c.school_year})` : cid.slice(0, 8);
  };

  const getLessonName = (lid: string) => {
    const l = lessonsData.data?.find((x) => x.id === lid);
    return l ? l.title : lid.slice(0, 8);
  };

  const visiblePlans = plans.filter((p) => {
    const matchClass = !filterClassId || p.classroom_id === filterClassId;
    const matchSearch =
      !searchTitle.trim() ||
      p.title.toLowerCase().includes(searchTitle.trim().toLowerCase());
    return matchClass && matchSearch;
  });

  return (
    <WorkflowFrame role="TEACHER" title="Bài giảng & Kế hoạch dạy học" onNavigate={onNavigate}>
      <div className="lesson-plans-container">
        {/* Thanh chuyển tab phân hệ Bài giảng */}
        <nav className="plans-nav-tabs" aria-label="Phân hệ bài giảng">
          <button
            type="button"
            className={`plans-nav-tab ${activeTab === 'list' ? 'is-active' : ''}`}
            onClick={() => switchTab('list')}
          >
            📋 Danh sách giáo án
          </button>
          <button
            type="button"
            className={`plans-nav-tab ${activeTab === 'editor' ? 'is-active' : ''}`}
            onClick={() => {
              if (!editingPlanId && activeTab !== 'editor') {
                initNewPlan();
              } else {
                switchTab('editor');
              }
            }}
          >
            ✏️ {editingPlanId ? 'Chỉnh sửa giáo án' : 'Soạn giáo án mới'}
          </button>
          <button
            type="button"
            className={`plans-nav-tab ${activeTab === 'slides' ? 'is-active' : ''}`}
            onClick={() => switchTab('slides')}
          >
            📽️ Soạn slide
          </button>
          <button
            type="button"
            className={`plans-nav-tab ${activeTab === 'presentation' ? 'is-active' : ''}`}
            onClick={() => switchTab('presentation')}
          >
            📊 Trình chiếu & Xuất PowerPoint
          </button>
        </nav>

        {(activeTab==='slides'||activeTab==='presentation')&&<SlideStudioPage
          embedded mode={activeTab==='presentation'?'present':'edit'} lessonPlanId={studioPlanId}
          onLessonPlanChange={setStudioPlanId} onModeChange={mode=>switchTab(mode==='present'?'presentation':'slides')}
          onNavigate={onNavigate}/>}

        {/* Tab 1: Danh sách giáo án */}
        {activeTab === 'list' && (
          <div className="plans-list-view">
            <div className="plans-toolbar">
              <div className="plans-filters">
                <label>
                  Lớp học:
                  <select
                    value={filterClassId}
                    onChange={(e) => {setFilterClassId(e.target.value);setPage(0);}}
                  >
                    <option value="">Tất cả các lớp phụ trách</option>
                    {school.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.name} ({c.school_year})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tìm kiếm:
                  <input
                    type="search"
                    placeholder="Gõ tên giáo án..."
                    value={searchTitle}
                    onChange={(e) => {setSearchTitle(e.target.value);setPage(0);}}
                  />
                </label>
              </div>
              <button
                type="button"
                className="today-btn-primary"
                onClick={initNewPlan}
              >
                + Soạn giáo án mới
              </button>
            </div>

            {loadingPlans && <p role="status">Đang tải danh sách giáo án...</p>}
            {plansError && <p role="alert">{plansError} <button type="button" disabled={loadingPlans} onClick={fetchPlans}>Thử lại tải giáo án</button></p>}

            {!loadingPlans && !plansError && visiblePlans.length === 0 && (
              <div className="roadmap-placeholder" style={{ marginTop: '20px' }}>
                <h3>Chưa có giáo án nào</h3>
                <p>
                  Chọn <strong>Soạn giáo án mới</strong> để bắt đầu.
                </p>
                <button
                  type="button"
                  className="today-btn-primary"
                  onClick={initNewPlan}
                >
                  Bắt đầu soạn bài ngay
                </button>
              </div>
            )}

            {!loadingPlans && visiblePlans.length > 0 && (
              <div className="plans-table-wrap" style={{ marginTop: '16px' }}>
                <table className="plans-table">
                  <thead>
                    <tr>
                      <th scope="col">Tên kế hoạch bài dạy</th>
                      <th scope="col">Lớp học</th>
                      <th scope="col">Bài học SGK</th>
                      <th scope="col">Thời lượng</th>
                      <th scope="col">Phiên bản</th>
                      <th scope="col">Cập nhật</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePlans.map((plan) => (
                      <tr key={plan.id}>
                        <td className="plan-title-cell">{plan.title}</td>
                        <td>{getClassName(plan.classroom_id)}</td>
                        <td>{getLessonName(plan.lesson_id)}</td>
                        <td>{plan.duration_minutes} phút</td>
                        <td>
                          <strong>v{plan.revision}</strong>
                        </td>
                        <td>
                          {new Date(plan.updated_at).toLocaleDateString('vi-VN')}
                        </td>
                        <td>
                          <span className="plan-badge-draft">Bản nháp</span>
                        </td>
                        <td>
                          <div className="plan-actions">
                            <button
                              type="button"
                              className="today-btn-secondary today-btn-small"
                              onClick={() => loadPlanForEdit(plan.id)}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="today-btn-secondary today-btn-small"
                              onClick={() => openVersions(plan.id)}
                            >
                              Lịch sử ({plan.revision})
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="plan-actions" aria-label="Phân trang giáo án"><button disabled={loadingPlans || page===0} onClick={()=>setPage(page-1)}>Trang trước</button><span>Trang {page+1}/{Math.max(1,Math.ceil(total/20))} · {total} giáo án</span><button disabled={loadingPlans || (page+1)*20>=total} onClick={()=>setPage(page+1)}>Trang sau</button></div>
          </div>
        )}

        {/* Tab 2: Trình soạn giáo án 5 bước */}
        {activeTab === 'editor' && (
          <fieldset className="editor-wizard" disabled={saveStatus === 'saving'} aria-label="Trình soạn giáo án">
            <LessonPlanAiPanel classroomId={planClassId} lessonId={planLessonId} objectives={objectives} duration={planDuration} documentIds={selectedDocIds} onApply={c=>{setPreparation(c.preparation);setActivities(c.activities);setConclusion(c.conclusion);markDirty();}}/>
            {/* Thanh trạng thái lưu */}
            <div className="save-status-bar">
              <div
                className={`save-status-badge save-status--${saveStatus}`}
                role="status"
              >
                {saveStatus === 'saving' && '⏳ '}
                {saveStatus === 'clean' && '✅ '}
                {saveStatus === 'dirty' && '✏️ '}
                {saveStatus === 'error' && '❌ '}
                {saveMessage || (editingPlanId ? `Phiên bản v${planRevision}` : 'Bản nháp mới')}
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="today-btn-secondary today-btn-small"
                  onClick={() => switchTab('list')}
                >
                  Quay lại danh sách
                </button>
                {saveConflict && editingPlanId && <button type="button" onClick={() => {
                  if (requestNavigation()) void loadPlanForEdit(editingPlanId);
                }}>Tải lại bản mới nhất</button>}
                <button
                  type="button"
                  className="today-btn-primary today-btn-small"
                  disabled={saveStatus === 'saving'}
                  onClick={handleSaveDraft}
                >
                  💾 Lưu bản nháp
                </button>
              </div>
            </div>

            {/* Các bước quy trình */}
            <div className="wizard-steps" role="tablist" aria-label="Các bước soạn giáo án">
              {[
                '1. Chọn lớp & bài học',
                '2. Chọn nguồn tham khảo',
                '3. Kế hoạch & Mục tiêu',
                '4. Hoạt động dạy học',
                '5. Xem trước & Sử dụng',
              ].map((stepName, idx) => (
                <button
                  key={stepName}
                  type="button"
                  role="tab"
                  aria-selected={wizardStep === idx}
                  className={`wizard-step-btn ${wizardStep === idx ? 'is-active' : ''}`}
                  onClick={() => setWizardStep(idx)}
                  disabled={idx === 4 && isDurationOver}
                >
                  {stepName}
                </button>
              ))}
            </div>

            {/* Bước 1: Chọn lớp & bài học */}
            {wizardStep === 0 && (
              <div className="wizard-panel">
                <h3>Bước 1: Chọn lớp và bài học</h3>
                <p style={{ color: 'var(--studio-muted)' }}>
                  Chọn lớp và bài học.
                </p>

                <div className="form-group">
                  <label htmlFor="plan-class">Lớp học phụ trách *</label>
                  <select
                    id="plan-class"
                    disabled={Boolean(editingPlanId)}
                    value={planClassId}
                    onChange={(e) => {
                      setPlanClassId(e.target.value);
                      markDirty();
                    }}
                    required
                  >
                    <option value="">-- Chọn lớp học --</option>
                    {school.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.name} · Khối {c.grade} ({c.school_year})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="plan-lesson">Bài học theo phân phối chương trình *</label>
                  <select
                    id="plan-lesson"
                    value={planLessonId}
                    onChange={(e) => {
                      setPlanLessonId(e.target.value);
                      markDirty();
                    }}
                    required
                  >
                    <option value="">-- Chọn bài học --</option>
                    {lessonsData.data?.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="plan-title">Tên giáo án *</label>
                  <input
                    id="plan-title"
                    type="text"
                    maxLength={200}
                    placeholder="Ví dụ: Kế hoạch bài dạy: Chiến thắng Điện Biên Phủ 1954"
                    value={planTitle}
                    onChange={(e) => {
                      setPlanTitle(e.target.value);
                      markDirty();
                    }}
                    required
                  />
                  <small>Độ dài 1–200 ký tự.</small>
                </div>

                <div className="form-group">
                  <label htmlFor="plan-duration">Thời lượng giảng dạy (phút) *</label>
                  <input
                    id="plan-duration"
                    type="number"
                    min={1}
                    max={600}
                    value={planDuration}
                    onChange={(e) => {
                      setPlanDuration(Math.max(1, Math.min(600, Number(e.target.value) || 45)));
                      markDirty();
                    }}
                    required
                  />
                  <small>1 tiết: 45 phút.</small>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                  <button
                    type="button"
                    className="today-btn-primary"
                    onClick={() => setWizardStep(1)}
                  >
                    Tiếp tục: Chọn nguồn tham khảo →
                  </button>
                </div>
              </div>
            )}

            {/* Bước 2: Chọn nguồn tham khảo */}
            {wizardStep === 1 && (
              <div className="wizard-panel">
                <h3>Bước 2: Chọn tài liệu và học liệu tham khảo</h3>
                <p style={{ color: 'var(--studio-muted)' }}>
                  Chọn tài liệu để tham khảo khi soạn.
                </p>

                <Load {...docsData} />

                {docsData.data && docsData.data.length > 0 ? (
                  <div className="plans-table-wrap">
                    <table className="plans-table">
                      <thead>
                        <tr>
                          <th scope="col">Chọn</th>
                          <th scope="col">Tên tài liệu tham khảo</th>
                          <th scope="col">Khối</th>
                          <th scope="col">Bộ sách</th>
                          <th scope="col">Trạng thái nguồn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {docsData.data.map((doc) => {
                          const isChecked = selectedDocIds.includes(doc.id);
                          return (
                            <tr key={doc.id}>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={`Chọn nguồn ${doc.title}`}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedDocIds([...selectedDocIds, doc.id]);
                                    } else {
                                      setSelectedDocIds(selectedDocIds.filter((id) => id !== doc.id));
                                    }
                                  }}
                                />
                              </td>
                              <td>{doc.title}</td>
                              <td>Lớp {doc.grade}</td>
                              <td>{doc.textbook || 'Bộ GD&ĐT'}</td>
                              <td>
                                <span className="plan-badge-draft">{doc.status}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>Chưa có tài liệu. Bạn vẫn có thể soạn giáo án.</p>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px' }}>
                  <button
                    type="button"
                    className="today-btn-secondary"
                    onClick={() => setWizardStep(0)}
                  >
                    ← Quay lại bước 1
                  </button>
                  <button
                    type="button"
                    className="today-btn-primary"
                    onClick={() => setWizardStep(2)}
                  >
                    Tiếp tục: Kế hoạch & Mục tiêu →
                  </button>
                </div>
              </div>
            )}

            {/* Bước 3: Kế hoạch & Mục tiêu */}
            {wizardStep === 2 && (
              <div className="wizard-panel">
                <h3>Bước 3: Mục tiêu học tập & Kế hoạch bài dạy</h3>
                <p style={{ color: 'var(--studio-muted)' }}>
                  Nhập mục tiêu và nội dung chuẩn bị.
                </p>

                <div className="form-group">
                  <label>Mục tiêu bài dạy (Tối thiểu 1 mục tiêu) *</label>
                  <div className="objectives-list">
                    {objectives.map((obj, i) => (
                      <div key={i} className="objective-item">
                        <span>{i + 1}.</span>
                        <input
                          type="text"
                          maxLength={2000}
                          aria-label={`Mục tiêu ${i+1}`}
                          placeholder={`Mục tiêu ${i + 1} (Ví dụ: Trình bày được bối cảnh lịch sử của chiến dịch)`}
                          value={obj}
                          onChange={(e) => {
                            const next = [...objectives];
                            next[i] = e.target.value;
                            setObjectives(next);
                            markDirty();
                          }}
                        />
                        {objectives.length > 1 && (
                          <button
                            type="button"
                            className="btn-remove"
                            onClick={() => {
                              setObjectives(objectives.filter((_, idx) => idx !== i));
                              markDirty();
                            }}
                            title="Xóa mục tiêu này"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    ))}
                    {objectives.length < 50 && (
                      <button
                        type="button"
                        className="btn-add"
                        onClick={() => {
                          setObjectives([...objectives, '']);
                          markDirty();
                        }}
                      >
                        + Thêm mục tiêu
                      </button>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="plan-prep">Chuẩn bị của giáo viên & học sinh</label>
                  <textarea
                    id="plan-prep"
                    maxLength={20000}
                    placeholder="Thiết bị dạy học, phiếu bài tập, bản đồ, tranh ảnh tư liệu..."
                    value={preparation}
                    onChange={(e) => {
                      setPreparation(e.target.value);
                      markDirty();
                    }}
                  />
                  <small>Tối đa 20.000 ký tự.</small>
                </div>

                <div className="form-group">
                  <label htmlFor="plan-conclusion">Củng cố & Hướng dẫn tự học</label>
                  <textarea
                    id="plan-conclusion"
                    maxLength={20000}
                    placeholder="Tổng kết bài học, câu hỏi vận dụng, bài tập về nhà..."
                    value={conclusion}
                    onChange={(e) => {
                      setConclusion(e.target.value);
                      markDirty();
                    }}
                  />
                  <small>Tối đa 20.000 ký tự.</small>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px' }}>
                  <button
                    type="button"
                    className="today-btn-secondary"
                    onClick={() => setWizardStep(1)}
                  >
                    ← Quay lại bước 2
                  </button>
                  <button
                    type="button"
                    className="today-btn-primary"
                    onClick={() => setWizardStep(3)}
                  >
                    Tiếp tục: Hoạt động dạy học →
                  </button>
                </div>
              </div>
            )}

            {/* Bước 4: Hoạt động dạy học */}
            {wizardStep === 3 && (
              <div className="wizard-panel">
                <h3>Bước 4: Thiết kế các hoạt động dạy học</h3>
                <p style={{ color: 'var(--studio-muted)' }}>
                  Phân bổ thời gian cho từng hoạt động.
                </p>

                {/* Đo thời lượng */}
                <div className={`duration-meter ${isDurationOver ? 'is-over' : ''}`} role={isDurationOver ? 'alert' : 'status'}>
                  <span>
                    Tổng thời lượng hoạt động: <strong>{totalActivityDuration} phút</strong> / {planDuration} phút bài dạy
                  </span>
                  {isDurationOver && (
                    <span>⚠️ Đang vượt quá thời lượng bài dạy! Hãy điều chỉnh lại số phút.</span>
                  )}
                </div>

                <div className="activities-container">
                  {activities.map((act, idx) => (
                    <div key={act.id || idx} className="activity-card">
                      <div className="activity-card__header">
                        <span className="activity-card__title">
                          Hoạt động {idx + 1}: {act.title}
                        </span>
                        <button
                          type="button"
                          className="btn-remove"
                          onClick={() => {
                            setActivities(activities.filter((_, i) => i !== idx));
                            markDirty();
                          }}
                        >
                          Xóa hoạt động
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: '12px' }}>
                        <div className="form-group">
                          <label htmlFor={`activity-${act.id}-title`}>Tên hoạt động *</label>
                          <input id={`activity-${act.id}-title`}
                            type="text"
                            maxLength={200}
                            value={act.title}
                            onChange={(e) => {
                              const next = [...activities];
                              next[idx].title = e.target.value;
                              setActivities(next);
                              markDirty();
                            }}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor={`activity-${act.id}-duration`}>Thời lượng (phút) *</label>
                          <input id={`activity-${act.id}-duration`}
                            type="number"
                            min={1}
                            max={600}
                            value={act.duration_minutes}
                            onChange={(e) => {
                              const next = [...activities];
                              next[idx].duration_minutes = Math.max(1, Number(e.target.value) || 1);
                              setActivities(next);
                              markDirty();
                            }}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label htmlFor={`activity-${act.id}-teacher`}>Hoạt động của Giáo viên</label>
                        <textarea id={`activity-${act.id}-teacher`}
                          maxLength={20000}
                          placeholder="Giao nhiệm vụ, hướng dẫn học sinh tìm hiểu..."
                          value={act.teacher_activity || ''}
                          onChange={(e) => {
                            const next = [...activities];
                            next[idx].teacher_activity = e.target.value;
                            setActivities(next);
                            markDirty();
                          }}
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor={`activity-${act.id}-student`}>Hoạt động của Học sinh</label>
                        <textarea id={`activity-${act.id}-student`}
                          maxLength={20000}
                          placeholder="Thảo luận, ghi chép, trả lời câu hỏi..."
                          value={act.student_activity || ''}
                          onChange={(e) => {
                            const next = [...activities];
                            next[idx].student_activity = e.target.value;
                            setActivities(next);
                            markDirty();
                          }}
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor={`activity-${act.id}-assessment`}>Phương pháp / Công cụ đánh giá</label>
                        <input id={`activity-${act.id}-assessment`}
                          type="text"
                          maxLength={10000}
                          placeholder="Quan sát, phiếu đánh giá, câu hỏi trắc nghiệm..."
                          value={act.assessment || ''}
                          onChange={(e) => {
                            const next = [...activities];
                            next[idx].assessment = e.target.value;
                            setActivities(next);
                            markDirty();
                          }}
                        />
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="btn-add"
                    onClick={() => {
                      const newId = `hd_${Date.now()}`;
                      setActivities([
                        ...activities,
                        {
                          id: newId,
                          title: `Hoạt động ${activities.length + 1}`,
                          duration_minutes: 10,
                          teacher_activity: '',
                          student_activity: '',
                          assessment: '',
                        },
                      ]);
                      markDirty();
                    }}
                  >
                    + Thêm hoạt động học tập mới
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px' }}>
                  <button
                    type="button"
                    className="today-btn-secondary"
                    onClick={() => setWizardStep(2)}
                  >
                    ← Quay lại bước 3
                  </button>
                  <button
                    type="button"
                    className="today-btn-primary"
                    onClick={() => setWizardStep(4)}
                    disabled={isDurationOver}
                  >
                    Tiếp tục: Xem trước & Lưu →
                  </button>
                </div>
              </div>
            )}

            {/* Bước 5: Xem trước & Lưu */}
            {wizardStep === 4 && (
              <div className="wizard-panel">
                <h3>Bước 5: Xem trước & Lưu kế hoạch bài dạy</h3>

                <div
                  style={{
                    background: '#fffdfa',
                    border: '1.5px solid #d5ccbc',
                    borderRadius: '8px',
                    padding: '24px',
                  }}
                >
                  <h2 style={{ color: 'var(--studio-red)', marginTop: 0 }}>
                    {planTitle || 'Chưa đặt tiêu đề'}
                  </h2>
                  <div className="plans-table-wrap" role="region" aria-label="Thông tin giáo án" tabIndex={0}>
                    <table className="plans-table plan-summary-table"><tbody>
                      <tr><th scope="row">Lớp</th><td>{getClassName(planClassId)}</td></tr>
                      <tr><th scope="row">Bài học</th><td>{getLessonName(planLessonId)}</td></tr>
                      <tr><th scope="row">Thời lượng</th><td>{planDuration} phút</td></tr>
                    </tbody></table>
                  </div>

                  <hr style={{ border: 'none', borderTop: '1px solid #e7e0d3', margin: '16px 0' }} />

                  <h4>I. Mục tiêu bài dạy</h4>
                  <ul>
                    {objectives.filter(Boolean).map((o, idx) => (
                      <li key={idx}>{o}</li>
                    ))}
                  </ul>

                  <h4>II. Thiết bị dạy học và học liệu</h4>
                  <p>{preparation || 'Chưa có ghi chú chuẩn bị.'}</p>

                  <h4>III. Tiến trình dạy học ({activities.length} hoạt động · {totalActivityDuration} phút)</h4>
                  <div className="plans-table-wrap" role="region" aria-label="Tiến trình dạy học" tabIndex={0}>
                    <table className="plans-table plan-activities-table">
                      <thead><tr><th scope="col">Hoạt động</th><th scope="col">Phút</th><th scope="col">Giáo viên</th><th scope="col">Học sinh</th><th scope="col">Đánh giá</th></tr></thead>
                      <tbody>{activities.map((activity, index) => <tr key={activity.id || index}>
                        <th scope="row">{index + 1}. {activity.title}</th>
                        <td>{activity.duration_minutes}</td>
                        <td>{activity.teacher_activity || '—'}</td>
                        <td>{activity.student_activity || '—'}</td>
                        <td>{activity.assessment || '—'}</td>
                      </tr>)}{!activities.length && <tr><td colSpan={5}>Chưa có hoạt động.</td></tr>}</tbody>
                    </table>
                  </div>

                  <h4>IV. Củng cố và dặn dò</h4>
                  <p>{conclusion || 'Chưa có hướng dẫn củng cố.'}</p>
                </div>

                {editingPlanId && (
                  <div className="form-group" style={{ marginTop: '14px' }}>
                    <label htmlFor="save-note">Ghi chú phiên bản (tùy chọn)</label>
                    <input
                      id="save-note"
                      type="text"
                      maxLength={500}
                      placeholder="Ví dụ: Cập nhật thời lượng hoạt động khởi động"
                      value={saveNote}
                      onChange={(e) => {setSaveNote(e.target.value); markDirty();}}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px' }}>
                  <button
                    type="button"
                    className="today-btn-secondary"
                    onClick={() => setWizardStep(3)}
                  >
                    ← Quay lại bước 4
                  </button>
                  <button
                    type="button"
                    className="today-btn-primary"
                    disabled={saveStatus === 'saving' || isDurationOver}
                    onClick={handleSaveDraft}
                  >
                    💾 Lưu bản nháp vào hệ thống
                  </button>
                </div>
              </div>
            )}
          </fieldset>
        )}

        {/* Modal Lịch sử phiên bản */}
        {showVersionModal && (
          <dialog ref={versionDialog} className="lesson-plan-versions-dialog" aria-labelledby="lesson-plan-versions-title"
            onCancel={() => setShowVersionModal(false)}
            onClick={event => {if (event.target === event.currentTarget) setShowVersionModal(false);}}>
            <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 id="lesson-plan-versions-title">Lịch sử phiên bản giáo án</h3>
                <button
                  type="button"
                  className="today-btn-secondary today-btn-small"
                  onClick={() => setShowVersionModal(false)}
                >
                  Đóng
                </button>
              </div>

              {loadingVersions && <p role="status">Đang nạp lịch sử phiên bản...</p>}

              {!loadingVersions && versions.length === 0 && (
                <p>Không có bản ghi phiên bản nào.</p>
              )}

              {!loadingVersions && versions.length > 0 && (
                <div className="plans-table-wrap">
                  <table className="plans-table">
                    <thead>
                      <tr>
                        <th>Phiên bản</th>
                        <th>Hành động</th>
                        <th>Ghi chú</th>
                        <th>Thời gian</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {versions.map((ver) => (
                        <tr key={ver.id}>
                          <td>
                            <strong>v{ver.version}</strong>
                          </td>
                          <td>
                            {ver.action === 'CREATED' && 'Tạo mới'}
                            {ver.action === 'UPDATED' && 'Cập nhật'}
                            {ver.action === 'RESTORED' && `Khôi phục từ v${ver.restored_from_version}`}
                          </td>
                          <td>{ver.note || '—'}</td>
                          <td>{new Date(ver.created_at).toLocaleString('vi-VN')}</td>
                          <td>
                            <div className="plan-actions">
                              <button
                                type="button"
                                className="today-btn-secondary today-btn-small"
                                onClick={() => viewVersionSnapshot(ver.version)}
                              >
                                Xem
                              </button>
                              <button
                                type="button"
                                className="today-btn-secondary today-btn-small"
                                onClick={() => restoreVersion(ver.version)}
                              >
                                Khôi phục
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {versions.length<versionTotal&&<button disabled={loadingVersions} onClick={async()=>{if(!versionPlanId)return;setLoadingVersions(true);try{const result=await lessonPlansApi.listVersions(versionPlanId,{offset:versions.length});setVersions(v=>[...v,...result.items]);setVersionTotal(result.total);}catch(e:any){alert(e.message);}finally{setLoadingVersions(false);}}}>Xem thêm phiên bản</button>}
              {/* Chi tiết snapshot nếu đang chọn */}
              {selectedVersionSnapshot && (
                <div
                  style={{
                    background: '#fff',
                    border: '1px solid #d5ccbc',
                    borderRadius: '8px',
                    padding: '16px',
                    marginTop: '12px',
                  }}
                >
                  <h4 style={{ color: 'var(--studio-red)', marginTop: 0 }}>
                    {selectedVersionSnapshot.title}
                  </h4>
                  <div className="plans-table-wrap"><table className="plans-table plan-summary-table"><tbody>
                    <tr><th scope="row">Thời lượng</th><td>{selectedVersionSnapshot.duration_minutes} phút</td></tr>
                    <tr><th scope="row">Mục tiêu</th><td>{selectedVersionSnapshot.objectives?.join('; ')}</td></tr>
                    <tr><th scope="row">Hoạt động</th><td>{selectedVersionSnapshot.content?.activities?.length || 0}</td></tr><tr><th>Chuẩn bị</th><td style={{whiteSpace:'pre-wrap'}}>{selectedVersionSnapshot.content?.preparation}</td></tr><tr><th>Củng cố</th><td style={{whiteSpace:'pre-wrap'}}>{selectedVersionSnapshot.content?.conclusion}</td></tr>
                  </tbody></table></div>
                  {selectedVersionSnapshot.content?.activities?.map((a:LessonPlanActivity)=><section key={a.id}><h4>{a.title} · {a.duration_minutes} phút</h4><p style={{whiteSpace:'pre-wrap'}}>Giáo viên: {a.teacher_activity}</p><p style={{whiteSpace:'pre-wrap'}}>Học sinh: {a.student_activity}</p><p>Đánh giá: {a.assessment}</p></section>)}
                </div>
              )}
            </div>
          </dialog>
        )}
      </div>
    </WorkflowFrame>
  );
}
