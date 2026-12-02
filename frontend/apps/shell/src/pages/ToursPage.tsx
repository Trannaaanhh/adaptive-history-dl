import {useEffect} from 'react';
import type {AuthUser} from '@adaptive-history/shared-types';
import {HistoryMasthead, HistoryFooter, historySurface} from '../components/HistoryChrome';
import PublicNavigation from '../components/PublicNavigation';
import TourGallery from '../components/TourGallery';

type Props = {
  currentUser: AuthUser | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onNavigate: (tab: string) => void;
  onOpenTour: (slug: string) => void;
};

export default function ToursPage({currentUser, onOpenLogin, onLogout, onNavigate, onOpenTour}: Props) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      let position = 0;
      try {
        position = Number(sessionStorage.getItem('history-tour-scroll')) || 0;
      } catch {
        // The catalogue remains usable when storage is disabled.
      }
      scrollTo(0, position);
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="history-home history-public-home" style={historySurface}>
      <div className="history-home__ornament history-home__ornament--left" aria-hidden="true"/>
      <div className="history-home__ornament history-home__ornament--right" aria-hidden="true"/>
      <HistoryMasthead eyebrow="CỔNG HỌC TẬP • LỊCH SỬ VIỆT NAM"/>
      <PublicNavigation
        currentUser={currentUser}
        activeSection="tours"
        onOpenLogin={onOpenLogin}
        onLogout={onLogout}
        onNavigate={onNavigate}
      />
      <main className="history-content">
        <TourGallery onOpen={onOpenTour}/>
      </main>
      <div className="history-footer-gap"/>
      <HistoryFooter/>
    </div>
  );
}
