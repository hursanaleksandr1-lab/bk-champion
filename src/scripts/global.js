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
