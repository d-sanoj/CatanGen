/**
 * Shows script errors on the page itself, so a problem in one browser can be read
 * off the screen without opening the developer tools. The page keeps working.
 */

/** Which code is running. Shown in the footer, so you can tell a fresh load from an old copy. */
export const BUILD = '2026-12-16 · Back between boards, seeds for shuffles, flips kept on reload';

let box = null;

const panel = (doc) => {
  if (box?.isConnected) return box;
  box = doc.createElement('div');
  box.className = 'problems';
  box.setAttribute('role', 'alert');
  const title = doc.createElement('strong');
  title.textContent = 'Something went wrong in this browser:';
  const close = doc.createElement('button');
  close.type = 'button';
  close.className = 'problems__close';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Hide this message');
  close.addEventListener('click', () => box.remove());
  const list = doc.createElement('ul');
  list.className = 'problems__list';
  box.append(close, title, list);
  doc.body.append(box);
  return box;
};

/**
 * @param {unknown} error
 * @param {string} [where] what was happening, such as "deal animation"
 */
export function reportProblem(error, where = '') {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(where ? `CatanGen (${where}):` : 'CatanGen:', error);
  const doc = globalThis.document;
  if (!doc?.body) return;
  const item = doc.createElement('li');
  item.textContent = `${where ? `${where}: ` : ''}${message}`;
  const list = panel(doc).querySelector('.problems__list');
  if (list.children.length < 5) list.append(item);
}

/** Catch anything that slips through, and note which build is running (on <html data-build>, not shown). */
export function watchForProblems(win = globalThis.window) {
  win.addEventListener('error', (event) => reportProblem(event.error ?? event.message, 'page'));
  win.addEventListener('unhandledrejection', (event) => reportProblem(event.reason, 'page'));
  win.document.documentElement.dataset.build = BUILD;
}
