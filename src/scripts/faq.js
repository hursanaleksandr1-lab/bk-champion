/* Вопросы раскрываются независимо: открытый ответ не закрывается сам. */
document.querySelectorAll('[data-faq]').forEach((item) => {
  const question = item.querySelector('[data-faq-question]');
  question.addEventListener('click', () => {
    const isOpen = item.classList.toggle('is-open');
    question.setAttribute('aria-expanded', String(isOpen));
  });
});
