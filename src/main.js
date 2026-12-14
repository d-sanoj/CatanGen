/** Entry point: start the app once the DOM is ready. */
import { AppController } from './controller/AppController.js';

const start = () => new AppController().init();

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
