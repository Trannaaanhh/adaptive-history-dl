import React from 'react';

export const DongSonWatermarkSvg: React.FC<{ className?: string }> = ({ className }) => (
  /* TODO: Replace with Figma raster export giaoan.png / image.png when asset is added to repo */
  <svg
    className={className}
    viewBox="0 0 400 400"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="200" cy="200" r="192" stroke="currentColor" strokeWidth="3" />
    <circle cx="200" cy="200" r="172" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
    <circle cx="200" cy="200" r="144" stroke="currentColor" strokeWidth="2" />
    <circle cx="200" cy="200" r="110" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 8" />
    <circle cx="200" cy="200" r="76" stroke="currentColor" strokeWidth="2" />
    <circle cx="200" cy="200" r="42" stroke="currentColor" strokeWidth="2" />
    {/* 12-point Đông Sơn Sun Star */}
    <polygon
      points="200,162 206,184 226,174 214,193 238,200 214,207 226,226 206,216 200,238 194,216 174,226 186,207 162,200 186,193 174,174 194,184"
      fill="currentColor"
    />
  </svg>
);

export const HistoricalBanner: React.FC = () => {
  return (
    <header className="hist-banner" role="banner">
      {/* TODO: Replace placeholder monument SVG with Figma asset TUONG.png when provided */}
      <svg
        className="hist-banner__monument"
        viewBox="0 0 360 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M20 260L65 150L95 162L135 65L168 85L195 155L255 190L310 260H20Z"
          fill="#FFE5B2"
          fillOpacity="0.28"
        />
        <path
          d="M135 65V18L212 36L135 56"
          stroke="#FFE5B2"
          strokeWidth="4"
          fill="#FFE5B2"
          fillOpacity="0.45"
        />
      </svg>

      <div className="hist-banner__inner">
        <div className="hist-banner__intro">
          CỔNG HỌC TẬP THÍCH ỨNG • LỊCH SỬ VIỆT NAM
        </div>
        <h1 className="hist-banner__title">HÀNH TRÌNH LỊCH SỬ VIỆT NAM</h1>
        <p className="hist-banner__tagline">
          Hiểu quá khứ • Kết nối tri thức • Vững bước tương lai
        </p>
      </div>

      {/* TODO: Replace placeholder bronze drum SVG with Figma asset image.png when provided */}
      <DongSonWatermarkSvg className="hist-banner__drum" />
    </header>
  );
};
