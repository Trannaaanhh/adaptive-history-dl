/** Navigation describes existing pages; API authorization remains authoritative. */
export type NavigationRole='STUDENT'|'TEACHER'|'ADMIN'|'PARENT'|'HOMEROOM_TEACHER'|'HEAD_OF_DEPARTMENT';
export type NavItem={label:string;tab:string;feature?:string;description:string;aliases?:string[]};
export type NavGroup={label:string;items:NavItem[]};
const item=(label:string,tab:string,description:string,feature?:string,aliases?:string[]):NavItem=>({label,tab,description,feature,aliases});
export const workspaceLabels:Record<NavigationRole,string>={STUDENT:'Học sinh',TEACHER:'Giáo viên bộ môn',ADMIN:'Quản trị viên',PARENT:'Phụ huynh',HOMEROOM_TEACHER:'Giáo viên chủ nhiệm',HEAD_OF_DEPARTMENT:'Tổ trưởng chuyên môn'};
export const workspaceNavigation:Record<NavigationRole,NavGroup[]>={
 STUDENT:[
 {label:'Việc cần làm',items:[item('Việc cần làm','dashboard','Bắt đầu từ bài được giao; tự học và ôn thêm khi sẵn sàng.')]},
 {label:'Bài được giao',items:[item('Bài được giao','assignments','Đọc yêu cầu, làm và nộp bài của lớp.','assignments',['progress','tasks','homework','cat-progress'])]},
 {label:'Tự học',items:[item('Tự học','library','Học liệu đã được duyệt để em chủ động học thêm.','student',['lessons'])]},
 {label:'Ôn tập',items:[item('Ôn tập','review','Ôn thẻ nhớ và các câu cần ôn lại.','student',['review-3min']),item('Kiểm tra để gợi ý ôn tập','cat','Kiểm tra thích ứng (CAT) giúp chọn nội dung cần ôn.','cat',['cat-result','result'])]},
 {label:'Kết quả học tập',items:[item('Kết quả học tập','map','Tiến độ đọc, điểm bài tập và mức độ nắm bài là các chỉ số khác nhau.','student')]},
 {label:'Thêm',items:[item('Lớp của em','my-classes','Xem lớp, lịch học và yêu cầu tham gia.',undefined,['class-join']),item('Sổ tay','notebook','Ghi chú, đoạn tô sáng và thẻ nhớ của em.','student',['notes']),item('Trợ lý học tập','chat','Hỏi về nội dung và nhiệm vụ học tập.','assistant',['tutor','companion']),item('Quét tư liệu','scanner','Dùng camera hoặc tải ảnh để tra cứu.','scanner',['scan']),item('Timeline lịch sử','campaign','Chọn bộ sách, chương và bài để xem sự kiện.','student'),item('Thi đấu kiến thức','battle','Tham gia hoạt động cùng bạn học.','student')]}
 ],
 TEACHER:[
 {label:'Việc cần làm',items:[item('Việc cần làm','today','Chuẩn bị tiết dạy, tiếp tục bản soạn và theo dõi bài đã giao.',undefined,['dashboard','home','hom-nay'])]},
 {label:'Lớp phụ trách',items:[item('Lớp phụ trách','classes','Quản lý học sinh trong các lớp được phân công.','reports',['classrooms','lop-hoc'])]},
 {label:'Chuẩn bị bài',items:[item('Giáo án','lesson-plans','Soạn kế hoạch bài dạy, lưu phiên bản và xuất tài liệu.','lesson_plans',['plans','bai-giang','giao-an']),item('Slide bài giảng','slide-studio','Chọn mẫu, rà soát đề xuất rồi trình chiếu.','slides'),item('Tài liệu và câu hỏi','materials','Chọn nguồn → soạn → rà soát → theo dõi xét duyệt → giao bài.','documents',['ai-assistant','media','library','tu-lieu','hoc-lieu']),item('Ngân hàng câu hỏi','bank','Rà soát câu hỏi và trạng thái đủ điều kiện sử dụng.','questions',['questions','question-bank','cau-hoi']),item('Timeline lịch sử','campaign-editor','Biên soạn mốc theo sách/chương/bài và gửi duyệt.','documents')]},
 {label:'Giao và chấm bài',items:[item('Giao và chấm bài','assignments','Chọn lớp và câu hỏi, xem lại trước khi giao, theo dõi kết quả nộp.','assignments',['assign','assignment'])]},
 {label:'Kết quả lớp',items:[item('Kết quả lớp','results','Xem học sinh cần hỗ trợ; heatmap là chế độ đối chiếu theo chủ đề.','reports',['reports','report','overview','heatmap','bao-cao','tong-quan','ket-qua'])]},
 {label:'Thêm',items:[item('Đề dùng chung','shared-drafts','Gửi tổ trưởng thẩm định trước khi dùng chung.','shared_drafts'),item('Cây kiến thức','dag','Thời kỳ, bài học và quan hệ kiến thức nền; khác với timeline.','curriculum',['drag','editor','curriculum','knowledge-graph','cay-su-kien']),item('Phòng học tương tác','live-rooms','Tổ chức hoạt động cho lớp được phân công.','live_classes'),item('Lịch dạy','timetable','Lập và theo dõi lịch theo phân công.','timetable'),item('Trợ lý công việc','assistant-chat','Hỗ trợ các tác vụ được phép; xác nhận khi cần.','assistant',['voice-assistant']),item('Duyệt liên kết phụ huynh','parent-link-reviews','Chỉ xét duyệt trong phạm vi riêng đã được cấp.','parent_link_review'),item('Công cụ giảng dạy','advanced','Các lối mở công cụ hiện có, không thay đổi quyền.')]}],
 HOMEROOM_TEACHER:[
 {label:'Việc chủ nhiệm',items:[item('Việc chủ nhiệm','dashboard','Xử lý việc của lớp, gia đình và thông báo.','homeroom')]},
 {label:'Học sinh và phụ huynh',items:[item('Học sinh và gia đình','homeroom-students','Danh sách, tiến độ và mã liên kết trong lớp chủ nhiệm.','homeroom'),item('Liên kết chờ xác minh','parent-link-reviews','Đối chiếu quan hệ trước khi cho phép xem dữ liệu con.','parent_link_review')]},
 {label:'Thông báo',items:[item('Thông báo phụ huynh','homeroom-notices','Chọn người nhận → soạn → xem lại → gửi → theo dõi kết quả.','notices')]},
 {label:'Theo dõi lớp',items:[item('Theo dõi lớp','results','Kết quả môn Lịch sử trong phạm vi được cấp.','reports')]},
 {label:'Thêm',items:[]}],
 HEAD_OF_DEPARTMENT:[
 {label:'Việc cần duyệt',items:[item('Việc cần duyệt','dashboard','Đọc đề, ma trận và nguồn trước khi kết luận.','peer_review')]},
 {label:'Đề dùng chung',items:[item('Lịch sử thẩm định','department-history','Xem các đề đã có kết luận, tách khỏi hàng đợi.','peer_review')]},
 {label:'Báo cáo tổ',items:[item('Báo cáo tổ','department-report','Đối chiếu các lớp được phân công, không xếp hạng từ dữ liệu thiếu.','peer_review')]},
 {label:'Lịch dạy',items:[item('Lịch dạy','timetable','Theo dõi và thẩm định lịch theo phạm vi được cấp.','timetable')]},
 {label:'Thêm',items:[item('Kết quả lớp được cấp','results','Chỉ xem nếu có quyền báo cáo và phạm vi hợp lệ.','reports')]}],
 ADMIN:[
 {label:'Việc cần xử lý',items:[item('Việc cần xử lý','dashboard','Chuẩn bị lớp, phân công và xử lý các yêu cầu đang chờ.')]},
 {label:'Trường và lớp',items:[item('Trường và lớp','classrooms','Quản lý lớp và năm học hiện có.','classrooms')]},
 {label:'Nhân sự và quyền',items:[item('Tài khoản','users','Vai trò tài khoản và trạng thái truy cập.','users',['rbac','tai-khoan']),item('Phân công nhiệm vụ','staff-duties','Bộ môn, chủ nhiệm và tổ trưởng theo lớp/năm học.','classrooms'),item('Phân quyền chức năng','role-permissions','Xem lại quyền chức năng và phạm vi trước khi lưu.'),item('Xét duyệt giáo viên','teacher-requests','Xác minh yêu cầu cấp quyền giáo viên.','users')]},
 {label:'Duyệt học liệu',items:[item('Duyệt học liệu','content-review','Nguồn, câu hỏi, ảnh và mốc sự kiện theo điều kiện riêng.','publication')]},
 {label:'Thêm',items:[item('Lịch dạy','timetable','Thẩm định lịch theo phân quyền.','timetable'),item('Vận hành','operations','Giám sát, nhật ký và quy tắc tham chiếu.','operations'),item('Nhật ký','audit','Theo dõi thao tác và quyết định xử lý.','operations',['logs','nhat-ky']),item('Giám sát dịch vụ','monitor','Kiểm tra kết nối và cấu hình dịch vụ.','operations',['system','giam-sat','health']),item('Danh mục quy tắc','guardrails','Quy tắc tham chiếu đã khai báo, không tự kiểm chứng lịch sử.','operations',['an-toan','safety'])]}],
 PARENT:[
 {label:'Thông tin của con',items:[item('Thông tin của con','dashboard','Chọn con được xác minh trước khi xem dữ liệu.','family'),item('Liên kết con','parent-links','Nhập mã, theo dõi xác minh hoặc thu hồi.','family')]},
 {label:'Bài tập và kiểm tra',items:[item('Bài tập của con','parent-assignments','Theo dõi việc nộp và điểm bài tập.','family'),item('Lần kiểm tra','parent-tests','Xem các lần kiểm tra đã hoàn thành.','family')]},
 {label:'Kết quả học tập',items:[item('Kết quả học tập','parent-progress','Xem nội dung con cần hỗ trợ; chưa đánh giá không phải điểm 0.','family')]},
 {label:'Thông báo',items:[item('Thông báo lớp','parent-notices','Chỉ thông báo dành cho con đang chọn.','family')]},
 {label:'Thêm',items:[item('Giáo viên của con','parent-teachers','Thông tin liên hệ được phép của giáo viên.','family')]}]
};
// These two pages are explicitly dispatched to the teacher MFE by RemoteView.
// Keep delegated capabilities visible in every real workspace, only when enabled.
for(const groups of Object.values(workspaceNavigation)){
 const more=groups[groups.length-1];
 for(const entry of [item('Duyệt liên kết phụ huynh','parent-link-reviews','Chỉ xử lý liên kết trong phạm vi đã được cấp.','parent_link_review'),item('Báo cáo lớp được cấp','results','Xem báo cáo theo quyền và phạm vi được cấp, khác kết quả cá nhân.','reports')]){
  if(!groups.some(g=>g.items.some(i=>i.tab===entry.tab)))more.items.push(entry);
 }
}
export function navigationItem(role:NavigationRole,tab:string){return workspaceNavigation[role].flatMap(g=>g.items).find(i=>i.tab===tab||i.aliases?.includes(tab));}
export function navigationGroups(role:NavigationRole,features?:Record<string,boolean>){return workspaceNavigation[role].map(g=>({...g,items:g.items.filter(i=>!i.feature||features?.[i.feature]===true)})).filter(g=>g.items.length||g.label==='Thêm');}
