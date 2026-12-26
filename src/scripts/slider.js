/* Лента со стрелками: стрелка листает на один элемент, у края выключается.
   Сама прокрутка обычная, браузерная: пальцем и тачпадом лента листается без скрипта. */
(() => {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.querySelectorAll('[data-slider]').forEach((slider) => {
    const list = slider.querySelector('[data-slider-list]');
    const prev = slider.querySelector('[data-slider-prev]');
    const next = slider.querySelector('[data-slider-next]');
    let target = null; // куда лента едет после нажатия: быстрые нажатия складываются
    let idle;

    const limit = () => list.scrollWidth - list.clientWidth;

    /* Положения, в которых элемент стоит по полю страницы. */
    const stops = () => {
      const items = [...list.children];
      return items.map((item) => Math.min(item.offsetLeft - items[0].offsetLeft, limit()));
    };

    const update = () => {
      const position = target ?? list.scrollLeft;
      prev.disabled = position <= 1;
      next.disabled = position >= limit() - 1;
    };

    const go = (direction) => {
      const position = target ?? list.scrollLeft;
      const stop = direction > 0
        ? stops().find((value) => value > position + 1)
        : stops().findLast((value) => value < position - 1);
      if (stop === undefined) return;
      target = stop;
      list.scrollTo({ left: stop, behavior: isMotionReduced.matches ? 'auto' : 'smooth' });
      update();
    };

    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));

    list.addEventListener('scroll', () => {
      clearTimeout(idle);
      idle = setTimeout(() => {
        target = null;
        update();
      }, 120);
      update();
    }, { passive: true });

    /* Рукой ленту ведут откуда угодно, цель стрелки больше не важна. */
    ['wheel', 'touchstart'].forEach((type) => {
      list.addEventListener(type, () => { target = null; }, { passive: true });
    });

    new ResizeObserver(update).observe(list);
  });
})();
