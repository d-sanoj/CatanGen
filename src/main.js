/** Entry point: start the app once the DOM is ready. */
import { AppController } from './controller/AppController.js?v=202612142040';
import { reportProblem, watchForProblems } from './utils/problems.js?v=202612142040';

/** Most it waits for the board's pictures before showing the page anyway. */
const ART_WAIT_MS = 800;

/** Shows the page that src/boot.js kept blank. */
const reveal = () => document.documentElement.classList.remove('is-booting');

/** Resolves once the first board's pictures are ready to paint, or after `ms`. */
const boardArtReady = (ms) => {
  const sources = new Set([...document.querySelectorAll('#board image')].map((image) => image.getAttribute('href')));
  const decoded = [...sources].map((src) => {
    const image = new Image();
    image.src = src;
    return image.decode().catch(() => {});
  });
  return Promise.race([Promise.all(decoded), new Promise((resolve) => { setTimeout(resolve, ms); })]);
};

const start = () => {
  watchForProblems(window);
  try {
    new AppController().init();
  } catch (error) {
    reportProblem(error, 'start-up');
    reveal();
    return;
  }
  boardArtReady(ART_WAIT_MS).then(reveal, reveal);
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
