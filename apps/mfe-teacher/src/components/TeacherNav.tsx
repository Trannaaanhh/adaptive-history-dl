import React from 'react';

export interface TeacherNavProps {
  activeItem?: string;
  onSelectNav?: (itemKey: string) => void;
}

const NAV_ITEMS = [
  { key: 'home', label: 'Trang chủ' },
  { key: 'reports', label: 'Báo cáo' },
  { key: 'events', label: 'Sự kiện' },
  { key: 'questions', label: 'Câu hỏi' },
  { key: 'classes', label: 'Lớp học' },
  { key: 'materials', label: 'Tư liệu' },
];

export const TeacherNav: React.FC<TeacherNavProps> = ({
  activeItem = 'events',
  onSelectNav,
}) => {
  return (
    <div className="hist-nav-wrap">
      <nav className="hist-nav" aria-label="Điều hướng cổng giáo viên">
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === activeItem;
          return (
            <button
              key={item.key}
              type="button"
              className={`hist-nav__item ${isActive ? 'hist-nav__item--active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectNav?.(item.key)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
