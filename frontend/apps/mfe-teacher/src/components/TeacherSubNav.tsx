import React from 'react';
export function ScheduleLink({onNavigate}:{onNavigate?:(s:string)=>void}){return <button onClick={()=>onNavigate?.('timetable')}>Duyệt lịch dạy</button>;}

export interface SubNavItem {
  key: string;
  label: string;
  icon?: string;
}

export function TeacherSubNav({
  items,
  activeKey,
  onSelect,
}: {
  items: SubNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <nav className="plans-nav-tabs" style={{ marginBottom: '20px' }} aria-label="Mục con nghiệp vụ">
      {items.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            className={`plans-nav-tab ${isActive ? 'is-active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelect(item.key)}
          >
            {item.icon ? `${item.icon} ` : ''}
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
