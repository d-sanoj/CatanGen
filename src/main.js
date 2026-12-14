/** Entry point: start the app once the DOM is ready. */
import { AppController } from './controller/AppController.js';
import { reportProblem, watchForProblems } from './utils/problems.js';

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
