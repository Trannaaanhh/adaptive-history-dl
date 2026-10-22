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
  return <div className={`teacher-workspace ${className}`} style={{
    '--studio-paper': `url(${paper})`, '--studio-pattern': `url(${pattern})`, '--studio-footer': `url(${footerPattern})`,
  } as CSSProperties}>
    <header className="teacher-workspace-banner">
      <img className="teacher-workspace-banner__motif" src={historyMotif} alt="" />
      <img className="teacher-workspace-banner__backdrop" src={monument} alt="" />
      <img className="teacher-workspace-banner__statue" src={monument} alt="Tượng đài lịch sử" />
      <img className="teacher-workspace-banner__drum" src={drum} alt="" />
      <div className="teacher-workspace-banner__text">
        <p>CỔNG HỌC TẬP THÍCH ỨNG · LỊCH SỬ VIỆT NAM</p>
        <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
        <span>Hiểu quá khứ · Kết nối tri thức · Vững bước tương lai</span>
      </div>
    </header>
    <TeacherNavBar activeTab={activeTab} onNavigate={onNavigate} />
    {children}
    <footer className="teacher-workspace-footer">
      <div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Chương trình Lịch sử · 1945–1954 &amp; 1954–1975</p><small>Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật</small></div>
      <div><strong>Ba cổng · Một hành trình tri thức</strong><p>Học sinh · Giáo viên · Quản trị viên</p><small>Hệ thống học tập thích ứng Lịch sử Việt Nam</small></div>
    </footer>
  </div>;
}
