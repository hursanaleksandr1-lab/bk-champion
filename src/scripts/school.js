/* Карточка тренера или ученика: нажатие показывает достижения вместо фото и обратно. */
document.querySelectorAll('[data-person]').forEach((card) => {
  const toggle = card.querySelector('[data-person-toggle]');

  toggle.addEventListener('click', () => {
    const isOpen = card.classList.toggle('is-open');
    toggle.setAttribute('aria-pressed', String(isOpen));
  });
});

/* Карточка наклоняется за курсором: сюда только положение курсора, углы и сдвиги — в school.css. */
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const SPEED = 9; // чем больше, тем быстрее догоняет курсор
  const REST = { x: 0, y: 0, power: 0 };

  document.querySelectorAll('[data-person]').forEach((card) => {
    let target = REST;
    let tilt = { ...REST };
    let frame = 0;
    let lastTime = 0;

    function tick(time) {
      const passed = Math.min(Math.max(time - lastTime, 0) / 1000, 0.05);
      lastTime = time;
      const share = 1 - Math.exp(-SPEED * passed);
      const isThere = Object.keys(REST).every((key) => Math.abs(target[key] - tilt[key]) < 0.002);
      Object.keys(REST).forEach((key) => {
        tilt[key] = isThere ? target[key] : tilt[key] + (target[key] - tilt[key]) * share;
      });
      card.style.setProperty('--tilt-x', tilt.x.toFixed(4));
      card.style.setProperty('--tilt-y', tilt.y.toFixed(4));
      card.style.setProperty('--tilt', tilt.power.toFixed(4));
      // в покое карточка обычная, без трёхмерного слоя: текст остаётся чётким
      card.classList.toggle('is-tilting', !(isThere && target === REST));
      frame = isThere ? 0 : requestAnimationFrame(tick);
    }

    function tiltTo(point) {
      target = point;
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }

    card.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      const ratio = (value) => Math.min(Math.max(value * 2 - 1, -1), 1);
      tiltTo({
        x: ratio((event.clientX - rect.left) / rect.width),
        y: ratio((event.clientY - rect.top) / rect.height),
        power: 1,
      });
    });
    card.addEventListener('pointerleave', () => tiltTo(REST));
  });
})();
