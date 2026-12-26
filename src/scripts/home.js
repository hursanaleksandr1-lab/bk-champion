/* Главная: уход первого экрана и числа в «О нас». Шар с восьмёркой — looking-ball.js. */

(() => {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMotionReduced) return;

  /* ---------- Первый экран уходит медленнее страницы ----------
     Обычно это делает CSS (home.css, hero-lag); здесь запасной вариант. */

  if (!CSS.supports('animation-timeline: scroll()')) {
    const scene = document.querySelector('[data-hero-scene]');
    const hero = scene.parentElement;
    const background = scene.querySelector('.hero__bg');
    const mobile = window.matchMedia('(max-width: 767px)');
    const move = () => {
      // Safari может запустить скрипт раньше стилей, поэтому долю читаем здесь
      const lag = parseFloat(getComputedStyle(hero).getPropertyValue('--hero-lag')) || 0;
      const scrolled = Math.min(Math.max(window.scrollY, 0), hero.offsetHeight);
      const shift = `translateY(${scrolled * lag}px)`;
      // на мобильном отстаёт только фон, причина — в home.css
      scene.style.transform = mobile.matches ? '' : shift;
      background.style.transform = mobile.matches ? shift : '';
    };
    mobile.addEventListener('change', move);
    window.addEventListener('scroll', move, { passive: true });
    window.addEventListener('load', move);
    move();
  }

  /* ---------- Числа добегают от нуля ----------
     В разметке стоят итоговые значения: без скрипта они просто видны. */

  const COUNT_DURATION = 900; // мс

  function runCount(node, target, suffix) {
    const start = performance.now();
    const tick = (time) => {
      const progress = Math.min(Math.max(time - start, 0) / COUNT_DURATION, 1);
      const eased = 1 - (1 - progress) ** 3;
      node.textContent = Math.round(target * eased) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  document.fonts.ready.then(() => {
    const counters = new Map();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        const { value, suffix } = counters.get(target);
        runCount(target, value, suffix);
      });
    }, { threshold: 0.6 });

    document.querySelectorAll('[data-count]').forEach((node) => {
      const [, digits, suffix] = node.textContent.trim().match(/^(\d+)(.*)$/);
      // Место под итоговое число держим сразу, чтобы подпись не ездила.
      const box = node.parentElement;
      const fontSize = parseFloat(getComputedStyle(box).fontSize);
      box.style.width = `${box.getBoundingClientRect().width / fontSize}em`;
      counters.set(node, { value: Number(digits), suffix });
      node.textContent = `0${suffix}`;
      observer.observe(node);
    });
  });
})();

/* Отзывы: «Читать больше» раскрывает текст в самой карточке. */
document.querySelectorAll('[data-review]').forEach((card) => {
  const more = card.querySelector('[data-review-more]');
  more.addEventListener('click', () => {
    const isOpen = card.classList.toggle('is-open');
    more.setAttribute('aria-expanded', String(isOpen));
    more.textContent = isOpen ? 'Свернуть' : 'Читать больше';
  });
});
