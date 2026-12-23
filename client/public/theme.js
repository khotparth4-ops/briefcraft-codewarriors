// Sets the theme before the first paint, so the page never flashes the wrong colours.
(function () {
  var t = null;
  try { t = localStorage.getItem('br-cw-theme'); } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = t;
})();
