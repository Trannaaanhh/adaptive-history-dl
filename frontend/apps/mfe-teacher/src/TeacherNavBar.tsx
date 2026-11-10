import { useState } from 'react';
import {roleMenus} from '../../shell/src/components/HistoryChrome';
import NotificationBell from '../../shell/src/components/NotificationBell';
import navDetail from './assets/nav-detail.svg';
import './css/TeacherNavBar.css';

export type TeacherMainTab = 'today' | 'lesson-plans' | 'materials' | 'classes' | 'results' | 'assignments' | 'shared-drafts' | 'assistant-chat' | 'advanced';

export type TeacherNavTab =
  | TeacherMainTab
  | 'home'
  | 'dashboard'
  | 'report'
  | 'reports'
  | 'drag'
  | 'classes'
  | 'dag'
  | 'assignments'
  | 'questions'
  | 'bank'
  | 'ai-assistant'
  | 'media'
  | 'shared-drafts'
  | 'campaign-editor';

interface TeacherNavBarProps {
  activeTab: string;
  onNavigate?: (tab: string) => void;
}

const teacherNavItems = roleMenus.TEACHER as Array<[string, TeacherMainTab]>;

export function normalizeTeacherTab(tab: string): TeacherMainTab {
  const map: Record<string, TeacherMainTab> = {
    today: 'today',
    home: 'today',
    dashboard: 'today',
    'hom-nay': 'today',

    'lesson-plans': 'lesson-plans',
    plans: 'lesson-plans',
    'bai-giang': 'lesson-plans',
    'giao-an': 'lesson-plans',

    materials: 'materials',
    'ai-assistant': 'materials',
    media: 'materials',
    library: 'materials',
    'tu-lieu': 'materials',
    bank: 'materials',
    questions: 'materials',
    'question-bank': 'materials',
    'cau-hoi': 'materials',
    dag: 'materials',
    drag: 'materials',
    editor: 'materials',
    curriculum: 'materials',
    'knowledge-graph': 'materials',
    'su-kien': 'materials',
    'cay-su-kien': 'materials',
    'shared-drafts': 'shared-drafts',
    'campaign-editor': 'materials',
    advanced: 'advanced',
    'hoc-lieu': 'materials',

    classes: 'classes',
    classrooms: 'classes',
    assignments: 'assignments',
    assign: 'assignments',
    'lop-hoc': 'classes',

    'assistant-chat': 'assistant-chat',
    'voice-assistant': 'assistant-chat',
    results: 'results',
    reports: 'results',
    report: 'results',
    overview: 'results',
    heatmap: 'results',
    'bao-cao': 'results',
    'tong-quan': 'results',
    'ket-qua': 'results',
  };

  return map[tab] || 'today';
}

export default function TeacherNavBar({ activeTab, onNavigate }: TeacherNavBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const normalizedActive = normalizeTeacherTab(activeTab);

  const handleClick = (tab: TeacherMainTab) => {
    setMenuOpen(false);
    onNavigate?.(tab);
  };

  return (
    <nav
      className={`history-nav history-nav--teacher ${menuOpen ? 'is-open' : ''}`}
      aria-label="Điều hướng chính giáo viên"
    >
      <button
        type="button"
        className="history-nav__toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
      >
        <span>Điều hướng Cổng Giáo viên</span>
      </button>

      <div className="history-nav__items">
        {teacherNavItems.map(([label, tab]) => {
          const isActive = tab === normalizedActive;
          return (
            <button
              key={tab}
              type="button"
              className={`history-nav__item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleClick(tab)}
            >
              {isActive && <img src={navDetail} alt="" />}
              {label}
            </button>
          );
        })}
      </div>
      <NotificationBell onNavigate={onNavigate} />
    </nav>
  );
}
