/* Страницы клубов: ряд вкладок, фото кухни, окно брони.
   Форма никуда не отправляется: вместо отправки показывается окно «Спасибо». */

/* Мобильный: выбранный клуб стоит посередине ряда. */
(() => {
  const list = document.querySelector('[data-club-tabs]');
  const current = list.querySelector('[aria-current]');
  if (!current) return;
  const tab = current.parentElement;
  const center = () => {
    list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  };
  center();
  document.fonts.ready.then(center);
})();

/* Фото кухни сменяются сами раз в четыре секунды, листаются пальцем и точками.
   В конце ряда стоит копия первого фото: после последнего лента едет вперёд,
   а не отматывается назад, и с копии незаметно встаёт на начало. */
(() => {
  const PAUSE = 4000;
  const media = document.querySelector('[data-kitchen]');
  const slides = media.querySelector('[data-kitchen-slides]');
  const dots = [...media.querySelectorAll('[data-kitchen-dot]')];
  if (dots.length < 2) return; // одно фото, листать нечего
  const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isVisible = false;
  let isTouched = false;
  let timer;
  let idle;

  const copy = slides.firstElementChild.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  slides.append(copy);

  const position = () => Math.round(slides.scrollLeft / slides.clientWidth);
  const go = (index) => {
    slides.scrollTo({ left: index * slides.clientWidth, behavior: isMotionReduced.matches ? 'instant' : 'smooth' });
  };

  /* Отсчёт начинается заново после каждого движения ленты. */
  const restart = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const isIdle = isVisible && !isTouched && !document.hidden && !isMotionReduced.matches
        && !document.querySelector('dialog[open]') && !media.querySelector(':focus-visible');
      if (isIdle) go(position() + 1);
      restart();
    }, PAUSE);
  };

  const settle = () => {
    if (position() >= dots.length) slides.scrollTo({ left: 0, behavior: 'instant' });
  };

  slides.addEventListener('scroll', () => {
    const index = position() % dots.length;
    dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    clearTimeout(idle);
    idle = setTimeout(() => { if (!isTouched) settle(); }, 120);
  }, { passive: true });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      go(i);
      restart();
    });
  });

  slides.addEventListener('touchstart', () => { isTouched = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((type) => {
    slides.addEventListener(type, () => {
      isTouched = false;
      clearTimeout(idle);
      idle = setTimeout(settle, 400);
      restart();
    }, { passive: true });
  });

  new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    /* следующие фото загружены до того, как до них дойдёт очередь */
    if (isVisible) slides.querySelectorAll('img').forEach((image) => { image.loading = 'eager'; });
    restart();
  }, { threshold: 0.3 }).observe(media);
})();

/* Окно с меню: вкладки «Кухня» и «Бар» */
(() => {
  const popup = document.querySelector('[data-food]');
  const tabs = [...popup.querySelectorAll('[data-food-tab]')];
  const panels = [...popup.querySelectorAll('[data-food-panel]')];

  const select = (index) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    panels[index].scrollTop = 0;
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const next = (i + step + tabs.length) % tabs.length;
      select(next);
      tabs[next].focus();
    });
  });

  document.querySelector('[data-food-open]').addEventListener('click', () => {
    popup.showModal();
    select(0);
  });
})();

/* Окно брони */
(() => {
  const popup = document.querySelector('[data-booking]');
  const success = document.querySelector('[data-success]');
  const form = popup.querySelector('[data-booking-form]');
  const submit = popup.querySelector('[data-booking-submit]');
  const dates = popup.querySelector('[data-dates]');
  const monthLabel = popup.querySelector('[data-month-label]');
  const { name, phone, consent } = form.elements;

  const pad = (value) => String(value).padStart(2, '0');
  const startTime = { fromHour: 16, fromMinute: 30, toHour: 21, toMinute: 0 };
  let today;
  let month; // первое число открытого месяца
  let selected; // выбранный день
  let time;
  let tableName;

  /* ---- Календарь ---- */

  const renderMonth = () => {
    const year = month.getFullYear();
    const index = month.getMonth();
    const isThisYear = year === today.getFullYear();
    const title = month.toLocaleDateString('ru-RU', { month: 'long' });
    monthLabel.textContent = isThisYear ? title : `${title} ${year}`;
    popup.querySelector('[data-month="-1"]').disabled = month <= today;

    const total = new Date(year, index + 1, 0).getDate();
    dates.replaceChildren(...Array.from({ length: total }, (_, i) => {
      const day = new Date(year, index, i + 1);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'calendar__date text-caption';
      button.textContent = i + 1;
      button.disabled = day < today;
      button.setAttribute('aria-pressed', String(day.getTime() === selected?.getTime()));
      button.setAttribute('aria-label', day.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }));
      button.addEventListener('click', () => {
        selected = day;
        [...dates.children].forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        update();
      });
      return button;
    }));
    dates.firstElementChild.style.gridColumnStart = (month.getDay() + 6) % 7 + 1;
  };

  popup.querySelectorAll('[data-month]').forEach((button) => {
    button.addEventListener('click', () => {
      month = new Date(month.getFullYear(), month.getMonth() + Number(button.dataset.month), 1);
      renderMonth();
    });
  });

  /* ---- Время: часы по одному, минуты по полчаса ---- */

  const renderTime = () => {
    popup.querySelectorAll('[data-time]').forEach((output) => {
      output.textContent = pad(time[output.dataset.time]);
    });
  };

  popup.querySelectorAll('[data-time-step]').forEach((button) => {
    const [key, direction] = button.dataset.timeStep.split(' ');
    const [step, limit] = key.endsWith('Hour') ? [1, 24] : [30, 60];
    button.addEventListener('click', () => {
      time[key] = (time[key] + direction * step + limit) % limit;
      renderTime();
    });
  });

  /* ---- Поля ---- */

  const errorOf = (input) => {
    if (!input.value.trim()) return 'Это поле обязательно для заполнения';
    if (input === phone && phone.value.replace(/\D/g, '').length < 10) return 'Проверьте номер телефона';
    return '';
  };

  const showError = (input, text) => {
    const field = input.closest('.input-field');
    field.classList.toggle('is-invalid', Boolean(text));
    field.querySelector('.input-field__error').textContent = text;
    input.setAttribute('aria-invalid', String(Boolean(text)));
  };

  const update = () => {
    submit.disabled = !(selected && !errorOf(name) && !errorOf(phone) && consent.checked);
  };

  [name, phone].forEach((input) => {
    input.addEventListener('blur', () => {
      if (popup.open) showError(input, errorOf(input));
    });
    input.addEventListener('input', () => {
      if (!errorOf(input)) showError(input, '');
    });
  });
  form.addEventListener('input', update);

  /* ---- Открыть, закрыть, «отправить» ---- */

  /* ---- Линия над кнопкой: только пока под кнопкой есть скрытые поля ---- */

  const submitBar = submit.parentElement;
  const lastField = consent.closest('label');
  const updateSubmitLine = () => {
    const isSettled = lastField.getBoundingClientRect().bottom <= submitBar.getBoundingClientRect().top + 1;
    submitBar.classList.toggle('is-settled', isSettled);
  };
  form.addEventListener('scroll', updateSubmitLine, { passive: true });
  // высота меняется от поворота экрана, ошибок в полях и числа недель в месяце
  const resizes = new ResizeObserver(updateSubmitLine);
  [form, ...form.children].forEach((node) => resizes.observe(node));

  const open = (table) => {
    form.reset();
    [name, phone].forEach((input) => showError(input, ''));
    today = new Date();
    today.setHours(0, 0, 0, 0);
    month = new Date(today.getFullYear(), today.getMonth(), 1);
    selected = undefined;
    time = { ...startTime };
    tableName = table;
    popup.querySelector('[data-booking-table]').textContent = table;
    renderMonth();
    renderTime();
    update();
    popup.showModal();
    form.scrollTop = 0;
    updateSubmitLine();
  };

  document.querySelectorAll('[data-table]').forEach((marker) => {
    marker.addEventListener('click', () => open(marker.dataset.table));
  });

  /* На экране успеха клиент видит, что именно выбрал. */
  const showSummary = () => {
    const day = selected.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const weekday = selected.toLocaleDateString('ru-RU', { weekday: 'long' });
    const year = selected.getFullYear() === today.getFullYear() ? '' : ` ${selected.getFullYear()}`;
    const [from, to] = ['from', 'to'].map((key) => `${pad(time[`${key}Hour`])}:${pad(time[`${key}Minute`])}`);
    success.querySelector('[data-success-address]').textContent = document.querySelector('[data-club-address]')
      .textContent.replace(/(г|ул)\. /g, '$1.\u00a0'); // «ул.» не отрывается от названия
    success.querySelector('[data-success-table]').textContent = tableName.replace(/^стола /, '');
    success.querySelector('[data-success-date]').textContent = `${day}${year}, ${weekday}`;
    success.querySelector('[data-success-time]').textContent = `с ${from} до ${to}`;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    showSummary();
    popup.close();
    success.showModal();
  });
})();

/* Любое окно закрывают крестик, кнопка внутри, Esc и нажатие мимо. */
document.querySelectorAll('.popup').forEach((dialog) => {
  dialog.querySelectorAll('[data-close]').forEach((button) => {
    /* не дать полю показать ошибку, пока закрывают окно */
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    button.addEventListener('click', () => dialog.close());
  });
  let isBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => { isBackdrop = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && isBackdrop) dialog.close();
  });
});
