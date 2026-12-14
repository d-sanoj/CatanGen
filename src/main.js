/** Entry point: start the app once the DOM is ready. */
import { AppController } from './controller/AppController.js?v=202612142030';
import { reportProblem, watchForProblems } from './utils/problems.js?v=202612142030';

const start = () => {
  watchForProblems(window);
  try {
    new AppController().init();
  } catch (error) {
    reportProblem(error, 'start-up');
  }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
