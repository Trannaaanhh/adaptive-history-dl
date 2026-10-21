import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import ProfileSecurityPage from './ProfileSecurityPage';
import KnowledgeMapPage from './KnowledgeMapPage';
import LessonDetailPage from './LessonDetailPage';
import CatExamPage from './CatExamPage';
import CatResultPage from './CatResultPage';
import ReviewThreeMinPage from './ReviewThreeMinPage';
import ArtifactScannerPage from './ArtifactScannerPage';
import HistoryChatPage from './HistoryChatPage';
import StudyNotebookPage from './StudyNotebookPage';
import AssignmentsProgressPage from './AssignmentsProgressPage';

export default function PortalApp({role='STUDENT',activeTab='map',onNavigate}: Partial<RemoteAppProps>) {
const topicIdFromUrl = new URLSearchParams(window.location.search).get('topicId')?.trim();
const catView = new URLSearchParams(window.location.search).get('catView');
if (role === 'STUDENT' && activeTab === 'map' && catView === 'exam') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map' && catView === 'result') return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'profile') return <ProfileSecurityPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map' && topicIdFromUrl) return <LessonDetailPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'map') return <KnowledgeMapPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'lessons') return <LessonDetailPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && activeTab === 'cat') return <CatExamPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'cat-result' || activeTab === 'result')) return <CatResultPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'assignments' || activeTab === 'progress' || activeTab === 'tasks' || activeTab === 'homework' || activeTab === 'cat-progress')) return <AssignmentsProgressPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'review' || activeTab === 'review-3min')) return <ReviewThreeMinPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'scanner' || activeTab === 'scan')) return <ArtifactScannerPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'chat' || activeTab === 'tutor' || activeTab === 'companion')) return <HistoryChatPage onNavigate={onNavigate} />;
if (role === 'STUDENT' && (activeTab === 'notebook' || activeTab === 'notes')) return <StudyNotebookPage onNavigate={onNavigate} />;
return <div data-remote="mfe-portal"><p role="note" style={{marginBottom:16, color: '#2E7D32', fontWeight: 600}}>Hệ thống Học tập Thích ứng • Kết nối trực tiếp CSDL</p>
          {/* VIEW: STUDENT - KNOWLEDGE TREE */}
          {role === 'STUDENT' && activeTab === 'map' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', marginBottom: 6 }}>Bản Đồ Cây Tri Thức Lịch Sử</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    Các nút tri thức cập nhật theo độ thuần thục thực tế từ CSDL: 
                    🟢 Đã vững (&ge;80%) &nbsp;|&nbsp; 🟡 Cần ôn (60-79%) &nbsp;|&nbsp; 🔴 Hổng kiến thức (&lt;60%) &nbsp;|&nbsp; ⚪ Chưa mở khóa
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button style={{ background: 'var(--primary-red)', color: '#fff', padding: '10px 18px', borderRadius: 8, fontWeight: 600 }}>
                    Làm Bài Test Thích Ứng
                  </button>
                </div>
              </div>

              {/* MOCK MAP CANVAS */}
              <div className="glass-card" style={{ minHeight: 480, position: 'relative', overflow: 'hidden', background: '#070b14' }}>
                <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 10, background: 'rgba(19, 27, 46, 0.85)', padding: '8px 14px', borderRadius: 8, fontSize: '0.8rem', border: '1px solid var(--border-glass)' }}>
                  Giai đoạn: <strong>Kháng chiến chống thực dân Pháp (1945 - 1954)</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: 440, gap: 32, flexWrap: 'wrap' }}>
                  <div style={{ background: '#131b2e', border: '2px solid #10b981', padding: '16px 20px', borderRadius: 12, textAlign: 'center', boxShadow: '0 0 16px rgba(16, 185, 129, 0.2)' }}>
                    <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>🟢 92% THÀNH THẠO</div>
                    <div style={{ fontWeight: 700, marginTop: 4 }}>Cách mạng Tháng Tám (1945)</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Đã hoàn thành 5/5 câu CAT</div>
                  </div>

                  <div style={{ color: 'var(--text-dim)', fontSize: '1.4rem' }}>&rarr;</div>

                  <div style={{ background: '#131b2e', border: '2px solid #f59e0b', padding: '16px 20px', borderRadius: 12, textAlign: 'center', boxShadow: '0 0 16px rgba(245, 158, 11, 0.2)' }}>
                    <div style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>🟡 68% CẦN ÔN LẠI</div>
                    <div style={{ fontWeight: 700, marginTop: 4 }}>Chiến dịch Việt Bắc (1947)</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Cần bổ sung ý nghĩa chiến lược</div>
                  </div>

                  <div style={{ color: 'var(--text-dim)', fontSize: '1.4rem' }}>&rarr;</div>

                  <div style={{ background: '#131b2e', border: '2px solid #ef4444', padding: '16px 20px', borderRadius: 12, textAlign: 'center', boxShadow: '0 0 16px rgba(239, 68, 68, 0.2)' }}>
                    <div style={{ fontSize: '0.75rem', color: '#ef4444', fontWeight: 700 }}>🔴 45% HỔNG KIẾN THỨC</div>
                    <div style={{ fontWeight: 700, marginTop: 4 }}>Chiến dịch Điện Biên Phủ (1954)</div>
                    <button style={{ marginTop: 8, background: '#ef4444', color: '#fff', fontSize: '0.75rem', padding: '4px 10px', borderRadius: 6 }}>
                      Nhận Gói Ôn 3 Phút
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: STUDENT - CAT EXAM */}
          {role === 'STUDENT' && activeTab === 'cat' && (
            <div className="glass-card" style={{ maxWidth: 760, margin: '0 auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid var(--border-glass)', paddingBottom: 16 }}>
                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--primary-gold)', fontWeight: 700, textTransform: 'uppercase' }}>
                    BÀI THI THÍCH ỨNG (CAT ENGINE - 3PL IRT)
                  </span>
                  <h3 style={{ fontSize: '1.2rem', marginTop: 4 }}>Chủ đề: Chiến dịch Điện Biên Phủ (1954)</h3>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Câu hỏi 2 / 5</div>
                  <div style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: 700 }}>Độ khó &theta;: +0.40 (Vừa)</div>
                </div>
              </div>

              <div style={{ fontSize: '1.05rem', lineHeight: 1.6, marginBottom: 24, fontWeight: 500 }}>
                Đại tướng Võ Nguyên Giáp đã có quyết định lịch sử nào thay đổi phương châm tác chiến trong chiến dịch Điện Biên Phủ?
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  'A. Từ "Đánh nhanh, thắng nhanh" sang "Đánh chắc, tiến chắc"',
                  'B. Từ "Đánh chắc, tiến chắc" sang "Đánh nhanh, thắng nhanh"',
                  'C. Chuyển sang đánh tiêu hao bằng pháo binh tầm xa',
                  'D. Chuyển toàn bộ lực lượng về bảo vệ hậu phương Tây Bắc'
                ].map((opt, idx) => (
                  <button 
                    key={idx}
                    style={{
                      padding: '16px 20px',
                      background: idx === 0 ? 'rgba(218, 37, 29, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      border: idx === 0 ? '1px solid var(--primary-red)' : '1px solid var(--border-glass)',
                      borderRadius: 10,
                      textAlign: 'left',
                      color: idx === 0 ? '#ff8585' : 'var(--text-main)',
                      fontSize: '0.95rem'
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 28, display: 'flex', justifyContent: 'flex-end' }}>
                <button style={{ background: 'var(--primary-red)', color: '#fff', padding: '12px 28px', borderRadius: 8, fontWeight: 700 }}>
                  Xác Nhận Đáp Án
                </button>
              </div>
            </div>
          )}


{!['map','cat'].includes(activeTab) && <div className="glass-card">Tính năng này sẽ được phát triển ở các tuần tiếp theo.</div>}
</div>;}
