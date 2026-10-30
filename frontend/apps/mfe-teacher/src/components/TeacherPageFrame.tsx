import {HistoryMasthead,HistoryNavigation,HistoryFooter,historySurface} from '../../../shell/src/components/HistoryChrome';
import type { CSSProperties, ReactNode } from 'react';
import TeacherNavBar, { type TeacherNavTab } from '../TeacherNavBar';
import paper from '../../../shell/src/assets/figma-home/paper.png';
import pattern from '../../../shell/src/assets/figma-home/pattern.png';
import historyMotif from '../../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../../shell/src/assets/figma-home/drum.png';
import monument from '../../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../../shell/src/assets/figma-home/footer-pattern.png';
import '../css/TeacherWorkspace.css';

export default function TeacherPageFrame({ children, className = '', activeTab, onNavigate }: {
  children: ReactNode; className?: string; activeTab: TeacherNavTab; onNavigate?: (tab: string) => void;
}) {
  return <div className={`history-home teacher-workspace ${className}`} style={{
    ...historySurface, '--studio-paper': `url(${paper})`, '--studio-pattern': `url(${pattern})`, '--studio-footer': `url(${footerPattern})`,
  } as CSSProperties}>
    <HistoryMasthead/>
    <HistoryNavigation role="TEACHER" activeTab={activeTab} onNavigate={onNavigate}/>
    {children}
    <HistoryFooter/>
  </div>;
}
