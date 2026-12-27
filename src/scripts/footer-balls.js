/* Шары в подвале: лежат горсткой, как в макете, их можно хватать и бросать
   курсором или пальцем. Своя физика на кругах, без библиотеки.
   Пока шары никто не трогал или всё остановилось, расчёт не идёт. */

(() => {
  const footer = document.querySelector('.footer');
  const layer = document.querySelector('[data-balls]');
  const sprite = new URL('../images/balls.svg?v=2026-12-27b', document.currentScript.src).href;

  /* Раскладка из Figma (footer__balls): номер, центр x, центр y. Часть повторов
     заменена, чтобы были все номера от 1 до 15. Размеры в единицах макета, 10 единиц = 1rem. */
  const LAYOUTS = [
    { media: '(min-width: 1204px)', width: 1920, height: 160.4, size: 85, balls: [
      [1, 77.5, 116.5], [4, 163.5, 116.5], [12, 249.6, 116.6], [13, 335.6, 116.6], [2, 206.5, 42.6],
      [3, 292.5, 42.5], [4, 378.5, 42.5], [8, 637.6, 42.6], [15, 723.6, 42.6], [10, 1239.5, 42.5],
      [11, 1324.6, 42.6], [3, 1410.5, 42.5], [14, 894.6, 42.6], [7, 421.5, 116.5], [9, 507.5, 116.5],
      [12, 593.6, 116.6], [5, 679.5, 117.2], [13, 765.5, 116.5], [2, 851.5, 116.6], [6, 937.5, 116.5],
      [10, 1024.5, 116.5], [9, 1109.5, 116.5], [7, 1195.5, 116.6], [8, 1281.5, 116.5], [1, 1367.5, 116.5],
      [11, 1453.6, 116.6], [14, 1539.6, 116.6], [6, 1625.5, 116.5], [5, 1711.5, 117.2], [1, 1797.5, 116.5],
    ] },
    /* 768: в Figma 18 шаров по 85, по решению пользователя 25 по 60 */
    { media: '(min-width: 768px)', width: 768, height: 165, size: 60, balls: [
      [1, 50.1, 135], [4, 110.8, 135], [12, 171.5, 135], [14, 232.2, 135], [3, 292.9, 135],
      [9, 353.6, 135], [12, 414.4, 135], [5, 475.1, 135], [15, 535.8, 135], [1, 596.5, 135],
      [2, 657.1, 135], [10, 717.9, 135], [11, 80.5, 83.2], [2, 141.2, 83.2], [6, 201.9, 83.2],
      [4, 262.6, 83.2], [7, 384.0, 83.2], [10, 444.7, 83.2], [2, 505.4, 83.2], [14, 626.8, 83.2],
      [5, 687.5, 83.2], [9, 171.5, 31.5], [13, 232.2, 31.5], [8, 414.4, 31.5], [4, 657.1, 31.5],
    ] },
    { media: 'all', width: 360, height: 98, size: 35, balls: [
      [2, 17.5, 80.5], [1, 52.5, 80.5], [2, 245.5, 49.5], [4, 87.5, 80.5], [11, 104.5, 49.5],
      [4, 34.5, 50.5], [5, 122.5, 80.5], [9, 174.5, 48.5], [2, 227.5, 18.5], [5, 264.5, 17.5],
      [11, 52.5, 17.5], [5, 17.5, 18.5], [14, 157.5, 80.5], [10, 227.5, 80], [15, 297.5, 80.5],
      [4, 309.5, 29.5], [14, 342.5, 45.5], [12, 192.5, 80.5], [8, 209.5, 49.5], [3, 156.5, 17.5],
      [12, 69.5, 48.5], [6, 262.5, 80.5], [12, 333.5, 79.5], [7, 280.5, 49.5], [13, 139.5, 49.5],
    ] },
  ];

  /* Характер движения. Скорости и ускорения — в диаметрах шара в секунду,
     чтобы на всех ширинах шары вели себя одинаково. */
  const GRAVITY = 40;
  const BOUNCE = 0.42;
  const MAX_SPEED = 38;
  const AIR_DRAG = 0.25;
  const ROLL_DRAG = 1.3;
  const GRAB_STIFFNESS = 20; // насколько быстро шар догоняет палец
  const THROW = 0.85; // доля скорости руки, которая достаётся шару
  /* Вращение берётся только из трения: чем сильнее прижат шар, тем больше
     оно может его закрутить. Без этого предела шары в куче раскручиваются сами. */
  const BALL_FRICTION = 0.06; // шар о шар: гладкие, почти не цепляются
  const FLOOR_FRICTION = 0.2; // о пол: сперва скользит, потом катится
  const MAX_SPIN = 10; // радиан в секунду, около полутора оборотов
  const INERTIA = 2.5; // сплошной шар: насколько легче закрутить, чем сдвинуть
  const STEP = 1 / 240;
  const DRAG_START = 3; // px: простое нажатие кучу не будит

  const HAND_STOPPED = 100; // мс без движения: рука остановилась, броска нет

  let balls = [];
  let size = 0;
  let bounds = { width: 0, height: 0 };
  let grabbed = null;
  let release = null;
  let frame = 0;
  let lastTime = 0;
  let restTime = 0;
  let leftover = 0;

  function draw(ball) {
    ball.node.style.transform =
      `translate(${ball.x - size / 2}px, ${ball.y - size / 2}px) rotate(${ball.angle}rad)`;
  }

  function build() {
    const layout = LAYOUTS.find((item) => window.matchMedia(item.media).matches);
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 10;
    const rect = layer.getBoundingClientRect();

    cancelAnimationFrame(frame);
    frame = 0;
    if (release) release();
    grabbed = null;
    size = layout.size * unit;
    bounds = { width: rect.width, height: rect.height };
    layer.style.setProperty('--ball-size', `${size}px`);
    // Обводка шара и номера: в рисунке 1 на 85, на экране не тоньше 1px.
    layer.style.setProperty('--ball-line', `${Math.max(1, 85 / size)}px`);

    balls = layout.balls
      .map(([number, x, y]) => ({
        number,
        x: rect.width / 2 + (x - layout.width / 2) * unit,
        y: rect.height - (layout.height - y) * unit,
        vx: 0,
        vy: 0,
        angle: 0,
        spin: 0,
      }))
      // на узком экране горстка обрезана по краям: совсем скрытые не нужны
      .filter((ball) => ball.x > -size / 2 && ball.x < rect.width + size / 2);

    layer.replaceChildren(...balls.map((ball) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', `${sprite}#ball-${ball.number}`);
      node.setAttribute('class', 'ball');
      node.append(use);
      node.addEventListener('pointerdown', (event) => grab(event, ball));
      // На айфоне touch-action у рисунка не срабатывает, и вместе с шаром ехала
      // страница: пока палец на шаре, прокрутку отменяем сами.
      ['touchstart', 'touchmove'].forEach((type) => {
        node.addEventListener(type, (event) => {
          if (event.cancelable) event.preventDefault();
        }, { passive: false });
      });
      ball.node = node;
      // Обрезанный краем шар не выталкивается рывком: его граница
      // подтягивается к краю экрана по мере того, как он заходит внутрь.
      ball.left = Math.min(size / 2, ball.x);
      ball.right = Math.max(rect.width - size / 2, ball.x);
      draw(ball);
      return node;
    }));
  }

  /* ---------- Захват ---------- */

  function grab(event, ball) {
    if (grabbed || event.button !== 0) return;
    event.preventDefault();

    const rect = layer.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    const offset = { x: ball.x - (start.x - rect.left), y: ball.y - (start.y - rect.top) };
    const { node } = ball;
    const pointer = event.pointerId;

    let samples = [{ ...start, time: performance.now() }];
    ball.hand = { x: 0, y: 0, time: performance.now() };

    node.setPointerCapture(pointer);
    node.classList.add('ball--grabbed');

    const finish = () => {
      if (grabbed === ball) {
        // Рука двигалась до самого конца — шар летит с её скоростью,
        // остановилась — просто падает.
        const isMoving = performance.now() - ball.hand.time < HAND_STOPPED;
        ball.vx = isMoving ? ball.hand.x * THROW : 0;
        ball.vy = isMoving ? ball.hand.y * THROW : 0;
        limitSpeed(ball);
        grabbed = null;
      }
      release = null;
      node.classList.remove('ball--grabbed');
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', end);
      node.removeEventListener('pointercancel', end);
      node.removeEventListener('lostpointercapture', end);
      if (node.hasPointerCapture(pointer)) node.releasePointerCapture(pointer);
    };
    const end = (e) => {
      if (e.pointerId === pointer) finish();
    };
    const move = (e) => {
      if (e.pointerId !== pointer) return;
      if (e.buttons === 0) { // кнопка уже отпущена, а событие потерялось
        finish();
        return;
      }
      if (grabbed !== ball) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_START) return;
        grabbed = ball;
        release = finish;
      }

      const time = performance.now();
      samples.push({ x: e.clientX, y: e.clientY, time });
      samples = samples.filter((sample) => time - sample.time <= 80);
      const seconds = (time - samples[0].time) / 1000;
      if (seconds > 0.005) {
        ball.hand.x = (e.clientX - samples[0].x) / seconds;
        ball.hand.y = (e.clientY - samples[0].y) / seconds;
      }
      ball.hand.time = time;

      const area = layer.getBoundingClientRect();
      ball.targetX = e.clientX - area.left + offset.x;
      ball.targetY = e.clientY - area.top + offset.y;
      wake();
    };

    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('lostpointercapture', end);
  }

  /* ---------- Физика ---------- */

  function clamp(value, limit) {
    return Math.min(Math.max(value, -limit), limit);
  }

  function limitSpeed(ball) {
    const max = MAX_SPEED * size;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > max) {
      ball.vx *= max / speed;
      ball.vy *= max / speed;
    }
  }

  function separate() {
    const radius = size / 2;
    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) >= size || Math.abs(dy) >= size) continue;
        const distance = Math.hypot(dx, dy) || 0.001;
        if (distance >= size) continue;
        const weightA = a === grabbed ? 0.1 : 1;
        const weightB = b === grabbed ? 0.1 : 1;
        const push = ((size - distance) * 0.8) / (weightA + weightB) / distance;
        a.x -= dx * push * weightA;
        a.y -= dy * push * weightA;
        b.x += dx * push * weightB;
        b.y += dy * push * weightB;
      }
    }
    for (const ball of balls) {
      ball.x = Math.min(Math.max(ball.x, ball.left), ball.right);
      ball.y = Math.min(Math.max(ball.y, radius), bounds.height - radius);
    }
  }

  function step() {
    const radius = size / 2;
    const quiet = size * 0.8; // слабые удары гасятся, иначе куча дрожит

    for (const ball of balls) {
      if (ball === grabbed) {
        ball.vx = (ball.targetX - ball.x) * GRAB_STIFFNESS;
        ball.vy = (ball.targetY - ball.y) * GRAB_STIFFNESS;
      } else {
        ball.vy += GRAVITY * size * STEP;
        ball.vx *= 1 - AIR_DRAG * STEP;
        ball.vy *= 1 - AIR_DRAG * STEP;
      }
      limitSpeed(ball);
      ball.fromX = ball.x;
      ball.fromY = ball.y;
      ball.x += ball.vx * STEP;
      ball.y += ball.vy * STEP;
      ball.angle += ball.spin * STEP;
    }

    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 0.001;
        if (distance >= size) continue;

        const nx = dx / distance;
        const ny = dy / distance;
        // шар в руке тяжелее остальных: расталкивает, а не застревает
        const weightA = a === grabbed ? 0.1 : 1;
        const weightB = b === grabbed ? 0.1 : 1;
        const total = weightA + weightB;
        const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (approach <= 0) continue;
        const impulse = (approach * (approach > quiet ? 1 + BOUNCE : 1)) / total;
        a.vx -= nx * impulse * weightA;
        a.vy -= ny * impulse * weightA;
        b.vx += nx * impulse * weightB;
        b.vy += ny * impulse * weightB;

        // Трение гасит проскальзывание поверхностей и на этом останавливается.
        const slip = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx - (a.spin + b.spin) * radius;
        const limit = BALL_FRICTION * impulse;
        const rub = clamp(slip / (2 + 2 * INERTIA), limit);
        a.spin += (rub * INERTIA) / radius;
        b.spin += (rub * INERTIA) / radius;
        a.vx -= ny * rub * weightA;
        a.vy += nx * rub * weightA;
        b.vx += ny * rub * weightB;
        b.vy -= nx * rub * weightB;
      }
    }

    // Плотная куча расходится не сразу: наложение снимается несколькими проходами.
    for (let pass = 0; pass < 8; pass += 1) separate();

    for (const ball of balls) {
      ball.left = Math.max(ball.left, Math.min(radius, ball.x));
      ball.right = Math.min(ball.right, Math.max(bounds.width - radius, ball.x));

      if (ball.x <= ball.left) {
        ball.x = ball.left;
        if (ball.vx < 0) ball.vx *= -BOUNCE;
      } else if (ball.x >= ball.right) {
        ball.x = ball.right;
        if (ball.vx > 0) ball.vx *= -BOUNCE;
      }
      if (ball.y <= radius) {
        if (ball.vy < 0) ball.vy *= -BOUNCE;
      } else if (ball.y >= bounds.height - radius) {
        if (ball.vy > 0) ball.vy = ball.vy > quiet ? ball.vy * -BOUNCE : 0;
        ball.vx *= 1 - ROLL_DRAG * STEP;
        const grip = (FLOOR_FRICTION * GRAVITY * size * INERTIA * STEP) / radius;
        ball.spin += clamp(ball.vx / radius - ball.spin, grip);
      }
      // в руке шар не крутится
      ball.spin *= 1 - (ball === grabbed ? 20 : 0.8) * STEP;
      ball.spin = clamp(ball.spin, MAX_SPIN);

      // Медленный шар, зажатый соседями: скорость по настоящему сдвигу.
      // Так куча успокаивается, а не дрожит.
      const speed = Math.hypot(ball.vx, ball.vy);
      if (ball !== grabbed && speed < size * 2) {
        const realX = (ball.x - ball.fromX) / STEP;
        const realY = (ball.y - ball.fromY) / STEP;
        if (Math.hypot(realX, realY) < speed) {
          ball.vx = realX * 0.98;
          ball.vy = realY * 0.98;
        }
      }
    }
  }

  function tick(time) {
    const passed = Math.min((time - lastTime) / 1000, 1 / 20);
    lastTime = time;
    leftover += passed;

    const before = balls.map((ball) => [ball.x, ball.y]);
    while (leftover >= STEP) {
      step();
      leftover -= STEP;
    }
    balls.forEach(draw);

    // Почти не сдвинулись за полсекунды — останавливаем расчёт.
    const isStill = balls.every((ball, i) => Math.abs(ball.spin) < 0.3
      && Math.hypot(ball.x - before[i][0], ball.y - before[i][1]) <= size * 0.08 * passed + 0.001);
    restTime = isStill && !grabbed ? restTime + passed : 0;
    if (restTime > 0.5) {
      balls.forEach((ball) => { ball.vx = 0; ball.vy = 0; ball.spin = 0; });
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function wake() {
    restTime = 0;
    if (frame) return;
    leftover = 0;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  /* Меняется размер подвала — горстка собирается заново под новую ширину. */
  new ResizeObserver(() => {
    const rect = layer.getBoundingClientRect();
    if (rect.width !== bounds.width || rect.height !== bounds.height) build();
  }).observe(footer);
})();
