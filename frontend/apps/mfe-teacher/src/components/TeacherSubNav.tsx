import NavigationDropdown from '../../../shell/src/components/NavigationDropdown';

export interface SubNavItem {
  key: string;
  label: string;
  icon?: string;
}

export function TeacherSubNav({
  items,
  activeKey,
  onSelect,
}: {
  items: SubNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return <NavigationDropdown label="Chế độ làm việc" items={items.map(({key,label})=>({key,label}))} activeKey={activeKey} onSelect={onSelect}/>;
}
