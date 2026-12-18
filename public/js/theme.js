/* Applies the saved light / dark choice before the page paints (no flash). */
(function () {
  try {
    if (localStorage.getItem('cb_theme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  } catch (e) {}
})();
