/* Первый экран уходит медленнее страницы. Обычно это делает CSS
   (components.css, hero-lag); здесь запасной вариант. */
(() => {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMotionReduced || CSS.supports('animation-timeline: scroll()')) return;

  const scene = document.querySelector('[data-hero-scene]');
  const hero = scene.parentElement;
  const move = () => {
    // Safari может запустить скрипт раньше стилей, поэтому долю читаем здесь
    const lag = parseFloat(getComputedStyle(hero).getPropertyValue('--hero-lag')) || 0;
    const scrolled = Math.min(Math.max(window.scrollY, 0), hero.offsetHeight);
    scene.style.transform = `translateY(${scrolled * lag}px)`;
  };
  window.addEventListener('scroll', move, { passive: true });
  window.addEventListener('load', move);
  move();
})();

/* История: на планшете и мобильном «Читать больше» показывает остальные абзацы. */
document.querySelectorAll('[data-more]').forEach((text) => {
  const button = text.querySelector('[data-more-button]');
  button.addEventListener('click', () => {
    const isOpen = text.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(isOpen));
    button.textContent = isOpen ? 'Свернуть' : 'Читать больше';
    // после сворачивания кнопка уезжает вверх: возвращаем её на экран
    if (!isOpen) button.scrollIntoView({ block: 'center' });
  });
});
