import {useEffect, useRef} from 'react';
import {requestNavigation} from './navigationGuard';

/** Restore the history position when a dirty editor cancels Back or Forward. */
export default function useNavigationHistory(onPop: () => void) {
  const callback = useRef(onPop);
  callback.current = onPop;
  const current = useRef({url: location.href, index: Number(history.state?.ahNavigationIndex ?? 0)});
  const reverting = useRef(false);

  useEffect(() => {
    history.replaceState({...history.state, ahNavigationIndex: current.current.index}, '', location.href);
    const pop = (event: PopStateEvent) => {
      if (reverting.current) { reverting.current = false; return; }
      const nextIndex = event.state?.ahNavigationIndex;
      if (!requestNavigation()) {
        const delta = typeof nextIndex === 'number' ? current.current.index - nextIndex : 0;
        if (delta) { reverting.current = true; history.go(delta); }
        else history.replaceState({ahNavigationIndex: current.current.index}, '', current.current.url);
        return;
      }
      current.current = {url: location.href, index: typeof nextIndex === 'number' ? nextIndex : 0};
      callback.current();
    };
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);

  return (url: URL, replace = false) => {
    const index = current.current.index + (replace ? 0 : 1);
    if (replace) history.replaceState({...history.state, ahNavigationIndex: index}, '', url);
    else history.pushState({ahNavigationIndex: index}, '', url);
    current.current = {url: url.href, index};
  };
}
