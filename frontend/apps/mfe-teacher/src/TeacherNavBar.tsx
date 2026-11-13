import {HistoryNavigation} from '../../shell/src/components/HistoryChrome';
import {workspaceNavigation,navigationItem} from '../../shell/src/components/workspaceNavigation';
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

export function normalizeTeacherTab(tab:string):TeacherMainTab{const item=navigationItem('TEACHER',tab);return (workspaceNavigation.TEACHER.find(g=>g.items.some(i=>i.tab===item?.tab))?.items[0]?.tab||'today') as TeacherMainTab;}
export default function TeacherNavBar({activeTab,onNavigate}:TeacherNavBarProps){return <HistoryNavigation role="TEACHER" activeTab={activeTab} onNavigate={onNavigate}/>;}
