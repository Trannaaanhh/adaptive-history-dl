export type NotificationWorkspace = 'STUDENT' | 'SUBJECT_TEACHER' | 'HOMEROOM_TEACHER' | 'HEAD_OF_DEPARTMENT' | 'ADMIN' | 'PARENT';
export const notificationKindLabels:Record<string,string> = {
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
}
export interface NotificationPage {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
}
export interface NotificationTarget {
  workspace: NotificationWorkspace;
  tab: string;
  params: Record<string, string>;
}

export interface NavigationBadge {tasks:number; unread:number; total:number;}
export type NavigationBadges = Partial<Record<NotificationWorkspace, Record<string, NavigationBadge>>>;
export interface NotificationSummary {unread_count:number; badges:NavigationBadges;}
