import {bookLabel} from '../components/SchoolContext';
import {HistoryMasthead} from '../components/HistoryChrome';
import NotificationBell from '../components/NotificationBell';
import HomeAccountMenu from '../components/HomeAccountMenu';
import type {AuthUser} from '@adaptive-history/shared-types';
import {useEffect,useState,type CSSProperties} from 'react';
import useModalDialog from '../useModalDialog';

import {SectionPanel} from '../components/SectionPanel';
import {useData,Load} from '../components/WorkflowUI';
import './HomePage.css';
import paper from '../assets/figma-home/paper.png';
import pattern from '../assets/figma-home/pattern.png';
import illustration from '../assets/figma-home/dien-bien-phu.png';
import timeline from '../assets/figma-home/timeline.png';
import footerPattern from '../assets/figma-home/footer-pattern.png';
type Role='STUDENT'|'TEACHER'|'ADMIN';
type Catalog={periods:{id:string;name:string;start_year:number;end_year:number}[];topics:{id:string;period_id:string;title:string}[];documents:{id:string;title:string;grade:number;textbook:string;source_url:string;usage_rights:string}[];approved_questions:number};
const navItems=[['Trang chủ','home'],['Bài đọc','featured'],['Chương trình','curriculum'],['Cổng học tập','portals']] as const;
function currentSection() {
 const hash=location.hash.slice(1);
 return navItems.some(([,id])=>id===hash)?hash:'home';
}
export default function HomePage({currentUser,onOpenPortal,onOpenLogin,onLogout,onNavigate}:{currentUser:AuthUser|null;onOpenPortal:(role:Role)=>void;onOpenLogin:()=>void;onLogout:()=>void;onNavigate?:(tab:string)=>void}){
 const catalog=useData<Catalog>('/api/v1/learning/catalog'),[mobileNav,setMobileNav]=useState(false),[modal,setModal]=useState<{title:string;description:string}|null>(null);
 const data=catalog.data;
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
 <nav className={`history-nav ${mobileNav?'is-open':''}`} aria-label="Điều hướng chính"><button className="history-nav__toggle" onClick={()=>setMobileNav(!mobileNav)} aria-expanded={mobileNav} aria-label="Mở điều hướng"><span>Điều hướng</span></button><div className="history-nav__items">{navItems.map(([label,target])=><a key={target} href={'#'+target} className={`history-nav__item ${activeSection===target?'is-active':''}`} aria-current={activeSection===target?'location':undefined} onClick={()=>setMobileNav(false)}>{label}</a>)}<HomeAccountMenu user={currentUser} onLogin={onOpenLogin} onProfile={() => onNavigate?.('profile')} onLogout={onLogout} /></div><NotificationBell onNavigate={onNavigate}/></nav>
 <main className="history-content"><div className="history-intro"><h2>Khám phá lịch sử qua học liệu đã duyệt</h2><p>Giáo viên biên soạn từ tài liệu nguồn; quản trị viên kiểm tra trước khi mở cho học sinh.</p></div><Load {...catalog}/>
 <div className="history-layout"><div className="history-main-column">
 <SectionPanel id="featured" title="Bài đọc đã xuất bản" className="featured-panel"><div className="history-feature-grid"><article className="history-feature"><img className="history-photo history-photo--feature" src={illustration} alt="Hình minh họa giao diện lịch sử"/><p className="history-caption">Hình minh họa</p><h3>{data?.documents[0]?.title||'Học liệu đang được biên soạn và thẩm định'}</h3><p>{data?.documents.length?'Mở cổng học sinh để chọn khối, bộ sách và đọc tài liệu nguồn.':'Học liệu sẽ hiển thị sau khi được duyệt.'}</p><div className="history-actions"><button className="history-button history-button--solid" onClick={()=>onOpenPortal('STUDENT')}>Vào cổng để đọc</button></div></article><div className="history-article-list" aria-label="Bài đọc đã duyệt">{data?.documents.slice(0,6).map(doc=><button key={doc.id} className="history-article" onClick={()=>setModal({title:doc.title,description:`Lớp ${doc.grade} • ${bookLabel(doc.textbook)}. Quyền sử dụng: ${doc.usage_rights}. Đăng nhập cổng học sinh để đọc và lưu trích dẫn.`})}><span className="history-tag">Đã duyệt • Lớp {doc.grade}</span><strong>{doc.title}</strong><span>{doc.textbook}</span></button>)}{data?.documents.length===0&&<p>Danh sách bài đọc hiện còn trống.</p>}</div></div></SectionPanel>
 <SectionPanel id="curriculum" title="Chương trình học" className="curriculum-panel"><div className="history-feature-grid history-feature-grid--curriculum"><div className="history-feature"><img className="history-photo history-photo--feature" src={timeline} alt="Minh họa dòng thời gian"/><h3>Kết nối các thời kỳ và sự kiện</h3><p>{data?`${data.periods.length} thời kỳ và ${data.topics.length} chủ đề trong khung hiện có.`:'Đang nạp khung chủ đề.'}</p></div><div className="history-periods">{data?.periods.map(p=><div key={p.id} className="history-period"><h3>{p.name}{/\d{4}\s*[–—-]\s*\d{4}/.test(p.name)?'':` · ${p.start_year}–${p.end_year}`}</h3><ul>{data.topics.filter(t=>t.period_id===p.id).map(t=><li key={t.id}>{t.title}</li>)}</ul></div>)}{data?.periods.length===0&&<p>Chưa có khung thời kỳ.</p>}<span className="history-tag">{data?data.approved_questions:'—'} câu hỏi đã được duyệt</span></div></div></SectionPanel>
 </div><aside className="history-sidebar"><SectionPanel id="portals" title="Cổng học tập">{([['Học sinh','STUDENT'],['Giáo viên','TEACHER'],['Quản trị viên','ADMIN']] as const).map(([label,role])=><button className="history-portal" key={role} aria-label={`Vào cổng ${label.toLowerCase()}`} onClick={()=>onOpenPortal(role)}><strong>{label}</strong></button>)}</SectionPanel>
 <SectionPanel id="sources" title="Nguồn học liệu đã duyệt"><ul className="history-source-list">{data?.documents.map(doc=><li key={doc.id}><a href={doc.source_url} target="_blank" rel="noreferrer">{doc.title}</a></li>)}</ul>{data?.documents.length===0&&<p>Chưa có nguồn học liệu được xuất bản.</p>}</SectionPanel>
 <SectionPanel id="guide" title="Hướng dẫn"><ul className="history-guide"><li>Đăng ký và xác thực tài khoản</li><li>Được phân vào lớp học</li><li>Chọn khối và bộ sách</li><li>Đọc tài liệu đã duyệt</li><li>Làm bài được giao và xem kết quả</li></ul><button className="history-button history-button--outline" onClick={guide}>Đọc hướng dẫn</button></SectionPanel>
 <SectionPanel title="Học liệu hiện có" className="history-program-summary"><p>{data?data.documents.length:'—'} tài liệu đã xuất bản</p><p>{data?data.approved_questions:'—'} câu hỏi đã duyệt</p><span>Nội dung đang được mở rộng theo quy trình kiểm tra nguồn.</span></SectionPanel></aside></div></main>
 <div className="history-footer-gap"/><footer className="history-footer" style={{'--footer-pattern':`url(${footerPattern})`} as CSSProperties}><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Học liệu có nguồn • Giáo viên biên soạn • Quản trị viên thẩm định</p><button className="history-button history-button--outline" onClick={guide}>Hướng dẫn sử dụng</button></div><div><h3>Ba cổng • Một hành trình tri thức</h3><p>Học sinh • Giáo viên • Quản trị viên</p></div></footer>
 {modal&&<dialog ref={dialog} className="history-modal-backdrop" aria-labelledby="history-modal-title" onCancel={e=>{e.preventDefault();setModal(null);}} onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null);}}><section className="history-modal"><button className="history-modal__close" onClick={()=>setModal(null)} aria-label="Đóng">Đóng</button><h2 id="history-modal-title">{modal.title}</h2><p>{modal.description}</p><button className="history-button history-button--solid" onClick={()=>{setModal(null);onOpenPortal('STUDENT');}}> Mở cổng học sinh</button></section></dialog>}
 </div>;
}
