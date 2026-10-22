import { useEffect, useState, type CSSProperties } from 'react';
import { api, type CATResult, type RemoteAppProps } from '@adaptive-history/shared-types';
import PortalNavBar from './PortalNavBar';
import { lastCatId, navigateCat, stopLabels } from './catSession';
import './css/CatResultPage.css';

import paper from '../../shell/src/assets/figma-home/paper.png';
import historyMotif from '../../shell/src/assets/figma-home/history-motif.png';
import drum from '../../shell/src/assets/figma-home/drum.png';
import monument from '../../shell/src/assets/figma-home/monument.png';
import footerPattern from '../../shell/src/assets/figma-home/footer-pattern.png';

type ResultProps = Pick<RemoteAppProps, 'onNavigate'>;

export default function CatResultPage({ onNavigate }: ResultProps) {
  const [result, setResult] = useState<CATResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [empty, setEmpty] = useState(false);
  const [retry, setRetry] = useState(0);
  const go = (tab: string) => navigateCat(tab, onNavigate, result?.session.session_id);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      setEmpty(false);
      try {
        const id = lastCatId() || (await api.getLatestCat())?.session_id;
        if (!id) { if (active) setEmpty(true); return; }
        const data = await api.getCatResult(id);
        if (active) setResult(data);
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : 'Không tải được kết quả CAT.');
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [retry]);

  const session = result?.session;
  const optionText = (item: CATResult['items'][number], id: string | null) => {
    const option = item.question.options.find(candidate => candidate.id === id);
    return option ? `${option.option_key}. ${option.content}` : 'Không có phương án';
  };

  return <div className="result-page" style={{
    '--result-paper': `url(${paper})`, '--result-footer': `url(${footerPattern})`
  } as CSSProperties}>
    <header className="result-masthead">
      <img className="result-masthead__statue" src={monument} alt="" />
      <img className="result-masthead__motif" src={historyMotif} alt="" />
      <img className="result-masthead__drum" src={drum} alt="" />
      <div className="result-masthead__inner">
        <p>CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM</p>
        <h1>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
        <span>Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai</span>
      </div>
    </header>
    <PortalNavBar activeTab="cat" onNavigate={go} />
    <main className="result-content">
      <div className="result-heading"><h2>Kết quả kiểm tra thích ứng</h2><p>Kết quả được tính từ toàn bộ câu trả lời trong phiên CAT.</p></div>
      {loading && <p role="status">Đang tải kết quả…</p>}
      {error && <div role="alert" className="cat-result-message">
        <p>{error}</p>
        <button className="result-button" onClick={() => setRetry(value => value + 1)}>Thử lại</button>
        <button className="result-button" onClick={() => go('cat')}>Tiếp tục bài kiểm tra</button>
      </div>}
      {empty && <div className="cat-result-message"><p>Bạn chưa có kết quả CAT.</p><button className="result-button" onClick={() => go('cat')}>Làm bài kiểm tra</button></div>}
      {!loading && !error && result && session && <>
        <section className="result-panel">
          <h3 className="result-panel__title">Tổng quan phiên kiểm tra</h3>
          <div className="result-panel__body">
            <div className="result-stats">
              <div className="result-stat"><span>Năng lực ước lượng θ</span><b data-testid="cat-theta">{session.current_theta?.toFixed(3) ?? '—'}</b></div>
              <div className="result-stat"><span>Độ bất định posterior SD</span><b data-testid="cat-posterior-sd">{session.posterior_sd?.toFixed(3) ?? '—'}</b></div>
              <div className="result-stat"><span>Số câu đã làm</span><b data-testid="cat-answered">{session.total_questions_answered}</b></div>
            </div>
            <p><strong>Lý do dừng: </strong>{session.stop_reason ? stopLabels[session.stop_reason] : 'Chưa có lý do dừng'}</p>
            <p data-testid="cat-precision">{session.precision_reached ? 'Đã đạt độ chính xác yêu cầu.' : 'Chưa đạt độ chính xác mục tiêu.'}</p>
            <p>Ngưỡng độ bất định: {session.config.precision_threshold} · Mô hình {session.config.irt_model} · Đúng {result.correct_count}/{session.total_questions_answered} câu.</p>
            <p>Tổng thời gian trả lời: {result.total_response_time_seconds} giây · Kết thúc {result.completed_at ? new Date(result.completed_at).toLocaleString('vi-VN') : '—'}.</p>
            <p className="cat-result-note">θ là năng lực trên thang IRT, không phải phần trăm thành thạo.
              {result.items.some(item => item.irt_parameters.status === 'ASSUMED') && ' Phiên có sử dụng tham số câu hỏi giả định; cần dữ liệu thực tế để hiệu chỉnh.'}</p>
            <div className="result-actions">
              <button className="result-button result-button--solid" onClick={() => go('cat')}>Quay lại bài kiểm tra</button>
              <button className="result-button" onClick={() => go('map')}>Bản đồ tri thức</button>
            </div>
          </div>
        </section>
        <section className="result-panel">
          <h3 className="result-panel__title">Chi tiết câu trả lời</h3>
          <div className="result-panel__body cat-result-items">
            {result.items.map(item => <article key={item.question.id} className="cat-result-item">
              <h3>Câu {item.step_number}: {item.question.content}</h3>
              <p>{item.topic_title} · <strong>{item.is_correct ? 'Đúng' : 'Sai'}</strong> · {item.response_time_seconds} giây</p>
              <p>Bạn chọn: {optionText(item, item.selected_option_id)}</p>
              <p>Đáp án đúng: {optionText(item, item.correct_option_id)}</p>
              {item.explanation && <p>Giải thích: {item.explanation}</p>}
              <p className="cat-result-note">θ sau câu này: {item.theta.toFixed(3)} · Độ bất định: {item.posterior_sd.toFixed(3)}</p>
            </article>)}
          </div>
        </section>
      </>}
    </main>
    <footer className="result-footer"><div><h2>HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h2><p>Hệ thống Học tập Thích ứng Lịch sử Việt Nam</p></div></footer>
  </div>;
}
