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
