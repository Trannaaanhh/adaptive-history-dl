import React from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';
import AdminRbacPage from './AdminRbacPage';
import AdminSystemMonitorPage from './AdminSystemMonitorPage';
import { AdminAuditLogsPage } from './AdminAuditLogsPage';
import { AdminGuardrailsPage } from './AdminGuardrailsPage';

export default function AdminApp({role='ADMIN',activeTab='users',onNavigate,currentUser}: Partial<RemoteAppProps>) {
if (role === 'ADMIN' && (activeTab === 'guardrails' || activeTab === 'an-toan' || activeTab === 'safety')) {
  return <AdminGuardrailsPage onNavigate={onNavigate} />;
}
if (role === 'ADMIN' && (activeTab === 'audit' || activeTab === 'logs' || activeTab === 'nhat-ky')) {
  return <AdminAuditLogsPage onNavigate={onNavigate} />;
}
if (role === 'ADMIN' && (activeTab === 'monitor' || activeTab === 'system' || activeTab === 'giam-sat' || activeTab === 'health')) {
  return <AdminSystemMonitorPage onNavigate={onNavigate} />;
}
if (role === 'ADMIN' && (activeTab === 'users' || activeTab === 'rbac' || activeTab === 'tai-khoan')) {
  return <AdminRbacPage onNavigate={onNavigate} currentUser={currentUser} />;
}
return <div data-remote="mfe-admin"><p role="note" style={{marginBottom:16, color: '#2E7D32', fontWeight: 600}}>Cổng Quản trị viên • Dữ liệu kết nối CSDL trực tiếp</p>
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
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Schema Tuần 3: 26 bảng ứng dụng</div>
                  </div>
                  <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight: 600 }}>Bản xem trước</span>
                </div>
                <div style={{ padding: 14, background: 'rgba(255, 255, 255, 0.02)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Hàng rào an toàn (Guardrails Anti-Hallucination)</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Bộ lọc từ khóa đầu vào; kiểm chứng nội dung sẽ phát triển sau</div>
                  </div>
                  <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight: 600 }}>Bản xem trước</span>
                </div>
              </div>
            </div>
          )}


</div>;}
