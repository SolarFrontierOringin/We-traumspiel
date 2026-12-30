(() => {
  function initManagementMenu() {
    const toggle = document.getElementById('management-menu-toggle');
    const submenu = document.getElementById('management-menu-submenu');
    if (!toggle || !submenu || toggle.dataset.bound === 'true') return;
    toggle.dataset.bound = 'true';
    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!isOpen));
      submenu.hidden = isOpen;
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initManagementMenu, { once: true });
  } else {
    initManagementMenu();
  }
})();
