export type NotificationWorkspace = 'STUDENT' | 'SUBJECT_TEACHER' | 'HOMEROOM_TEACHER' | 'HEAD_OF_DEPARTMENT' | 'ADMIN' | 'PARENT';
export const notificationKindLabels:Record<string,string> = {
  PEER_REVIEWED:'Kết quả thẩm định',
  ASSIGNMENT_CREATED:'Bài tập mới',ASSIGNMENT_SUBMITTED:'Bài nộp',ASSIGNMENT_STARTED:'Bắt đầu làm bài',
  ASSIGNMENT_PROGRESS:'Tiến độ bài tập',ASSIGNMENT_GRADED:'Kết quả bài tập',ASSIGNMENT_DUE:'Nhắc hạn',
  ASSIGNMENT_OVERDUE:'Bài tập quá hạn',CLASS_ENROLLED:'Thành viên lớp',CLASS_JOIN_REQUESTED:'Yêu cầu vào lớp',
  CLASS_JOIN_REJECTED:'Kết quả vào lớp',CLASS_NOTICE:'Thông báo lớp',DOCUMENT_REVIEWED:'Kết quả duyệt',
  DOCUMENT_PUBLISHED:'Học liệu mới',REVIEW_REQUESTED:'Yêu cầu thẩm định',STAFF_ASSIGNED:'Phân công',
  STAFF_CHANGED:'Cập nhật phân công',ESSAY_SUBMITTED:'Bài tự luận',ESSAY_GRADED:'Chấm tự luận',
  ADMIN_REQUEST:'Yêu cầu quản trị',ACCOUNT_CHANGED:'Tài khoản',PERMISSIONS_CHANGED:'Phân quyền',
  SYSTEM_ALERT:'Sự kiện hệ thống',FAMILY_UPDATE:'Thông tin của con',
};
export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
  is_task?: boolean;
  task_pending?: boolean;
}
export interface NotificationPage {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  information_unread_count?: number;
  pending_task_count?: number;
  unseen_count?: number;
  page: number;
  page_size: number;
}
export interface NotificationTarget {
  workspace: NotificationWorkspace;
  tab: string;
  params: Record<string, string>;
}

export interface NavigationBadge {tasks:number; unread:number; total:number; task_only?:boolean;}
/** Sum disjoint task/info counts, including responses from older Core versions. */
export function navigationBadgePresentation(badge: NavigationBadge) {
  const count = badge.tasks + badge.unread;
  const label = [
    badge.tasks ? `${badge.tasks} nhiệm vụ chưa hoàn thành` : '',
    badge.unread ? `${badge.unread} thông báo chưa đọc` : '',
  ].filter(Boolean).join(' · ');
  return {count, label};
}
export type NavigationBadges = Partial<Record<NotificationWorkspace, Record<string, NavigationBadge>>>;
/** Fold existing API badge keys into the merged workspace navigation groups. */
export function navigationBadgeForTab(badges: NavigationBadges, scope: NotificationWorkspace, tab: string): NavigationBadge | undefined {
  const groups: Partial<Record<NotificationWorkspace, Record<string, string[]>>> = {
    STUDENT: {'my-classes': ['assignments'], explore: ['library']},
    SUBJECT_TEACHER: {materials: ['ai-assistant', 'shared-drafts'], classes: ['classes', 'assignments']},
  };
  const keys = [...new Set(groups[scope]?.[tab] ?? [tab])];
  const items = keys.map(key => badges[scope]?.[key]).filter((item): item is NavigationBadge => !!item);
  if (!items.length) return undefined;
  const tasks = items.reduce((count, item) => count + item.tasks, 0);
  const unread = items.reduce((count, item) => count + item.unread, 0);
  return {tasks, unread, total: tasks + unread, task_only: unread === 0};
}

export interface NotificationSummary {revision?:string;unread_count:number; badges:NavigationBadges; unseen_count?:number; pending_task_count?:number;}

export const notificationNeedsAttention = (item:NotificationItem) => item.is_task ? !!item.task_pending : !item.read_at;
export const notificationStateLabel = (item:NotificationItem) => item.is_task ? (item.task_pending?'Cần hoàn thành':'Đã xử lý') : (item.read_at?'Đã đọc':'Chưa đọc');

export function notificationTaskPresentation(item:NotificationItem) {
  if (!item.is_task) return {label:'',action:'Mở nội dung'};
  if (!item.task_pending) return {label:'Đã hoàn thành',action:'Xem kết quả'};
  switch(item.kind) {
    case 'ASSIGNMENT_CREATED': case 'ASSIGNMENT_DUE': case 'ASSIGNMENT_OVERDUE': return {label:'Chưa nộp bài',action:'Làm bài'};
    case 'CLASS_JOIN_REQUESTED': return {label:'Chờ duyệt vào lớp',action:'Xét duyệt'};
    case 'DOCUMENT_REVIEWED': return {label:'Cần chỉnh sửa',action:'Sửa và gửi lại'};
    case 'ESSAY_SUBMITTED': return {label:'Chờ chấm bài',action:'Chấm bài'};
    case 'REVIEW_REQUESTED': return {label:'Chờ duyệt học liệu',action:'Xem và duyệt'};
    case 'ADMIN_REQUEST': return {label:'Chờ xét quyền',action:'Xét duyệt'};
    default: return {label:'Cần xử lý',action:'Xem nhiệm vụ'};
  }
}
