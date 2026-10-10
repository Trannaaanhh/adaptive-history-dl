import React, { useState } from 'react';
import { 
  Compass, BookOpen, BrainCircuit, Camera, MessageSquare, 
  Layers, Users, ShieldAlert, BarChart3, CheckCircle2, 
  Flame, Sparkles, Send, Award
} from 'lucide-react';

type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export default function App() {
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [activeTab, setActiveTab] = useState<string>('map');

  return (
    <div className="shell-container">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">
        <div className="brand-badge">
          <div className="brand-logo-box">LS</div>
          <div>
            <div className="brand-title">Lịch Sử Thích Ứng</div>
            <div className="brand-subtitle">PTIT Deep Learning LMS</div>
          </div>
        </div>

        {/* ROLE SWITCHER */}
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: 6, fontWeight: 700 }}>
            CHUYỂN VAI TRÒ DEMO (3 ACTORS)
          </div>
          <div className="role-switcher">
            <button 
              className={`role-tab-btn ${role === 'STUDENT' ? 'active' : ''}`}
              onClick={() => { setRole('STUDENT'); setActiveTab('map'); }}
            >
              Học Sinh
            </button>
            <button 
              className={`role-tab-btn ${role === 'TEACHER' ? 'active' : ''}`}
              onClick={() => { setRole('TEACHER'); setActiveTab('dag'); }}
            >
              Giáo Viên
            </button>
            <button 
              className={`role-tab-btn ${role === 'ADMIN' ? 'active' : ''}`}
              onClick={() => { setRole('ADMIN'); setActiveTab('users'); }}
            >
              Quản Trị
            </button>
          </div>
        </div>

        {/* DYNAMIC NAV MENU ACCORDING TO ROLE */}
        <nav className="nav-menu">
          {role === 'STUDENT' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
                onClick={() => setActiveTab('map')}
              >
                <Compass size={18} /> Cây Tri Thức Đổi Màu
              </button>
              <button 
                className={`nav-item ${activeTab === 'cat' ? 'active' : ''}`}
                onClick={() => setActiveTab('cat')}
              >
                <BrainCircuit size={18} /> Kiểm Tra Thích Ứng (CAT)
              </button>
              <button 
                className={`nav-item ${activeTab === 'scanner' ? 'active' : ''}`}
                onClick={() => setActiveTab('scanner')}
              >
                <Camera size={18} /> Quét Ảnh Tư Liệu (RAG)
              </button>
              <button 
                className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
                onClick={() => setActiveTab('chat')}
              >
                <MessageSquare size={18} /> Trợ Lý & Nhập Vai AI
              </button>
            </>
          )}

          {role === 'TEACHER' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'dag' ? 'active' : ''}`}
                onClick={() => setActiveTab('dag')}
              >
                <Layers size={18} /> Quản Lý Cây Sự Kiện (DAG)
              </button>
              <button 
                className={`nav-item ${activeTab === 'bank' ? 'active' : ''}`}
                onClick={() => setActiveTab('bank')}
              >
                <BookOpen size={18} /> Ngân Hàng Câu Hỏi IRT
              </button>
              <button 
                className={`nav-item ${activeTab === 'heatmap' ? 'active' : ''}`}
                onClick={() => setActiveTab('heatmap')}
              >
                <BarChart3 size={18} /> Heatmap Độ Hiểu Bài Của Lớp
              </button>
              <button 
                className={`nav-item ${activeTab === 'assign' ? 'active' : ''}`}
                onClick={() => setActiveTab('assign')}
              >
                <Send size={18} /> 1-Click Giao Bài Phân Hóa
              </button>
            </>
          )}

          {role === 'ADMIN' && (
            <>
              <button 
                className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={18} /> Quản Lý Người Dùng & RBAC
              </button>
              <button 
                className={`nav-item ${activeTab === 'audit' ? 'active' : ''}`}
                onClick={() => setActiveTab('audit')}
              >
                <BarChart3 size={18} /> Nhật Ký Hệ Thống (Audit Logs)
              </button>
              <button 
                className={`nav-item ${activeTab === 'guardrails' ? 'active' : ''}`}
                onClick={() => setActiveTab('guardrails')}
              >
                <ShieldAlert size={18} /> Hàng Rào Dữ Liệu Guardrails
              </button>
            </>
          )}
        </nav>

        {/* USER PROFILE INFO */}
        <div className="user-profile-strip">
          <div className="avatar" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {role === 'STUDENT' ? 'Nguyễn Văn Hùng' : (role === 'TEACHER' ? 'Cô Trần Thị Thu Hà' : 'Quản Trị Viên PTIT')}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {role === 'STUDENT' ? 'Học sinh Lớp 12A1' : (role === 'TEACHER' ? 'Giáo viên Lịch sử' : 'Super Admin')}
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="main-content">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              {role === 'STUDENT' && 'PHÂN HỆ HỌC SINH (STUDENT PORTAL)'}
              {role === 'TEACHER' && 'PHÂN HỆ GIÁO VIÊN (TEACHER STUDIO)'}
              {role === 'ADMIN' && 'PHÂN HỆ QUẢN TRỊ VIÊN (ADMIN CONSOLE)'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#10b981' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
              FastAPI Core :8000 Online
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#38bdf8' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', display: 'inline-block' }} />
              AI Engine :8001 Sẵn sàng
            </div>
          </div>
        </header>

        <section className="page-body">
          {/* VIEW: STUDENT - KNOWLEDGE TREE */}
          {role === 'STUDENT' && activeTab === 'map' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', marginBottom: 6 }}>Bản Đồ Cây Tri Thức Lịch Sử (React Flow DAG)</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    Các nút tự động đổi màu theo mức độ thành thạo tính từ mô hình Deep Learning: 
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

          {/* VIEW: TEACHER - HEATMAP */}
          {role === 'TEACHER' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div className="glass-card">
                <h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>Báo Cáo Mức Độ Hiểu Bài Của Lớp (Class Heatmap)</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  Lớp 12A1 &bull; 40 Học sinh &bull; Phân tích tự động từ 1.250 lượt tương tác bài thi thích ứng CAT.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginTop: 20 }}>
                  <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid #10b981', padding: 16, borderRadius: 10 }}>
                    <div style={{ fontSize: '0.8rem', color: '#10b981' }}>THÀNH THẠO (XANH)</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4 }}>24</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>60% sĩ số lớp</div>
                  </div>
                  <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid #f59e0b', padding: 16, borderRadius: 10 }}>
                    <div style={{ fontSize: '0.8rem', color: '#f59e0b' }}>CẦN ÔN TẬP (VÀNG)</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4 }}>11</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>27.5% sĩ số lớp</div>
                  </div>
                  <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', padding: 16, borderRadius: 10 }}>
                    <div style={{ fontSize: '0.8rem', color: '#ef4444' }}>HỔNG KIẾN THỨC (ĐỎ)</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4 }}>5</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>12.5% sĩ số lớp</div>
                  </div>
                  <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #38bdf8', padding: 16, borderRadius: 10, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <button style={{ background: '#ef4444', color: '#fff', padding: '10px 14px', borderRadius: 8, fontWeight: 700, fontSize: '0.85rem' }}>
                      1-Click Giao Bài Cho 5 Bạn Đỏ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: ADMIN - RBAC */}
          {role === 'ADMIN' && (
            <div className="glass-card">
              <h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>Quản Trị Hệ Thống & Hàng Rào Dữ Liệu Guardrails</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Giám sát an toàn thông tin lịch sử môn học & phân quyền RBAC 3 nhóm người dùng.
              </p>
              <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ padding: 14, background: 'rgba(255, 255, 255, 0.02)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Cơ sở dữ liệu: PostgreSQL 16 + pgvector</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>26 bảng dữ liệu đã nạp 162 bản ghi chuẩn hóa</div>
                  </div>
                  <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight: 600 }}>Hoạt động tốt</span>
                </div>
                <div style={{ padding: 14, background: 'rgba(255, 255, 255, 0.02)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Hàng rào an toàn (Guardrails Anti-Hallucination)</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Chặn 100% Prompt Injection & phát ngôn xuyên tạc lịch sử</div>
                  </div>
                  <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight 600 }}>Đang kích hoạt</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
