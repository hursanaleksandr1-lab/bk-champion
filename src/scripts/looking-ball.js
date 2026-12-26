/* Шар с номером поворачивается за курсором: восьмёрка на главной, шары в карточках «Школы».
   Кружок и номер нарисованы на сфере: каждая точка контура поднимается на шар,
   поворачивается вместе с ним и проецируется обратно. Поэтому у края рисунок сжимается сам.

   Разметка: svg[data-ball="cx cy r"] — центр и радиус шара в единицах рисунка,
   внутри path[data-ball-face]. data-ball-reach — расстояние в px, на котором поворот
   нарастает; без него это радиус шара. Маленькому шару нужно больше, иначе номер
   упирается в край, едва курсор отошёл. */

(() => {
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMotionReduced) return;

  const MAX_TURN = (38 * Math.PI) / 180; // наибольший угол поворота
  const SPEED = 7; // чем больше, тем быстрее догоняет курсор
  const CURVE_STEPS = 10; // на сколько отрезков делится кривая: у края контур остаётся гладким

  /* Контур → точки на сфере. В рисунках только команды M, L, H, V, C и Z. */
  function parseFace(node, lift) {
    let current = [0, 0];
    const curve = (a, b, c, d) => Array.from({ length: CURVE_STEPS }, (_, i) => {
      const t = (i + 1) / CURVE_STEPS;
      const u = 1 - t;
      return [0, 1].map((k) =>
        u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
    });
    const commands = node.getAttribute('d').match(/[MLHVCZ][^MLHVCZ]*/g).map((part) => {
      const numbers = (part.slice(1).match(/-?[\d.]+/g) || []).map(Number);
      if (part[0] === 'V') numbers.unshift(current[0]);
      if (part[0] === 'H') numbers.push(current[1]);
      const points = [];
      for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
      const outline = part[0] === 'C' ? curve(current, ...points) : points;
      if (points.length) current = points.at(-1);
      return { letter: 'MZ'.includes(part[0]) ? part[0] : 'L', points: outline.map(lift) };
    });
    return { node, commands };
  }

  document.querySelectorAll('[data-ball]').forEach((ball) => {
    const [centerX, centerY, radius] = ball.dataset.ball.split(' ').map(Number);
    const lift = ([px, py]) => {
      const x = (px - centerX) / radius;
      const y = (py - centerY) / radius;
      return [x, y, Math.sqrt(Math.max(1 - x * x - y * y, 0))];
    };
    const faces = [...ball.querySelectorAll('[data-ball-face]')].map((node) => parseFace(node, lift));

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
        return `${((x + dx * shift) * radius + centerX).toFixed(2)} ${((y + dy * shift) * radius + centerY).toFixed(2)}`;
      };
      faces.forEach(({ node, commands }) => {
        node.setAttribute('d', commands
          .map(({ letter, points }) => letter + points.map(project).join(' ')).join(''));
      });
    }

    function tick(time) {
      const passed = Math.min(Math.max(time - lastTime, 0) / 1000, 0.05);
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
      const reach = Number(ball.dataset.ballReach) || rect.width / 2;
      const x = (event.clientX - rect.left - rect.width / 2) / reach;
      const y = (event.clientY - rect.top - rect.height / 2) / reach;
      const distance = Math.hypot(x, y) || 1;
      const amount = (MAX_TURN * Math.tanh(distance * 0.7)) / distance;
      lookAt({ x: x * amount, y: y * amount });
    }, { passive: true });

    // Курсор ушёл со страницы — шар возвращается в исходное положение.
    document.documentElement.addEventListener('pointerleave', () => lookAt({ x: 0, y: 0 }));
  });
})();
