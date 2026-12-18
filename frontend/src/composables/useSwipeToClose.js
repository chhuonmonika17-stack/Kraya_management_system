/**
 * Swipe-to-dismiss for the mobile menu drawer: the panel follows the finger and closes when
 * dragged far enough (or flicked). Vertical scrolling is left alone.
 */
export function useSwipeToClose(close, { distance = 70, flickSpeed = 0.5 } = {}) {
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let dx = 0;
  let direction = null; // 'x' | 'y' once decided
  let panel = null;

  function onTouchstart(event) {
    const touch = event.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = performance.now();
    dx = 0;
    direction = null;
    panel = event.currentTarget.closest('.el-drawer');
  }

  function onTouchmove(event) {
    const touch = event.touches[0];
    const x = touch.clientX - startX;
    const y = touch.clientY - startY;
    if (!direction && Math.hypot(x, y) > 8) direction = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
    if (direction !== 'x' || !panel) return;
    dx = Math.min(0, x);
    panel.style.transition = 'none';
    panel.style.transform = `translateX(${dx}px)`;
  }

  function onTouchend() {
    if (!panel) return;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - startTime);
    panel.style.transition = '';
    panel.style.transform = '';
    if (direction === 'x' && (dx < -distance || (dx < -20 && speed > flickSpeed))) close();
    panel = null;
  }

  // Event names as keys, for v-on="swipe"
  return { touchstart: onTouchstart, touchmove: onTouchmove, touchend: onTouchend, touchcancel: onTouchend };
}
