import {HistoryNavigation} from '../../shell/src/components/HistoryChrome';
export type PortalNavTab = 'home' | 'map' | 'lessons' | 'cat' | 'scanner' | 'chat' | 'notebook' | 'profile';

interface PortalNavBarProps {
  activeTab: PortalNavTab;
  onNavigate?: (tab: string) => void;
}

export default function PortalNavBar({activeTab,onNavigate}:PortalNavBarProps){return <HistoryNavigation role="STUDENT" activeTab={activeTab} onNavigate={onNavigate}/>;}
