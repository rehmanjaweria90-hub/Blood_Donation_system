/* Runs in <head> BEFORE the page paints so there is no light/dark flash. */
(function () {
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem('lifeflow:theme')); } catch (e) {}
  var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', saved || (dark ? 'dark' : 'light'));
})();
