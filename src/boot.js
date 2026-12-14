/*
 * Keeps the page blank until the first board is drawn, so a refresh never flashes
 * an empty frame or half-filled panels. main.js shows the page the moment the board
 * is ready. If the app never starts, the page shows itself after 3 seconds anyway.
 * A plain script (not a module) so it runs before the page is painted.
 */
(function () {
  var root = document.documentElement;
  root.classList.add('is-booting');
  setTimeout(function () { root.classList.remove('is-booting'); }, 3000);
}());
