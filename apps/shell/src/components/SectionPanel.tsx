import type { ReactNode } from 'react';

type SectionPanelProps = {
  id?: string;
  title: string;
  children: ReactNode;
  className?: string;
};

export function SectionPanel({ id, title, children, className = '' }: SectionPanelProps) {
  return (
    <section id={id} className={`history-panel ${className}`}>
      <h2 className="history-panel__title">{title}</h2>
      <div className="history-panel__body">{children}</div>
    </section>
  );
}
