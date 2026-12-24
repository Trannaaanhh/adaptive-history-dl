import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {ArrowLeft, Maximize, RotateCw} from 'lucide-react';
import {HistoryMasthead, HistoryFooter} from '../components/HistoryChrome';
import {tours} from '../components/TourGallery';
import paper from '../assets/figma-home/paper.webp';
import pattern from '../assets/figma-home/pattern.webp';

export default function TourPage({slug, onBack}: {slug: string; onBack: () => void}) {
  const tour = tours.find(item => item.slug === slug && item.status === 'ready');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  // The immutable photograph URL changes when a new tour snapshot is published.
  const viewerUrl = tour
    ? tour.viewer + '?revision=' + encodeURIComponent(tour.thumbnail) + '&retry=' + attempt
    : '';
  const frame = useRef<HTMLIFrameElement>(null);
  const viewer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setState('loading');
    setError('');
    if (!tour) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState('error');
      controller.abort();
    }, 45000);

    fetch(viewerUrl, {method: 'HEAD', signal: controller.signal})
      .then(response => {
        if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
          throw new Error('Viewer unavailable');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('error');
      });

    // The export wrapper forwards readiness only from its own krpano frame.
    const loaded = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data?.type === 'history-tour-ready') {
        clearTimeout(timer);
        setState('ready');
      }
    };
    addEventListener('message', loaded);

    return () => {
      controller.abort();
      clearTimeout(timer);
      removeEventListener('message', loaded);
    };
  }, [tour, viewerUrl]);

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await viewer.current?.requestFullscreen();
    } catch {
      setError('Trình duyệt chưa cho phép mở toàn màn hình.');
    }
  }

  return (
    <div
      className="history-home history-public-home tour-page"
      style={{'--paper-image': `url(${paper})`, '--pattern-image': `url(${pattern})`} as CSSProperties}
    >
      <HistoryMasthead eyebrow="CỔNG HỌC TẬP • LỊCH SỬ VIỆT NAM"/>
      <main className="history-content">
        <div className="tour-page__toolbar">
          <button className="history-button history-button--outline" onClick={onBack}>
            <ArrowLeft size={17}/>Về danh sách
          </button>
          <h1>{tour?.title || 'Địa điểm chưa sẵn sàng'}</h1>
          {tour && (
            <button className="history-button history-button--solid" onClick={() => void fullscreen()}>
              <Maximize size={17}/>Toàn màn hình
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {tour ? (
          <div className="tour-viewer" ref={viewer}>
            {state !== 'ready' && (
              <div className="tour-viewer__status" role={state === 'error' ? 'alert' : 'status'}>
                {state === 'loading' ? <p>Đang mở không gian tham quan…</p> : (
                  <>
                    <p>Chưa mở được địa điểm. Hãy kiểm tra kết nối và thử lại.</p>
                    <button className="history-button history-button--solid" onClick={() => setAttempt(value => value + 1)}>
                      <RotateCw size={17}/>Thử lại
                    </button>
                  </>
                )}
              </div>
            )}
            <iframe
              ref={frame}
              key={slug + attempt}
              src={viewerUrl}
              title={'Tham quan ' + tour.title}
              allow="fullscreen; accelerometer; gyroscope; xr-spatial-tracking"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups"
              onError={() => setState('error')}
            />
          </div>
        ) : <p className="tour-empty">Địa điểm này đang được chuẩn bị hoặc đường dẫn chưa chính xác.</p>}
      </main>
      <HistoryFooter/>
    </div>
  );
}
