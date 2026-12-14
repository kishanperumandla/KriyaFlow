import { useCallback, useEffect, useRef } from 'react';
import * as Brightness from 'expo-brightness';

/** Dims the screen after `seconds` without touch (battery, and gentler on closed eyes). Touch restores it. */
export function useAutoDim(enabled: boolean, seconds: number, level = 0.08) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dimmed = useRef(false);

  const restore = useCallback(async () => {
    if (!dimmed.current) return;
    dimmed.current = false;
    try { await Brightness.restoreSystemBrightnessAsync(); } catch { /* ignore */ }
  }, []);

  const arm = useCallback(() => {
    clearTimeout(timer.current);
    if (!enabled || seconds <= 0) return;
    timer.current = setTimeout(async () => {
      try { await Brightness.setBrightnessAsync(level); dimmed.current = true; } catch { /* ignore */ }
    }, seconds * 1000);
  }, [enabled, seconds, level]);

  /** Call on any touch. */
  const touch = useCallback(() => { restore(); arm(); }, [restore, arm]);

  useEffect(() => {
    arm();
    return () => { clearTimeout(timer.current); restore(); };
  }, [arm, restore]);

  return touch;
}
