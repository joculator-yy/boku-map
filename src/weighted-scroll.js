// BOKU MAPのスクロールに少し重さを持たせる。
// 指に付く動きはほぼ1:1のまま、離した後の慣性だけを短く弱める。
// ネイティブの軽いフリックで店が一気に流れないための調整。

const SELECTORS = [
  { selector: '.boku-pane', axis: 'y' },
  { selector: '.boku-pager', axis: 'x', snap: 'children' },
  { selector: '.boku-chip-row, .boku-search-words', axis: 'x' },
  { selector: '.boku-mood-track', axis: 'x', snap: 'pages' },
  { selector: '.boku-modal, .boku-sheet-inner, .boku-cover', axis: 'y' },
];

const DRAG_RATIO = 0.96;
const INERTIA_SCALE = 0.5;
const INERTIA_TAU = 230;
const MAX_RELEASE_VELOCITY = 1.6;
const WHEEL_SCALE = 0.78;
const WHEEL_TAU = 105;

const controllers = new WeakMap();
const attached = new WeakSet();
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeOutQuint = (t) => 1 - (1 - t) ** 5;

function maxScroll(el, axis) {
  return Math.max(0, axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight);
}
function getPos(el, axis) {
  return axis === 'x' ? el.scrollLeft : el.scrollTop;
}
function setPos(el, axis, value) {
  const next = clamp(value, 0, maxScroll(el, axis));
  if (axis === 'x') el.scrollLeft = next;
  else el.scrollTop = next;
  return next;
}
function controller(el, axis = el.dataset.weightedAxis || 'y') {
  let state = controllers.get(el);
  if (!state) {
    state = { axis, raf: 0, wheelTarget: null, wheelTimer: 0, wheelSettling: false, programmatic: false };
    controllers.set(el, state);
  }
  state.axis = axis;
  return state;
}
function stopAnimation(el) {
  const state = controllers.get(el);
  if (!state) return;
  cancelAnimationFrame(state.raf);
  clearTimeout(state.wheelTimer);
  state.raf = 0;
  state.wheelTarget = null;
  state.wheelSettling = false;
  state.programmatic = false;
  el.classList.remove('boku-weighted-active');
}
function snapPoints(el, config) {
  if (!config?.snap) return [];
  if (config.snap === 'children') return [...el.children].map((child) => child.offsetLeft);
  return Array.from({ length: el.children.length }, (_, i) => i * el.clientWidth);
}
function nearestSnap(el, config, projected, velocity = 0, origin = getPos(el, 'x')) {
  const points = snapPoints(el, config);
  if (!points.length) return projected;
  const current = origin;
  let nearest = points[0];
  points.forEach((point) => {
    if (Math.abs(point - projected) < Math.abs(nearest - projected)) nearest = point;
  });
  // 軽いフリックでは次面へ飛ばず、しっかり運んだ時だけ進む。
  const start = points.reduce((best, point) => (
    Math.abs(point - current) < Math.abs(best - current) ? point : best
  ), points[0]);
  const direction = Math.sign(nearest - start);
  if (direction && Math.abs(projected - start) < el.clientWidth * 0.18 && Math.abs(velocity) < 0.45) return start;
  return nearest;
}

export function weightedScrollTo(el, { left, top, duration, axis } = {}) {
  if (!el) return;
  const scrollAxis = axis || (left != null ? 'x' : 'y');
  const target = clamp(left ?? top ?? 0, 0, maxScroll(el, scrollAxis));
  const start = getPos(el, scrollAxis);
  const distance = target - start;
  stopAnimation(el);
  if (reducedMotion() || duration === 0 || Math.abs(distance) < 1) {
    setPos(el, scrollAxis, target);
    return;
  }
  const state = controller(el, scrollAxis);
  const ms = duration ?? clamp(520 + Math.abs(distance) * 0.22, 560, 780);
  const started = performance.now();
  state.programmatic = true;
  el.classList.add('boku-weighted-active');
  const frame = (now) => {
    const t = clamp((now - started) / ms, 0, 1);
    setPos(el, scrollAxis, start + distance * easeOutQuint(t));
    if (t < 1) state.raf = requestAnimationFrame(frame);
    else stopAnimation(el);
  };
  state.raf = requestAnimationFrame(frame);
}

function startInertia(el, config, velocity, origin) {
  const axis = config.axis;
  if (reducedMotion() || Math.abs(velocity) < 0.08) {
    if (config.snap) weightedScrollTo(el, { left: nearestSnap(el, config, getPos(el, 'x'), velocity, origin), duration: 560 });
    else el.classList.remove('boku-weighted-active');
    return;
  }
  if (config.snap) {
    const projected = getPos(el, 'x') + clamp(velocity, -1.2, 1.2) * 180;
    weightedScrollTo(el, { left: nearestSnap(el, config, projected, velocity, origin), duration: 600 });
    return;
  }
  const state = controller(el, axis);
  let pos = getPos(el, axis);
  let speed = clamp(velocity * INERTIA_SCALE, -MAX_RELEASE_VELOCITY, MAX_RELEASE_VELOCITY);
  let previous = performance.now();
  el.classList.add('boku-weighted-active');
  const frame = (now) => {
    const dt = Math.min(40, now - previous);
    previous = now;
    pos = setPos(el, axis, pos + speed * dt);
    speed *= Math.exp(-dt / INERTIA_TAU);
    if (Math.abs(speed) > 0.015 && pos > 0 && pos < maxScroll(el, axis)) {
      state.raf = requestAnimationFrame(frame);
    } else {
      stopAnimation(el);
    }
  };
  state.raf = requestAnimationFrame(frame);
}

function attachOne(el, config) {
  if (attached.has(el)) return;
  attached.add(el);
  el.dataset.weightedAxis = config.axis;
  let drag = null;
  let suppressClickUntil = 0;

  el.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"], [data-no-weighted-scroll], .boku-sheet-handle, .maplibregl-canvas')) return;
    stopAnimation(el);
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPos: getPos(el, config.axis),
      claimed: false,
      samples: [{ x: event.clientX, y: event.clientY, t: event.timeStamp }],
    };
  }, { passive: true });

  el.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId || event.__bokuWeightedClaimed) return;
    if (reducedMotion()) { drag = null; return; }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const main = config.axis === 'x' ? dx : dy;
    const cross = config.axis === 'x' ? dy : dx;
    if (!drag.claimed) {
      if (Math.max(Math.abs(main), Math.abs(cross)) < 8) return;
      if (Math.abs(main) < Math.abs(cross) * 1.15) {
        drag = null;
        return;
      }
      drag.claimed = true;
      event.__bokuWeightedClaimed = true;
      el.classList.add('boku-weighted-active');
      try { el.setPointerCapture(event.pointerId); } catch {}
    }
    event.__bokuWeightedClaimed = true;
    event.preventDefault();
    drag.samples.push({ x: event.clientX, y: event.clientY, t: event.timeStamp });
    drag.samples = drag.samples.filter((sample) => event.timeStamp - sample.t <= 110);
    setPos(el, config.axis, drag.startPos - main * DRAG_RATIO);
  }, { passive: false });

  const finish = (event, cancelled = false) => {
    if (!drag || drag.id !== event.pointerId) return;
    const wasClaimed = drag.claimed;
    const origin = drag.startPos;
    const samples = drag.samples;
    drag = null;
    if (!wasClaimed) return;
    suppressClickUntil = performance.now() + 350;
    let velocity = 0;
    const last = samples[samples.length - 1];
    const first = samples.find((sample) => last.t - sample.t >= 35) || samples[0];
    if (!cancelled && last && first && event.timeStamp - last.t < 90 && last.t > first.t) {
      const delta = config.axis === 'x' ? last.x - first.x : last.y - first.y;
      velocity = -(delta / (last.t - first.t)) * DRAG_RATIO;
    }
    startInertia(el, config, velocity, origin);
  };
  el.addEventListener('pointerup', (event) => finish(event), { passive: true });
  el.addEventListener('pointercancel', (event) => finish(event, true), { passive: true });
  el.addEventListener('click', (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  el.addEventListener('wheel', (event) => {
    if (reducedMotion() || event.ctrlKey) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1;
    const dx = event.deltaX * unit;
    const dy = event.deltaY * unit;
    const main = config.axis === 'x' ? (Math.abs(dx) > Math.abs(dy) ? dx : (event.shiftKey ? dy : 0)) : dy;
    const cross = config.axis === 'x' ? dy : dx;
    if (!main || Math.abs(main) < Math.abs(cross) * 0.7) return;
    const max = maxScroll(el, config.axis);
    const current = getPos(el, config.axis);
    if ((main < 0 && current <= 0) || (main > 0 && current >= max)) return;
    event.preventDefault();
    event.stopPropagation();
    const state = controller(el, config.axis);
    if (state.programmatic) stopAnimation(el);
    state.wheelSettling = false;
    state.wheelTarget = clamp((state.wheelTarget ?? current) + main * WHEEL_SCALE, 0, max);
    el.classList.add('boku-weighted-active');
    clearTimeout(state.wheelTimer);
    state.wheelTimer = setTimeout(() => { state.wheelSettling = true; }, 150);
    if (state.raf) return;
    let previous = performance.now();
    const frame = (now) => {
      const dt = Math.min(40, now - previous);
      previous = now;
      const target = state.wheelTarget;
      if (target == null) {
        state.raf = 0;
        if (!config.snap) el.classList.remove('boku-weighted-active');
        return;
      }
      const pos = getPos(el, config.axis);
      const next = pos + (target - pos) * (1 - Math.exp(-dt / WHEEL_TAU));
      const settled = Math.abs(target - next) < 0.4;
      setPos(el, config.axis, settled ? target : next);
      if (settled && state.wheelSettling) {
        state.raf = 0;
        state.wheelTarget = null;
        state.wheelSettling = false;
        if (config.snap) weightedScrollTo(el, { left: nearestSnap(el, config, target), duration: 560 });
        else el.classList.remove('boku-weighted-active');
        return;
      }
      state.raf = requestAnimationFrame(frame);
    };
    state.raf = requestAnimationFrame(frame);
  }, { passive: false });
}

export function attachWeightedScroll(root = document) {
  const scan = (scope = root) => {
    SELECTORS.forEach((config) => {
      if (scope instanceof Element && scope.matches(config.selector)) attachOne(scope, config);
      scope.querySelectorAll?.(config.selector).forEach((el) => attachOne(el, config));
    });
  };
  scan();
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
      if (node instanceof Element) scan(node);
    }));
  });
  observer.observe(root.body || root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
