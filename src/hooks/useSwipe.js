import { useRef, useCallback } from 'react';

/**
 * Returns pointer event handlers for swipe detection.
 * onSwipeLeft / onSwipeRight fire when a swipe exceeds the threshold.
 * Also exposes dragOffset (px) while dragging, for live visual feedback.
 */
export function useSwipe({ onSwipeLeft, onSwipeRight, threshold = 60, onDrag }) {
  const startX = useRef(null);
  const startY = useRef(null);
  const locked = useRef(null); // 'h' | 'v' | null — axis lock

  const onPointerDown = useCallback((e) => {
    startX.current = e.clientX;
    startY.current = e.clientY;
    locked.current = null;
  }, []);

  const onPointerMove = useCallback(
    (e) => {
      if (startX.current === null) return;
      const dx = e.clientX - startX.current;
      const dy = e.clientY - startY.current;

      if (!locked.current) {
        locked.current = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      }
      if (locked.current !== 'h') return;

      e.preventDefault();
      onDrag?.(dx);
    },
    [onDrag],
  );

  const onPointerUp = useCallback(
    (e) => {
      if (startX.current === null) return;
      const dx = e.clientX - startX.current;
      onDrag?.(0);

      if (locked.current === 'h') {
        if (dx < -threshold) onSwipeLeft?.();
        else if (dx > threshold) onSwipeRight?.();
      }

      startX.current = null;
      startY.current = null;
      locked.current = null;
    },
    [onSwipeLeft, onSwipeRight, threshold, onDrag],
  );

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };
}
