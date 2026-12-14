(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-button');
  const updateThemeLabel = () => themeButton.setAttribute('aria-label', `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'} theme`);
  themeButton.hidden = false;
  updateThemeLabel();
  themeButton.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('academic-theme', root.dataset.theme); } catch { /* The theme still works without persistence. */ }
    updateThemeLabel();
  });

  const menuButton = document.querySelector('.menu-button');
  const navigation = document.querySelector('.main-navigation');
  menuButton.hidden = false;
  root.classList.add('js-ready');
  const closeMenu = () => {
    navigation.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
  };
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    navigation.classList.toggle('is-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', `${open ? 'Close' : 'Open'} navigation`);
  });
  const navLinks = [...navigation.querySelectorAll('a')];
  function setActive(id) {
    navLinks.forEach(link => {
      const active = link.hash === `#${id}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  navLinks.forEach(link => link.addEventListener('click', () => {
    closeMenu();
    setActive(link.hash.slice(1));
  }));
  document.addEventListener('click', event => {
    if (!event.target.closest('.header-controls')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menuButton.focus();
    }
  });
  window.matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);

  const tools = document.querySelector('.publication-tools');
  if (tools) {
    tools.hidden = false;
    const filters = [...tools.querySelectorAll('[data-filter]')];
    const papers = [...document.querySelectorAll('.publication')];
    const count = tools.querySelector('.publication-count');
    filters.forEach(button => button.addEventListener('click', () => {
      filters.forEach(filter => {
        const active = filter === button;
        filter.classList.toggle('active', active);
        filter.setAttribute('aria-pressed', String(active));
      });
      let visible = 0;
      papers.forEach(paper => {
        paper.hidden = button.dataset.filter !== 'all' && paper.dataset.type !== button.dataset.filter;
        if (!paper.hidden) visible++;
      });
      count.textContent = `${visible} publication${visible === 1 ? '' : 's'}`;
      const note = document.querySelector('.contribution-note');
      if (note) note.hidden = !papers.some(paper => !paper.hidden && paper.querySelector('.authors sup'));
      setActive('publications');
    }));
  }

  // Follow reading position, including when sections between navigation targets are visible.
  const trackedSections = navLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  let scheduled = false;
  const updateActiveSection = () => {
    const threshold = window.innerWidth <= 760 ? 140 : 160;
    let current = trackedSections[0]?.id;
    trackedSections.forEach(section => {
      if (section.getBoundingClientRect().top <= threshold) current = section.id;
    });
    if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) {
      // A short page can reach its end before the requested section reaches the header.
      const target = trackedSections.find(section => '#' + section.id === location.hash);
      const offset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      if (tools?.contains(document.activeElement) && tools.getBoundingClientRect().bottom > offset) current = 'publications';
      else if (target && target.getBoundingClientRect().top >= offset - 4) current = target.id;
      else if (window.scrollY > 4) current = trackedSections.at(-1)?.id;
    }
    if (current) setActive(current);
    scheduled = false;
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateActiveSection); }
  }, { passive: true });
  window.addEventListener('resize', updateActiveSection);
  window.addEventListener('hashchange', updateActiveSection);
  updateActiveSection();
})();
