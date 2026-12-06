import {useEffect} from 'react';

/** Focus a checked business target once its existing asynchronous view renders. */
export default function NotificationFocus() {
  useEffect(() => {
    let observer: MutationObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {observer?.disconnect(); clearTimeout(timer);};
    const focus = () => {
      stop();
      const params = new URLSearchParams(location.search);
      const id = ['notificationId','assignmentInfoId', 'requestId', 'documentId', 'questionId', 'attemptId', 'classroomId'].map(key => params.get(key)).find(Boolean);
      if (!id) return;
      const find = () => {
        const target = Array.from(document.querySelectorAll<HTMLElement>('[data-notification-id], [data-notification-entity-id]')).find(node => node.dataset.notificationId === id || node.dataset.notificationEntityId === id);
        if (!target) return;
        target.tabIndex = -1; target.focus({preventScroll: true}); target.scrollIntoView({block: 'center', behavior: 'smooth'}); stop();
      };
      observer = new MutationObserver(find); observer.observe(document.body, {childList: true, subtree: true});
      timer = setTimeout(stop, 5000); find();
    };
    focus(); addEventListener('ah-notification-navigation', focus);
    return () => {stop(); removeEventListener('ah-notification-navigation', focus);};
  }, []);
  return null;
}
