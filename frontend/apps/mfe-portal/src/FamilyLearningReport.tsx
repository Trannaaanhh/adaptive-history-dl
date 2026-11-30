import type {FormEvent} from 'react';
import {statusLabel} from '../../shell/src/components/SchoolContext';
export type Room={id:string;name:string;school_year:string;grade:number;textbook:string};
export type Topic={id:string;title:string;score:number|null;assessed_at:string|null};
export type Report={student_id:string;full_name:string;topics:Topic[];gaps:Topic[];assignments:{id:string;title:string;status:string;score:number|null;submitted_at:string|null}[];recent_tests:{completed_at:string;questions:number}[];parent_links?:{id:string;parent_name:string;relationship:string;status:string}[]};
export const relationship=(s:string)=>({FATHER:'Cha',MOTHER:'Mẹ',GUARDIAN:'Người giám hộ'}[s]||s);
export const percent=(v:number|null)=>v===null?'Chưa đánh giá':`${Math.round(v*100)}%`;
export function fields(e:FormEvent<HTMLFormElement>){e.preventDefault();const result:Record<string,string>={};new FormData(e.currentTarget).forEach((v,k)=>{result[k]=String(v);});return result;}
export default function LearningReport({report}:{report:Report}){return <>
 <p className="school-model-note">Mức độ nắm bài là ước lượng từ mô hình thử nghiệm. Điểm trống nghĩa là chưa đánh giá. Báo cáo chỉ phản ánh môn Lịch sử.</p>
 <section><h3>Cần đồng hành cùng con</h3>{report.gaps.length?<ul>{report.gaps.map(t=><li key={t.id}>{t.title}: {percent(t.score)} — nhắc con xem lại bài học và trao đổi với giáo viên.</li>)}</ul>:<p>Chưa ghi nhận chủ đề có điểm dưới 60%. Khi chưa có điểm, hệ thống chưa đủ cơ sở kết luận.</p>}</section>
 <section><h3>Mức độ nắm vững theo chủ đề</h3><div className="family-topic-list">{report.topics.map(t=><div key={t.id}><span>{t.title}</span><strong>{percent(t.score)}</strong>{t.score!==null&&<meter min={0} max={1} value={t.score} aria-label={t.title}/>}<small>{t.assessed_at?new Date(t.assessed_at).toLocaleString('vi-VN'):'Chưa có lần đánh giá'}</small></div>)}</div></section>
 <section><h3>Bài tập của lớp</h3>{report.assignments.length?report.assignments.map(a=><article key={a.id}><strong>{a.title}</strong><p>{statusLabel(a.status)} · Điểm: {a.score===null?'Chưa có':a.score}</p></article>):<p>Chưa có bài tập được giao cho học sinh trong lớp này.</p>}</section>
 <section><h3>Các lần kiểm tra gần đây</h3>{report.recent_tests.length?report.recent_tests.map((t,i)=><p key={i}>{new Date(t.completed_at).toLocaleString('vi-VN')} · {t.questions} câu</p>):<p>Chưa có bài kiểm tra hoàn thành.</p>}<p>Chưa có dữ liệu chuyên cần, điểm môn khác hoặc biểu đồ bốn mức nhận thức.</p></section>
 </>;}
