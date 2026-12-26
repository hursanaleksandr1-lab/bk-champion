/* Меню на планшете и мобильном: открыть, закрыть крестиком, Esc или нажатием мимо. */

const menu = document.querySelector('[data-menu]');
const menuToggle = document.querySelector('[data-menu-toggle]');
const desktop = window.matchMedia('(min-width: 1204px)');

const isMenuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';

function setMenu(isOpen) {
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  document.documentElement.classList.toggle('is-menu-open', isOpen);
}

menuToggle.addEventListener('click', () => setMenu(!isMenuOpen()));

menu.addEventListener('click', (event) => {
  if (event.target === menu) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isMenuOpen()) {
    setMenu(false);
    menuToggle.focus();
  }
});

desktop.addEventListener('change', () => setMenu(false));

/* Первый экран внутренней страницы уходит медленнее страницы. Обычно это делает CSS
   (components.css, hero-lag); здесь запасной вариант. */
(() => {
  const scene = document.querySelector('.page-hero__scene');
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!scene || isMotionReduced || CSS.supports('animation-timeline: scroll()')) return;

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

/* Кнопка «Наверх»: появляется, когда пролистан первый экран. На уже 1204 её скрывает CSS. */
(() => {
  const button = document.querySelector('[data-to-top]');
  if (!button) return;

  const update = () => {
    const isVisible = window.scrollY > window.innerHeight;
    button.classList.toggle('is-visible', isVisible);
    if (isVisible) button.classList.add('is-animated');
  };
  button.addEventListener('click', () => {
    const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: isMotionReduced ? 'auto' : 'smooth' });
  });
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
