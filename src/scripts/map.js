/* Карта клуба: готовая картинка района, клуб ровно в её центре. Тянется мышью и пальцем
   с инерцией, у края пружинит, масштаба нет. На телефоне жест достаётся либо карте,
   либо странице — по первому движению пальца. */
(() => {
  const view = document.querySelector('[data-map-view]');
  if (!view) return;

  const img = view.querySelector('[data-map-image]');
  const marker = view.querySelector('[data-map-marker]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const RUBBER = 0.35;
  const FRICTION = 0.94;

  // размер картинки без учёта плотности: 2x в srcset браузер делит сам
  let iw = 0;
  let ih = 0;
  let s = 1; // больше 1, только если блок шире картинки
  let ox = 0;
  let oy = 0;
  let cw = 0;
  let ch = 0;
  let pinW = 0;
  let pinH = 0;
  let touched = false;
  let frame = 0;
  let drag = null;

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const rubber = (v, min, max) => {
    if (v < min) return min - (min - v) * RUBBER;
    if (v > max) return max + (v - max) * RUBBER;
    return v;
  };
  const bounds = () => ({ minX: cw - iw * s, maxX: 0, minY: ch - ih * s, maxY: 0 });

  const render = () => {
    img.style.transform = `translate3d(${ox}px, ${oy}px, 0) scale(${s})`;
    marker.style.transform = `translate3d(${ox + (iw * s) / 2 - pinW / 2}px, ${oy + (ih * s) / 2 - pinH}px, 0)`;
  };

  // При открытии метка вместе с остриём посередине блока.
  const home = () => {
    const b = bounds();
    ox = clamp((cw - iw * s) / 2, b.minX, b.maxX);
    oy = clamp((ch + pinH - ih * s) / 2, b.minY, b.maxY);
  };

  const measure = () => {
    iw = img.naturalWidth;
    ih = img.naturalHeight;
    cw = view.clientWidth;
    ch = view.clientHeight;
    const pr = marker.getBoundingClientRect();
    pinW = pr.width;
    pinH = pr.height;
    s = Math.max(cw / iw, ch / ih, 1);
    if (!touched) {
      home();
    } else {
      const b = bounds();
      ox = clamp(ox, b.minX, b.maxX);
      oy = clamp(oy, b.minY, b.maxY);
    }
    render();
  };

  const stopGlide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // Инерция после броска; за краем — пружина обратно.
  const glide = (vx, vy) => {
    stopGlide();
    let last = performance.now();
    const axis = (pos, v, min, max, dt) => {
      if (pos < min || pos > max) {
        const edge = pos < min ? min : max;
        pos += (edge - pos) * Math.min(0.2 * dt, 1);
        if (Math.abs(edge - pos) < 0.3) pos = edge;
        return [pos, 0];
      }
      return [pos + v * dt, v * FRICTION ** dt];
    };
    const step = (now) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      const b = bounds();
      [ox, vx] = axis(ox, vx, b.minX, b.maxX, dt);
      [oy, vy] = axis(oy, vy, b.minY, b.maxY, dt);
      render();
      const inside = ox >= b.minX && ox <= b.maxX && oy >= b.minY && oy <= b.maxY;
      if (inside && Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) {
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  // Общее для мыши и пальца: начало, ход и конец перетаскивания.
  const beginDrag = (x, y, t) => {
    stopGlide();
    touched = true;
    drag = { x, y, ox, oy, samples: [[t, x, y]] };
    view.classList.add('is-dragging');
  };

  const moveDrag = (x, y, t) => {
    const b = bounds();
    ox = rubber(drag.ox + x - drag.x, b.minX, b.maxX);
    oy = rubber(drag.oy + y - drag.y, b.minY, b.maxY);
    drag.samples.push([t, x, y]);
    if (drag.samples.length > 5) drag.samples.shift();
    render();
  };

  const finishDrag = (t, cancelled) => {
    view.classList.remove('is-dragging');
    let vx = 0;
    let vy = 0;
    const smp = drag.samples;
    const [t0, x0, y0] = smp[0];
    const [t1, x1, y1] = smp[smp.length - 1];
    // Пауза перед отпусканием гасит бросок.
    if (!cancelled && !motion.matches && t1 - t0 > 0 && t - t1 < 80) {
      vx = ((x1 - x0) / (t1 - t0)) * 16.67;
      vy = ((y1 - y0) / (t1 - t0)) * 16.67;
    }
    drag = null;
    glide(vx, vy);
  };

  // Мышь и перо — pointer-события; палец — touch-события ниже.
  let pointerId = null;

  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a')) return;
    if (e.pointerType === 'touch' || e.button !== 0 || !view.classList.contains('is-ready')) return;
    pointerId = e.pointerId;
    beginDrag(e.clientX, e.clientY, e.timeStamp);
    view.setPointerCapture(e.pointerId);
  });

  view.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === pointerId) moveDrag(e.clientX, e.clientY, e.timeStamp);
  });

  const endPointer = (e, cancelled) => {
    if (!drag || e.pointerId !== pointerId) return;
    pointerId = null;
    finishDrag(e.timeStamp, cancelled);
  };

  view.addEventListener('pointerup', (e) => endPointer(e, false));
  view.addEventListener('pointercancel', (e) => endPointer(e, true));
  view.addEventListener('lostpointercapture', (e) => endPointer(e, true));

  // Палец: направление решает первое движение. Больше по горизонтали — жест
  // целиком у карты (страница не листается, карта ходит в обе стороны);
  // больше по вертикали — жест целиком у страницы, карта стоит. Два пальца —
  // всегда страница.
  let touch = null;

  view.addEventListener('touchstart', (e) => {
    if (!view.classList.contains('is-ready')) return;
    if (e.touches.length !== 1) {
      if (touch && touch.lock === 'map' && drag) finishDrag(e.timeStamp, true);
      touch = null;
      return;
    }
    stopGlide();
    const t = e.touches[0];
    touch = { id: t.identifier, x: t.clientX, y: t.clientY, lock: null };
  }, { passive: true });

  view.addEventListener('touchmove', (e) => {
    if (!touch) return;
    const t = [...e.changedTouches].find((c) => c.identifier === touch.id);
    if (!t) return;
    if (!touch.lock) {
      const dx = t.clientX - touch.x;
      const dy = t.clientY - touch.y;
      if (Math.hypot(dx, dy) < 4) return;
      touch.lock = Math.abs(dx) > Math.abs(dy) ? 'map' : 'page';
      if (touch.lock === 'map') beginDrag(touch.x, touch.y, e.timeStamp);
    }
    if (touch.lock !== 'map') return;
    if (e.cancelable) e.preventDefault();
    moveDrag(t.clientX, t.clientY, e.timeStamp);
  }, { passive: false });

  const endTouch = (e, cancelled) => {
    if (!touch) return;
    if (![...e.changedTouches].some((c) => c.identifier === touch.id)) return;
    if (touch.lock === 'map' && drag) finishDrag(e.timeStamp, cancelled);
    touch = null;
  };

  view.addEventListener('touchend', (e) => endTouch(e, false));
  view.addEventListener('touchcancel', (e) => endTouch(e, true));

  view.addEventListener('keydown', (e) => {
    const STEP = 100;
    const moves = { ArrowLeft: [STEP, 0], ArrowRight: [-STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
    if (e.target !== view || !moves[e.key] || !view.classList.contains('is-ready')) return;
    e.preventDefault();
    touched = true;
    stopGlide();
    const b = bounds();
    ox = clamp(ox + moves[e.key][0], b.minX, b.maxX);
    oy = clamp(oy + moves[e.key][1], b.minY, b.maxY);
    render();
  });

  // load приходит и повторно: на другой ширине браузер берёт другую картинку
  const start = () => {
    touched = false;
    view.classList.add('is-ready');
    measure();
  };

  img.addEventListener('load', start);
  if (img.complete && img.naturalWidth) start();
  new ResizeObserver(() => {
    if (view.classList.contains('is-ready')) measure();
  }).observe(view);
})();
