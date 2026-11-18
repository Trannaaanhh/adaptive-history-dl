/** Navigation describes existing pages; API authorization remains authoritative. */
export type NavigationRole='STUDENT'|'TEACHER'|'ADMIN'|'PARENT'|'HOMEROOM_TEACHER'|'HEAD_OF_DEPARTMENT';
export type NavItem={label:string;tab:string;feature?:string;description:string;aliases?:string[]};
export type NavGroup={label:string;items:NavItem[]};
const item=(label:string,tab:string,description:string,feature?:string,aliases?:string[]):NavItem=>({label,tab,description,feature,aliases});
export const workspaceLabels:Record<NavigationRole,string>={STUDENT:'Học sinh',TEACHER:'Giáo viên bộ môn',ADMIN:'Quản trị viên',PARENT:'Phụ huynh',HOMEROOM_TEACHER:'Giáo viên chủ nhiệm',HEAD_OF_DEPARTMENT:'Tổ trưởng chuyên môn'};
export const workspaceNavigation:Record<NavigationRole,NavGroup[]>={
 STUDENT:[
 {label:'Việc cần làm',items:[item('Việc cần làm','dashboard','Bắt đầu từ bài được giao; tự học và ôn thêm khi sẵn sàng.')]},
 {label:'Bài được giao',items:[item('Bài được giao','assignments','Bài giáo viên giao cho em: xem hạn nộp, làm bài và theo dõi kết quả.','assignments',['progress','tasks','homework','cat-progress'])]},
 {label:'Tự học',items:[item('Tự học','library','Chọn tài liệu đã được duyệt để tự học thêm theo nhu cầu của em.','student',['lessons'])]},
 {label:'Ôn tập',items:[item('Ôn tập','review','Luyện lại nội dung cần củng cố bằng thẻ nhớ và câu hỏi ôn tập.','student',['review-3min'])]},
 {label:'Kết quả học tập',items:[item('Kết quả học tập','map','Xem kết quả bài đã làm và chọn nội dung cần ôn tiếp.','student')]},
 {label:'Thêm',items:[item('Lớp của em','my-classes','Xem lớp, bài tập và yêu cầu tham gia.',undefined,['class-join']),item('Sổ tay','notebook','Ghi chú, đoạn tô sáng và thẻ nhớ của em.','student',['notes']),item('Trợ lý học tập','chat','Hỏi về nội dung và nhiệm vụ học tập.','assistant',['tutor','companion']),item('Quét tư liệu','scanner','Dùng camera hoặc tải ảnh để tra cứu.','scanner',['scan']),item('Thi đấu kiến thức','battle','Tham gia hoạt động cùng bạn học.','student')]}
 ],
 TEACHER:[
 {label:'Việc cần làm',items:[item('Việc cần làm','today','Chuẩn bị tiết dạy, tiếp tục bản soạn và theo dõi bài đã giao.',undefined,['dashboard','home','hom-nay'])]},
 {label:'Lớp phụ trách',items:[item('Lớp phụ trách','classes','Quản lý học sinh trong các lớp được phân công.','reports',['classrooms','lop-hoc'])]},
 {label:'Chuẩn bị bài',items:[item('Tài liệu và câu hỏi','materials','Đưa tài liệu vào để đọc lại và soạn câu hỏi; theo dõi xét duyệt trước khi sử dụng.','documents',['ai-assistant','media','library','tu-lieu','hoc-lieu']),item('Ngân hàng câu hỏi','bank','Tìm, rà soát và tái sử dụng câu hỏi đã có để tạo bài cho lớp.','questions',['questions','question-bank','cau-hoi']),item('Thiết kế học liệu và chấm bài','library-design','Sắp xếp chủ đề, bài học và chấm bài tự luận.','documents'),item('Kho ảnh tư liệu','visual-assets','Nạp và quản lý ảnh tư liệu.','documents')]},
 {label:'Giao và chấm bài',items:[item('Giao và chấm bài','assignments','Chọn lớp và câu hỏi, xem lại trước khi giao, theo dõi kết quả nộp.','assignments',['assign','assignment'])]},
 {label:'Kết quả lớp',items:[item('Kết quả lớp','results','Xem học sinh cần hỗ trợ; heatmap là chế độ đối chiếu theo chủ đề.','reports',['reports','report','overview','heatmap','bao-cao','tong-quan','ket-qua'])]},
 {label:'Thêm',items:[item('Đề dùng chung','shared-drafts','Gửi tổ trưởng thẩm định trước khi dùng chung.','shared_drafts'),item('Quản lý chủ đề','dag','Xem, thêm và chỉnh sửa thời kỳ, chủ đề và nội dung bài học.','curriculum',['drag','editor','curriculum','knowledge-graph','cay-su-kien']),item('Phòng học tương tác','live-rooms','Tổ chức hoạt động cho lớp được phân công.','live_classes'),item('Trợ lý công việc','assistant-chat','Hỗ trợ các tác vụ được phép; xác nhận khi cần.','assistant',['voice-assistant']),item('Duyệt liên kết phụ huynh','parent-link-reviews','Chỉ xét duyệt trong phạm vi riêng đã được cấp.','parent_link_review'),item('Công cụ giảng dạy','advanced','Các lối mở công cụ hiện có, không thay đổi quyền.')]}],
 HOMEROOM_TEACHER:[
 {label:'Việc chủ nhiệm',items:[item('Việc chủ nhiệm','dashboard','Kiểm tra liên kết phụ huynh chờ xác minh, theo dõi học sinh và gửi thông báo cho gia đình.','homeroom')]},
 {label:'Học sinh và phụ huynh',items:[item('Học sinh và gia đình','homeroom-students','Danh sách, tiến độ và mã liên kết trong lớp chủ nhiệm.','homeroom'),item('Liên kết chờ xác minh','parent-link-reviews','Đối chiếu quan hệ trước khi cho phép xem dữ liệu con.','parent_link_review')]},
 {label:'Thông báo',items:[item('Thông báo phụ huynh','homeroom-notices','Chọn người nhận → soạn → xem lại → gửi → theo dõi kết quả.','notices')]},
 {label:'Theo dõi lớp',items:[item('Theo dõi lớp','results','Kết quả môn Lịch sử trong phạm vi được cấp.','reports')]},
 {label:'Thêm',items:[]}],
 HEAD_OF_DEPARTMENT:[
 {label:'Việc cần duyệt',items:[item('Việc cần duyệt','dashboard','Chọn đề chờ thẩm định, xem câu hỏi, ma trận và nguồn; chấp thuận hoặc trả lại để chỉnh sửa.','peer_review')]},
 {label:'Đề dùng chung',items:[item('Lịch sử thẩm định','department-history','Xem các đề đã có kết luận, tách khỏi hàng đợi.','peer_review')]},
 {label:'Báo cáo tổ',items:[item('Báo cáo tổ','department-report','Đối chiếu các lớp được phân công, không xếp hạng từ dữ liệu thiếu.','peer_review')]},
 {label:'Thêm',items:[item('Kết quả lớp được cấp','results','Chỉ xem nếu có quyền báo cáo và phạm vi hợp lệ.','reports')]}],
 ADMIN:[
 {label:'Việc cần xử lý',items:[item('Việc cần xử lý','dashboard','Chuẩn bị lớp, phân công và xử lý các yêu cầu đang chờ.')]},
 {label:'Trường và lớp',items:[item('Trường và lớp','classrooms','Quản lý lớp và năm học hiện có.','classrooms')]},
 {label:'Nhân sự và quyền',items:[item('Tài khoản','users','Vai trò tài khoản và trạng thái truy cập.','users',['rbac','tai-khoan']),item('Phân công nhiệm vụ','staff-duties','Bộ môn, chủ nhiệm và tổ trưởng theo lớp/năm học.','classrooms'),item('Phân quyền chức năng','role-permissions','Xem lại quyền chức năng và phạm vi trước khi lưu.')]},
 {label:'Duyệt học liệu',items:[item('Tài liệu giáo viên gửi','content-review','Rà soát và duyệt nguồn do giáo viên gửi.','publication'),item('Câu hỏi kiểm tra','content-review-questions','Rà soát và duyệt câu hỏi.','publication'),item('Duyệt ảnh tư liệu','content-review-images','Kiểm tra ảnh trước khi đưa vào kho tư liệu.','publication')]},
 {label:'Thêm',items:[item('Vận hành','operations','Giám sát, nhật ký và quy tắc tham chiếu.','operations'),item('Nhật ký','audit','Theo dõi thao tác và quyết định xử lý.','operations',['logs','nhat-ky']),item('Giám sát dịch vụ','monitor','Kiểm tra kết nối và cấu hình dịch vụ.','operations',['system','giam-sat','health']) ]}],
 PARENT:[
 {label:'Thông tin của con',items:[item('Thông tin của con','dashboard','Chọn con được xác minh trước khi xem dữ liệu.','family'),item('Liên kết con','parent-links','Nhập mã, theo dõi xác minh hoặc thu hồi.','family')]},
 {label:'Bài tập và kiểm tra',items:[item('Bài tập của con','parent-assignments','Theo dõi việc nộp và điểm bài tập.','family'),item('Lần kiểm tra','parent-tests','Xem các lần kiểm tra đã hoàn thành.','family')]},
 {label:'Kết quả học tập',items:[item('Kết quả học tập','parent-progress','Xem nội dung con cần hỗ trợ; chưa đánh giá không phải điểm 0.','family')]},
 {label:'Thông báo',items:[item('Thông báo lớp','parent-notices','Chỉ thông báo dành cho con đang chọn.','family')]},
 {label:'Thêm',items:[item('Giáo viên của con','parent-teachers','Thông tin liên hệ được phép của giáo viên.','family')]}]
};
// Each destination reuses its existing MFE. Visibility uses effective capabilities.
const delegatedPages:NavItem[]=[
 item('Tài liệu và câu hỏi','materials','Biên soạn nguồn của bạn trong phạm vi được cấp.','documents'),
 item('Ngân hàng câu hỏi','bank','Tìm và biên soạn câu hỏi theo quyền được cấp.','questions'),
 item('Quản lý chủ đề','dag','Biên soạn danh mục và quan hệ kiến thức.','curriculum'),
 item('Giao và chấm bài','manage-assignments','Quản lý bài giao trong lớp được cấp, khác bài của bản thân.','assignments_manage'),
 item('Phòng học tương tác','live-rooms','Tổ chức hoạt động trong lớp được cấp.','live_classes'),
 item('Học sinh và gia đình','homeroom-students','Quản lý học sinh và liên kết trong lớp được cấp.','homeroom'),
 item('Duyệt liên kết phụ huynh','parent-link-reviews','Chỉ xử lý liên kết trong phạm vi đã được cấp.','parent_link_review'),
 item('Thông báo gia đình','homeroom-notices','Gửi thông báo trong phạm vi lớp được cấp.','notices'),
 item('Báo cáo lớp được cấp','results','Xem báo cáo lớp, khác kết quả học tập của bản thân.','reports'),
 item('Thẩm định đề','department-review','Xem đề cần thẩm định trong phạm vi được cấp.','peer_review'),
 item('Lịch sử thẩm định','department-history','Xem kết luận chuyên môn đã lưu.','peer_review'),
 item('Báo cáo tổ','department-report','Đối chiếu các lớp thuộc phạm vi chuyên môn.','peer_review'),
 item('Đề dùng chung','shared-drafts','Gửi bản thảo của bạn để thẩm định.','shared_drafts'),
 item('Tự học','library','Đọc học liệu đã xuất bản và lưu tiến độ của bản thân.','student'),
 item('Ôn tập','review','Ôn thẻ và luyện tập của bản thân.','student'),
 item('Sổ tay','notebook','Ghi chú và thẻ nhớ của bản thân.','student'),
 item('Kết quả học tập của tôi','map','Kết quả và nội dung cần ôn của bản thân.','student'),
 item('Quét tư liệu','scanner','Tra cứu tư liệu bằng ảnh theo quyền được cấp.','scanner'),
 item('Trợ lý công việc','assistant-chat','Hỗ trợ hội thoại; từng thao tác vẫn kiểm tra quyền riêng.','assistant'),
 item('Liên kết con','parent-links','Quản lý các liên kết gia đình của chính tài khoản.','family'),
 item('Bài tập của con','parent-assignments','Chỉ xem con có liên kết được xác minh.','family'),
 item('Kết quả của con','parent-progress','Theo dõi kết quả trong phạm vi liên kết của bạn.','family'),
 item('Thông báo của con','parent-notices','Thông báo theo con được liên kết.','family'),
 item('Tài khoản','users','Quản lý tài khoản theo ủy quyền; không cấp vai trò quản trị.','users'),
 item('Trường và lớp','classrooms','Quản lý lớp theo quyền được cấp.','classrooms'),
 item('Phân công nhiệm vụ','staff-duties','Phân công nhiệm vụ theo quyền; không thay vai trò gốc.','classrooms'),
 item('Tài liệu giáo viên gửi','content-review','Rà soát và duyệt nguồn do giáo viên gửi.','publication'),item('Câu hỏi kiểm tra','content-review-questions','Rà soát và duyệt câu hỏi.','publication'),item('Duyệt ảnh tư liệu','content-review-images','Kiểm tra ảnh trước khi đưa vào kho tư liệu.','publication'),
 item('Nhật ký','audit','Đối chiếu thao tác theo quyền vận hành được cấp.','operations'),
 item('Giám sát dịch vụ','monitor','Xem trạng thái dịch vụ đã được làm sạch.','operations'),
];
for(const [role,groups] of Object.entries(workspaceNavigation)){
 const more=groups[groups.length-1];
 for(const entry of delegatedPages){
  if(entry.tab==='manage-assignments'&&role==='TEACHER')continue;
  if(entry.feature==='assistant'&&groups.some(g=>g.items.some(i=>i.feature==='assistant')))continue;
  if(entry.tab==='department-review'&&role==='HEAD_OF_DEPARTMENT')continue;
  if(!groups.some(g=>g.items.some(i=>i.tab===entry.tab)))more.items.push(entry.tab==='library'&&role==='TEACHER'?{...entry,tab:'self-library'}:entry);
 }
}
export function remoteForTab(tab:string,workspace?:string):'teacher'|'portal'|'admin'|undefined{
 if(tab==='library'&&(workspace==='TEACHER'||workspace==='SUBJECT_TEACHER'))return 'teacher';
 if(tab==='classrooms'&&(workspace==='TEACHER'||workspace==='SUBJECT_TEACHER'))return 'teacher';
 if(['materials','library-design','visual-assets','ai-assistant','bank','questions','dag','manage-assignments','live-rooms','homeroom-students','homeroom-notices','parent-link-reviews','results','department-review','department-history','department-report','shared-drafts','assistant-chat'].includes(tab))return 'teacher';
 if(['users','classrooms','staff-duties','teacher-requests','role-permissions','content-review','content-review-questions','content-review-images','operations','audit','monitor','guardrails'].includes(tab))return 'admin';
 if(tab.startsWith('parent-')||['self-library','library','review','notebook','map','cat','cat-result','scanner','chat','battle','my-classes','class-join','lessons','review-3min'].includes(tab))return 'portal';
 if(tab==='assignments')return workspace==='STUDENT'?'portal':'teacher';
}
export function navigationItem(role:NavigationRole,tab:string){return workspaceNavigation[role].flatMap(g=>g.items).find(i=>i.tab===tab||i.aliases?.includes(tab));}
export function navigationGroups(role:NavigationRole,features?:Record<string,boolean>){return workspaceNavigation[role].map(g=>({...g,items:g.items.filter(i=>!i.feature||features?.[i.feature]===true)})).filter(g=>g.items.length||g.label==='Thêm');}
