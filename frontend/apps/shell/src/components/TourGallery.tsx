import {useEffect, useState} from 'react';
import {MapPin, Rotate3D, Search} from 'lucide-react';
import {SectionPanel} from './SectionPanel';
import catalog from '../data/tours.json';
import './Tours.css';

export type Tour = {
  id: string;
  slug: string;
  title: string;
  address: string;
  thumbnail: string;
  viewer: string;
  status: 'pending' | 'ready';
};
export const tours = catalog as Tour[];

function normalize(text: string) {
  return text.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLocaleLowerCase('vi');
}

export default function TourGallery({onOpen}: {onOpen: (slug: string) => void}) {
  const [query, setQuery] = useState(() => {
    try {
      return sessionStorage.getItem('history-tour-query') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('history-tour-query', query);
    } catch {
      // Browsing and searching also work when browser storage is disabled.
    }
  }, [query]);

  const available = tours.filter(tour => tour.status === 'ready');
  const matches = available.filter(tour => normalize(tour.title).includes(normalize(query.trim())));

  return (
    <SectionPanel id="tours" title="Tham quan 360°" className="tour-gallery">
      <div className="tour-gallery__toolbar">
        <p>Khám phá di tích và bảo tàng qua không gian 360°.</p>
        <label className="tour-search">
          <Search size={18} aria-hidden="true"/>
          <span className="tour-sr-only">Tìm địa điểm</span>
          <input
            type="search"
            placeholder="Tìm tên địa điểm…"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
      </div>
      {matches.length > 0 ? (
        <div className="tour-grid">
          {matches.map(tour => (
            <a
              className="tour-card"
              key={tour.id}
              href={'/?view=tour&tour=' + encodeURIComponent(tour.slug)}
              onClick={event => {
                if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                  event.preventDefault();
                  onOpen(tour.slug);
                }
              }}
            >
              <div className="tour-card__image">
                <img src={tour.thumbnail} alt={tour.title} loading="lazy" decoding="async"/>
                <span className="tour-card__badge"><Rotate3D size={20} aria-hidden="true"/>360°</span>
              </div>
              <div className="tour-card__body">
                <h3>{tour.title}</h3>
                <p><MapPin size={15} aria-hidden="true"/>{tour.address}</p>
                <span className="tour-card__action">Khám phá địa điểm →</span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <p className="tour-empty" role="status">
          {available.length > 0
            ? 'Không tìm thấy địa điểm phù hợp. Hãy thử tên khác.'
            : 'Các địa điểm đang được chuẩn bị. Bạn có thể quay lại để khám phá sau.'}
        </p>
      )}
    </SectionPanel>
  );
}
