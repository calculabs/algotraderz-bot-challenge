// Keep the board scrollable over both scenes. One finger pans the page vertically,
// two fingers control the camera, and the buttons work without gestures.
const controls = [
  ['left', 'Orbit left', 'M14 6l-6 6 6 6'],
  ['right', 'Orbit right', 'M10 6l6 6-6 6'],
  ['up', 'Raise camera', 'M6 15l6-6 6 6'],
  ['down', 'Lower camera', 'M6 9l6 6 6-6'],
  ['out', 'Zoom out', 'M5 12h14'],
  ['in', 'Zoom in', 'M5 12h14M12 5v14'],
  ['reset', 'Reset view', 'M4 5v6h6M4 11a8 8 0 1 1 2 7'],
];

export function worldCamera(stage, { tiltRange, zoomRange, turn, resetYaw, redraw, cancelDrag, enabled = () => true }) {
  const strip = stage.querySelector('.camera');
  const abort = new AbortController();
  const { signal } = abort;
  const clamp = (n, [min, max]) => Math.min(max, Math.max(min, n));
  let tilt = 0, zoom = 1, pinch;
  function reset() {
    tilt = 0;
    zoom = 1;
    resetYaw();
  }
  function adjust(angle, scale) {
    tilt = clamp(angle, tiltRange);
    zoom = clamp(scale, zoomRange);
    redraw();
  }
  const actions = {
    left: () => turn(-1),
    right: () => turn(1),
    up: () => adjust(tilt + 0.12, zoom),
    down: () => adjust(tilt - 0.12, zoom),
    in: () => adjust(tilt, zoom * 1.12),
    out: () => adjust(tilt, zoom / 1.12),
    reset: () => { reset(); redraw(); },
  };
  strip.insertAdjacentHTML('beforeend', controls.map(([key, label, path]) =>
    `<button type="button" data-camera="${key}" aria-label="${label}" title="${label}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg></button>`
  ).join(''));
  strip.addEventListener('click', e => {
    const button = e.target.closest('[data-camera]');
    if (button && enabled()) actions[button.dataset.camera]();
  }, { signal });
  stage.addEventListener('wheel', e => {
    if (!enabled() || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1);
    adjust(tilt, zoom * Math.exp(-0.22 * Math.tanh(pixels / 34)));
  }, { passive: false, signal });

  function fingers([a, b]) {
    return {
      span: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      y: (a.clientY + b.clientY) / 2,
    };
  }
  stage.addEventListener('touchstart', e => {
    if (!enabled() || e.touches.length !== 2) return;
    e.preventDefault();
    cancelDrag();
    pinch = { ...fingers(e.touches), zoom, tilt };
  }, { passive: false, signal });
  stage.addEventListener('touchmove', e => {
    if (!pinch || !enabled() || e.touches.length !== 2) return;
    e.preventDefault();
    const { span, y } = fingers(e.touches);
    adjust(pinch.tilt + (y - pinch.y) / stage.clientHeight, pinch.zoom * span / pinch.span);
  }, { passive: false, signal });
  function endTouch() { pinch = undefined; }
  stage.addEventListener('touchend', endTouch, { signal });
  stage.addEventListener('touchcancel', endTouch, { signal });
  return {
    get tilt() { return tilt; },
    get zoom() { return zoom; },
    drag(angle, dy) { tilt = clamp(angle + dy / stage.clientHeight, tiltRange); },
    reset,
    dispose() {
      abort.abort();
      strip.querySelectorAll('[data-camera]').forEach(button => button.remove());
    },
  };
}
