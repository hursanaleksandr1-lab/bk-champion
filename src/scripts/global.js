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

/* Нажатие пальцем выглядит как наведение. Айфон сам состояние :active не показывает,
   а быстрое касание короче анимации, поэтому класс держится чуть дольше пальца. */
(() => {
  const PRESSABLE = 'a, button, .footer-link, .social-link, .popup__consent-doc';
  const SCROLL_CHECK = 70; // мс: за это время видно, что палец листает, а не нажимает
  const HOLD = 200; // мс: столько нажатие видно после касания

  let pressed = null;
  let timer = 0;

  const clear = () => {
    clearTimeout(timer);
    if (pressed) pressed.classList.remove('is-pressed');
    pressed = null;
  };

  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    clear();
    // у карточки человека светлеет вся карточка, а не кнопка внутри
    const target = event.target.closest('.person-card') || event.target.closest(PRESSABLE);
    if (!target || target.disabled) return;
    pressed = target;
    timer = setTimeout(() => target.classList.add('is-pressed'), SCROLL_CHECK);
  });

  document.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'mouse' || !pressed) return;
    clearTimeout(timer);
    // палец увели в сторону: это уже не нажатие
    const under = document.elementFromPoint(event.clientX, event.clientY);
    if (!pressed.contains(under)) {
      clear();
      return;
    }
    pressed.classList.add('is-pressed');
    timer = setTimeout(clear, HOLD);
  });

  document.addEventListener('pointercancel', clear);
  window.addEventListener('pageshow', clear);
})();

/* Шапка выезжает при скролле вверх и прячется при скролле вниз.
   У самого верха страницы стоит на своём месте, как в макете. */
(() => {
  const header = document.querySelector('.header');
  const SHOW_AFTER = 12; // px вверх: случайное движение шапку не вызывает
  const HIDE_AFTER = 6; // px вниз
  const JUMP_END = 150; // мс без прокрутки: переход по ссылке закончился

  let last = 0;
  let turn = 0; // где прокрутка сменила направление
  let isUp = false;
  let isJump = false;
  let jumpTimer = 0;

  const getScroll = () => {
    // Safari оттягивает страницу за край: это не прокрутка
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return Math.min(Math.max(window.scrollY, 0), Math.max(max, 0));
  };

  const reset = () => header.classList.remove('is-floating', 'is-animated', 'is-shown', 'is-near-top');

  const endJumpLater = (delay) => {
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(() => {
      isJump = false;
      turn = last;
    }, delay);
  };

  const update = () => {
    const y = getScroll();
    if (isJump) endJumpLater(JUMP_END);
    if (isMenuOpen()) return; // меню открыто: шапка с крестиком на месте
    if (y === 0) {
      reset();
      last = y;
      turn = y;
      return;
    }
    if (y === last) return;

    if (y < last !== isUp) {
      isUp = y < last;
      turn = last;
    }
    last = y;

    const height = header.offsetHeight;
    // шапка ушла вместе со страницей: закрепляем её над экраном, пока не видно
    if (!header.classList.contains('is-floating')) {
      if (y <= height) return;
      header.classList.add('is-floating');
      header.getBoundingClientRect(); // встаёт на место без анимации
      header.classList.add('is-animated');
    }

    header.classList.toggle('is-near-top', y <= height);
    if (isUp && !isJump && turn - y >= SHOW_AFTER) header.classList.add('is-shown');
    if (!isUp && y - turn >= HIDE_AFTER) header.classList.remove('is-shown');
  };

  // Переход к месту на этой же странице: шапка не выезжает и не накрывает блок
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="#"]');
    if (!link || link.pathname !== window.location.pathname) return;
    isJump = true;
    header.classList.remove('is-shown');
    endJumpLater(JUMP_END * 2);
  });

  window.addEventListener('scroll', update, { passive: true });
  desktop.addEventListener('change', update);
  update();
})();
