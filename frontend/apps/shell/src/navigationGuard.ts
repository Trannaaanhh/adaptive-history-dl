/** A cancellable event shared by separately bundled Shell and remote apps. */
export function requestNavigation(): boolean {
  return window.dispatchEvent(new Event('ah-before-navigation', {cancelable: true}));
}
