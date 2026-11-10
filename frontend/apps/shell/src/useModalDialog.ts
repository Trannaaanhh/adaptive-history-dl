import {useEffect, useRef} from 'react';

export default function useModalDialog(open: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Capture the trigger before React autoFocus moves focus during mounting.
  if (open && !opener.current) opener.current = document.activeElement as HTMLElement | null;

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const previous = opener.current || document.activeElement as HTMLElement | null;
    function trapTab(event: KeyboardEvent) {
      if (event.key !== 'Tab') return;
      const controls = Array.from(element!.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      )).filter(control => control.tabIndex >= 0 && control.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); element!.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === element)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
    element.addEventListener('keydown', trapTab);
    element.showModal();
    return () => {
      element.removeEventListener('keydown', trapTab);
      element.close();
      if (previous?.isConnected) previous.focus({preventScroll: true});
      opener.current = null;
    };
  }, [open]);

  return dialog;
}
