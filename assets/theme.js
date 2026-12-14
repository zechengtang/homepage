// Run before paint to avoid a flash when a theme has been saved.
(() => {
  let saved;
  try { saved = localStorage.getItem('academic-theme'); } catch { /* Storage can be unavailable for local files. */ }
  document.documentElement.dataset.theme = ['light', 'dark'].includes(saved) ? saved : 'light';
})();
