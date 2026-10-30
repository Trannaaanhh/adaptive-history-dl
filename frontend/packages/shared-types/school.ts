/** Phase-one school contracts; no parent or department role is activated. */
export type SchoolRequestStatus='PENDING'|'APPROVED'|'REJECTED';
export type TextbookCode=string;
export interface SchoolClass {
 id:string;name:string;grade:number;textbook:TextbookCode|null;school_year:string;
 teacher_id:string;teacher_name:string;code:string;students:number;
}
export interface TeacherRoleRequest {
 id:string;status:SchoolRequestStatus;school_name:string;introduction:string;
 review_note:string|null;reviewed_at:string|null;created_at:string;
}
export interface ClassJoinRequest {
 id:string;classroom_id:string;class_name:string;student_id:string;student_name:string;
 email:string;status:SchoolRequestStatus;review_note:string|null;reviewed_at:string|null;created_at:string;
}
export interface SchoolDecision {decision:'APPROVED'|'REJECTED';note:string}
export interface StaffAssignment {
 id:string;user_id:string;classroom_id:string;role_scope:'SUBJECT_TEACHER';subject_code:'HISTORY';academic_year:string;is_active:boolean;
}
