/* Главная: уход первого экрана, числа в «О нас» и шар, который следит восьмёркой за курсором. */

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

  /* ---------- Шар поворачивается за курсором ----------
     Кружок и восьмёрка нарисованы на сфере: каждая точка контура поднимается
     на шар, поворачивается вместе с ним и проецируется обратно. Поэтому у края
     рисунок сжимается сам. Блики стоят на месте. */

  const ball = document.querySelector('[data-eight-ball]');
  const RADIUS = 297.5; // единицы рисунка
  const MAX_TURN = (38 * Math.PI) / 180; // наибольший угол поворота
  const SPEED = 7; // чем больше, тем быстрее догоняет курсор

  const CURVE_STEPS = 10; // на сколько отрезков делится кривая: у края контур остаётся гладким

  /* Контур → точки на сфере. В рисунке только команды M, C, V и Z. */
  function parseFace(node) {
    let current = [0, 0];
    const lift = ([x, y]) => {
      const point = [x / RADIUS - 1, y / RADIUS - 1];
      return [...point, Math.sqrt(1 - point[0] ** 2 - point[1] ** 2)];
    };
    const curve = (a, b, c, d) => Array.from({ length: CURVE_STEPS }, (_, i) => {
      const t = (i + 1) / CURVE_STEPS;
      const u = 1 - t;
      return [0, 1].map((k) =>
        u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
    });
    const commands = node.getAttribute('d').match(/[MCVZ][^MCVZ]*/g).map((part) => {
      const numbers = (part.slice(1).match(/-?[\d.]+/g) || []).map(Number);
      if (part[0] === 'V') numbers.unshift(current[0]);
      const points = [];
      for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
      const outline = part[0] === 'C' ? curve(current, ...points) : points;
      if (points.length) current = points.at(-1);
      return { letter: 'MZ'.includes(part[0]) ? part[0] : 'L', points: outline.map(lift) };
    });
    return { node, commands };
  }

  const faces = [...document.querySelectorAll('[data-eight-ball-face]')].map(parseFace);

  let target = { x: 0, y: 0 }; // поворот: направление и угол в радианах
  let turn = { x: 0, y: 0 };
  let frame = 0;
  let lastTime = 0;
  let isVisible = false;

  function drawFace() {
    const angle = Math.hypot(turn.x, turn.y);
    const [dx, dy] = angle ? [turn.x / angle, turn.y / angle] : [0, 0];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const project = ([x, y, z]) => {
      const along = x * dx + y * dy; // вдоль поворота; поперёк точка не меняется
      const shift = along * cos + z * sin - along;
      return `${((x + dx * shift + 1) * RADIUS).toFixed(2)} ${((y + dy * shift + 1) * RADIUS).toFixed(2)}`;
    };
    faces.forEach(({ node, commands }) => {
      node.setAttribute('d', commands
        .map(({ letter, points }) => letter + points.map(project).join(' ')).join(''));
    });
  }

  function tick(time) {
    const passed = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    const share = 1 - Math.exp(-SPEED * passed);
    turn.x += (target.x - turn.x) * share;
    turn.y += (target.y - turn.y) * share;
    const isThere = Math.hypot(target.x - turn.x, target.y - turn.y) < 0.0005;
    if (isThere) turn = { ...target };
    drawFace();
    frame = isThere ? 0 : requestAnimationFrame(tick);
  }

  function lookAt(point) {
    target = point;
    if (frame || !isVisible) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
  }).observe(ball);

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !isVisible) return;
    const rect = ball.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const distance = Math.hypot(x, y) || 1;
    const amount = (MAX_TURN * Math.tanh(distance * 0.7)) / distance;
    lookAt({ x: x * amount, y: y * amount });
  }, { passive: true });

  // Курсор ушёл со страницы — шар возвращается в исходное положение.
  document.documentElement.addEventListener('pointerleave', () => lookAt({ x: 0, y: 0 }));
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

/* Вопросы раскрываются независимо: открытый ответ не закрывается сам. */
document.querySelectorAll('[data-faq]').forEach((item) => {
  const question = item.querySelector('[data-faq-question]');
  question.addEventListener('click', () => {
    const isOpen = item.classList.toggle('is-open');
    question.setAttribute('aria-expanded', String(isOpen));
  });
});
