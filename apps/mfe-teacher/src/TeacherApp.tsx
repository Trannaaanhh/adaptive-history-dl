import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import QuestionBankPage from './QuestionBankPage';
import TeacherAiAssistantPage from './TeacherAiAssistantPage';
import TeacherClassAssignmentPage from './TeacherClassAssignmentPage';
import TeacherMediaLibraryPage from './TeacherMediaLibraryPage';
import TeacherClassOverviewPage from './TeacherClassOverviewPage';
import TeacherKnowledgeGraphPage from './TeacherKnowledgeGraphPage';

export default function TeacherApp({role='TEACHER',activeTab='heatmap',onNavigate}: Partial<RemoteAppProps>) {
if (role === 'TEACHER' && activeTab === 'dag') {
  return <TeacherKnowledgeGraphPage />;
}
if (role === 'TEACHER' && (activeTab === 'heatmap' || activeTab === 'report' || activeTab === 'reports' || activeTab === 'bao-cao' || activeTab === 'tong-quan')) {
  return <TeacherClassOverviewPage onNavigate={onNavigate} />;
}
if (role === 'TEACHER' && (activeTab === 'library' || activeTab === 'media' || activeTab === 'tu-lieu')) {
  return <TeacherMediaLibraryPage onNavigate={onNavigate} />;
}
if (role === 'TEACHER' && (activeTab === 'classes' || activeTab === 'assign' || activeTab === 'assignment' || activeTab === 'lop-hoc')) {
  return <TeacherClassAssignmentPage onNavigate={onNavigate} />;
}
if (role === 'TEACHER' && (activeTab === 'assistant' || activeTab === 'ai' || activeTab === 'tutor' || activeTab === 'tro-ly')) {
  return <TeacherAiAssistantPage onNavigate={onNavigate} />;
}
if (role === 'TEACHER' && (activeTab === 'bank' || activeTab === 'questions' || activeTab === 'question-bank')) {
  return <QuestionBankPage onNavigate={onNavigate} />;
}
return <div data-remote="mfe-teacher"><p role="note" style={{marginBottom:16}}>Bản xem trước Tuần 3 · Số liệu minh họa</p>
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



</div>;}
