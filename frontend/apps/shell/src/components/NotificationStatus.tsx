import {CheckCircle2, Clock3} from 'lucide-react';
import {notificationTaskPresentation, type NotificationItem} from '@adaptive-history/shared-types';

export default function NotificationStatus({item}:{item:NotificationItem}) {
  const {label}=notificationTaskPresentation(item);
  return <span className="notification-statuses">
    {item.is_task&&<span className={`notification-task-status ${item.task_pending?'is-pending':'is-complete'}`}>
      {item.task_pending?<Clock3 size={14} aria-hidden="true"/>:<CheckCircle2 size={14} aria-hidden="true"/>}{label}
    </span>}
    <span className="notification-read-state">{item.read_at?'Đã đọc':'Chưa đọc'}</span>
  </span>;
}
