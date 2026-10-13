import React from 'react';

export const HistoricalFooter: React.FC = () => {
  return (
    <>
      <div className="hist-footer-spacer" aria-hidden="true" />
      <footer className="hist-footer" role="contentinfo">
        <div className="hist-footer__inner">
          <div className="hist-footer__col-left">
            <div className="hist-footer__title">HÀNH TRÌNH LỊCH SỬ VIỆT NAM</div>
            <div className="hist-footer__text">
              Chương trình Lịch sử • 1945–1954 &amp; 1954–1975
            </div>
            <div className="hist-footer__subtext">
              Hướng dẫn sử dụng | Điều khoản | Chính sách bảo mật
            </div>
          </div>

          <div className="hist-footer__col-right">
            <div className="hist-footer__subtitle">
              Ba cổng • Một hành trình tri thức
            </div>
            <div className="hist-footer__text">
              Học sinh • Giáo viên • Quản trị viên
            </div>
            <div className="hist-footer__subtext">
              Giao diện minh họa cho hoạt động học tập
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
