import React, { Component, lazy, Suspense, useEffect, useState } from 'react';
import type { RemoteAppProps } from '@adaptive-history/shared-types';

const Portal = lazy(() =>
  import('portal/PortalApp').catch(() => import('../../mfe-portal/src/PortalApp'))
);
const Teacher = lazy(() =>
  import('teacher/TeacherApp').catch(() => import('../../mfe-teacher/src/TeacherApp'))
);
const Admin = lazy(() =>
  import('admin/AdminApp').catch(() => import('../../mfe-admin/src/AdminApp'))
);

class RemoteBoundary extends Component<React.PropsWithChildren<{ tabKey?: string }>, { failed: boolean; error: any }> {
  state = { failed: false, error: null };

  static getDerivedStateFromError(error: any) {
    console.error('[RemoteBoundary] Caught error:', error);
    return { failed: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.warn('[RemoteBoundary] Stack:', errorInfo?.componentStack);
  }

  componentDidUpdate(prevProps: React.PropsWithChildren<{ tabKey?: string }>) {
    if (this.state.failed && prevProps.tabKey !== this.props.tabKey) {
      this.setState({ failed: false, error: null });
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <div style={{ padding: '24px', margin: '20px auto', maxWidth: '1200px', background: 'rgba(255,251,242,0.9)', borderRadius: '12px', border: '1px solid rgba(195,66,63,0.3)', color: '#302a23' }}>
          <p style={{ margin: 0, fontWeight: 600, color: '#c3423f' }}>
            Đang tải dữ liệu không gian làm việc...
          </p>
          <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#7c7468' }}>
            Vui lòng chọn tab chức năng trên thanh điều hướng để tiếp tục làm việc.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function RemoteView(props: RemoteAppProps) {
  const View = props.role === 'STUDENT' ? Portal : props.role === 'TEACHER' ? Teacher : Admin;
  return (
    <RemoteBoundary key={`${props.role}-${props.activeTab}`} tabKey={props.activeTab}>
      <Suspense fallback={<p role="status" style={{ padding: 24, textAlign: 'center', color: '#7c7468' }}>Đang tải phân hệ…</p>}>
        <View {...props} />
      </Suspense>
    </RemoteBoundary>
  );
}

export function ServiceStatus({ label, url }: { label: string; url: string }) {
  const [status, setStatus] = useState('Đang kiểm tra');
  useEffect(() => {
    let disposed = false;
    const controllers = new Set<AbortController>();
    async function poll() {
      const controller = new AbortController();
      controllers.add(controller);
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(url + '/ready', { signal: controller.signal });
        const body = await res.json();
        if (!disposed) setStatus(res.ok && body.status === 'READY' ? 'Sẵn sàng' : 'Chưa sẵn sàng');
      } catch {
        if (!disposed) setStatus('Mất kết nối');
      } finally {
        clearTimeout(timeout);
        controllers.delete(controller);
      }
    }
    void poll();
    const interval = setInterval(poll, 10000);
    return () => {
      disposed = true;
      clearInterval(interval);
      controllers.forEach((c) => c.abort());
    };
  }, [url]);
  return <span role="status" style={{ color: status === 'Sẵn sàng' ? '#10b981' : '#f59e0b' }}>{label}: {status}</span>;
}
