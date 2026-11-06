import {useEffect} from 'react';

export default function useUnsavedLessonPlan(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const beforeNavigation = (event: Event) => {
      if (!window.confirm('Nội dung có thay đổi chưa lưu. Bạn có muốn rời trình soạn thảo?')) {
        event.preventDefault();
      }
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('ah-before-navigation', beforeNavigation);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('ah-before-navigation', beforeNavigation);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [dirty]);
}
