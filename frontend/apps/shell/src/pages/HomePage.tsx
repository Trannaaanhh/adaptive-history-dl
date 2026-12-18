import PublicNavigation, {publicNavItems as navItems} from '../components/PublicNavigation';
import {HistoryMasthead} from '../components/HistoryChrome';
import type {AuthUser} from '@adaptive-history/shared-types';
import {useEffect,useState,type CSSProperties} from 'react';
import useModalDialog from '../useModalDialog';

import {SectionPanel} from '../components/SectionPanel';
import './HomePage.css';
import paper from '../assets/figma-home/paper.webp';
import pattern from '../assets/figma-home/pattern.webp';
import illustration from '../assets/figma-home/dien-bien-phu.webp';
import timeline from '../assets/figma-home/timeline.webp';
import tank from '../assets/figma-home/tank-390.webp';
import footerPattern from '../assets/figma-home/footer-pattern.webp';
type Role='STUDENT'|'TEACHER'|'ADMIN';
// Public editorial content, independent of teachers' documents and question banks.
const campaigns=[
 {slug:'dien-bien-phu',title:'Chiến dịch Điện Biên Phủ',year:'1954',description:'Tìm hiểu bối cảnh, diễn biến và ý nghĩa của chiến dịch trong cuộc kháng chiến chống thực dân Pháp.'},
 {slug:'viet-bac',title:'Chiến dịch Việt Bắc Thu – Đông',year:'1947',description:'Khám phá cuộc chiến đấu bảo vệ căn cứ địa Việt Bắc và những chuyển biến của cuộc kháng chiến.'},
 {slug:'bien-gioi',title:'Chiến dịch Biên giới Thu – Đông',year:'1950',description:'Tìm hiểu bước phát triển của cuộc kháng chiến qua chiến dịch trên tuyến biên giới phía Bắc.'},
];
const introductoryTopics=[
 {title:'Kháng chiến chống thực dân Pháp',period:'1945–1954',description:'Các chiến dịch tiêu biểu và chặng đường đi đến thắng lợi Điện Biên Phủ.',image:illustration},
 {title:'Kháng chiến chống đế quốc Mỹ',period:'1954–1975',description:'Những sự kiện và bước ngoặt trên hành trình thống nhất đất nước.',image:tank},
 {title:'Kết nối sự kiện lịch sử',period:'Chủ đề tổng hợp',description:'Tìm hiểu bối cảnh, diễn biến, kết quả và mối liên hệ giữa các sự kiện.',image:timeline},
];
function currentSection() {
 const hash=location.hash.slice(1);
 return navItems.some(([,id])=>id===hash)?hash:'home';
}
export default function HomePage({currentUser,onOpenPortal,onOpenLogin,onLogout,onNavigate}:{currentUser:AuthUser|null;onOpenPortal:(role:Role)=>void;onOpenLogin:()=>void;onLogout:()=>void;onNavigate?:(tab:string)=>void}){
 const [modal,setModal]=useState<{title:string;description:string}|null>(null);
 const dialog=useModalDialog(!!modal);
 const [activeSection,setActiveSection]=useState(currentSection);
 useEffect(()=>{
   const update=()=>setActiveSection(currentSection());
   addEventListener('hashchange',update);
   return ()=>removeEventListener('hashchange',update);
 },[]);
 const guide=()=>setModal({title:'Bắt đầu học tập',description:'Đăng ký và xác thực tài khoản. Vào cổng học sinh để mở Bài được giao hoặc chọn khối và bộ sách trong Tự học. Bạn có thể lưu ghi chú và thẻ ghi nhớ trong Luyện tập.'});
 return <div className="history-home history-public-home" id="home" style={{'--paper-image':`url(${paper})`,'--pattern-image':`url(${pattern})`} as CSSProperties}>
 <div className="history-home__ornament history-home__ornament--left" aria-hidden="true"/><div className="history-home__ornament history-home__ornament--right" aria-hidden="true"/>
 <HistoryMasthead eyebrow="CỔNG HỌC TẬP • LỊCH SỬ VIỆT NAM"/>
 <PublicNavigation home currentUser={currentUser} activeSection={activeSection} onOpenLogin={onOpenLogin} onLogout={onLogout} onNavigate={onNavigate}/>
 <main className="history-content"><div className="history-intro"><h2>Khám phá lịch sử qua học liệu đã duyệt</h2><p>Giáo viên biên soạn từ tài liệu nguồn; quản trị viên kiểm tra trước khi mở cho học sinh.</p></div>
 <div className="history-layout"><div className="history-main-column">
 <SectionPanel id="featured" title="Chiến dịch tiêu biểu" className="featured-panel public-campaigns">
  <p className="public-home-note">Khám phá bối cảnh, diễn biến và ý nghĩa các chiến dịch lịch sử.</p>
  <div className="public-campaigns__layout">
   <figure className="public-campaigns__illustration"><img src={illustration} alt="Hình minh họa chủ đề chiến dịch Điện Biên Phủ"/><figcaption>Hình minh họa lịch sử</figcaption></figure>
   <div className="public-campaigns__list">{campaigns.map(c=><article className="public-campaign" key={c.title}><span className="history-tag">{c.year}</span><h3>{c.title}</h3><p>{c.description}</p><a className="public-home-detail" href={`/?view=campaign&campaign=${c.slug}`}>Tìm hiểu thêm</a></article>)}</div>
  </div>
 </SectionPanel>
 <SectionPanel id="curriculum" title="Chương trình học" className="curriculum-panel public-curriculum">
  <p className="public-home-note">Một số chủ đề lịch sử tiêu biểu để bắt đầu khám phá.</p>
  <div className="public-curriculum__grid">{introductoryTopics.map(t=><article className="public-topic" key={t.title}><img src={t.image} alt={`Hình minh họa: ${t.title}`} loading="lazy"/><div className="public-topic__content"><span className="public-topic__period">{t.period}</span><h3>{t.title}</h3><p>{t.description}</p><button className="public-home-detail" onClick={()=>setModal({title:t.title,description:t.description+' Nội dung này giới thiệu chủ đề, không phải danh mục học liệu của tài khoản. Đăng nhập để xem chương trình và tài liệu trong cổng học sinh.'})}>Khám phá chủ đề</button></div></article>)}</div>
 </SectionPanel>
 </div><aside className="history-sidebar"><SectionPanel id="portals" title="Cổng học tập">{([['Học sinh','STUDENT'],['Giáo viên','TEACHER'],['Quản trị viên','ADMIN']] as const).map(([label,role])=><button className="history-portal" key={role} aria-label={`Vào cổng ${label.toLowerCase()}`} onClick={()=>onOpenPortal(role)}><strong>{label}</strong></button>)}</SectionPanel>
 <SectionPanel id="sources" title="Nguồn học liệu đã duyệt"><p className="public-home-note">Đăng nhập cổng học sinh để xem tài liệu nguồn và thông tin trích dẫn của từng học liệu.</p><button className="history-button history-button--outline" onClick={()=>onOpenPortal('STUDENT')}>Vào cổng học sinh</button></SectionPanel>
 <SectionPanel id="guide" title="Hướng dẫn"><ul className="history-guide"><li>Đăng ký và xác thực tài khoản</li><li>Được phân vào lớp học</li><li>Chọn khối và bộ sách</li><li>Đọc tài liệu đã duyệt</li><li>Làm bài được giao và xem kết quả</li></ul><button className="history-button history-button--outline" onClick={guide}>Đọc hướng dẫn</button></SectionPanel>
</aside></div></main>
 <div className="history-footer-gap"/><footer className="history-footer" style={{'--footer-pattern':`url(${footerPattern})`} as CSSProperties}><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Học liệu có nguồn • Giáo viên biên soạn • Quản trị viên thẩm định</p><button className="history-button history-button--outline" onClick={guide}>Hướng dẫn sử dụng</button></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p></div></footer>
 {modal&&<dialog ref={dialog} className="history-modal-backdrop" aria-labelledby="history-modal-title" onCancel={e=>{e.preventDefault();setModal(null);}} onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null);}}><section className="history-modal"><button className="history-modal__close" onClick={()=>setModal(null)} aria-label="Đóng">Đóng</button><h2 id="history-modal-title">{modal.title}</h2><p>{modal.description}</p><button className="history-button history-button--solid" onClick={()=>{setModal(null);onOpenPortal('STUDENT');}}> Mở cổng học sinh</button></section></dialog>}
 </div>;
}
