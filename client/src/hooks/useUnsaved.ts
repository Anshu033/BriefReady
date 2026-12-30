import { useEffect } from 'react';

/** Warns before the tab closes or reloads, and before in-app link clicks, while there are unsaved edits. */
export function useBlocker(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('a[href^="/"]') && !window.confirm('Leave without saving your changes?')) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, [dirty]);
}
