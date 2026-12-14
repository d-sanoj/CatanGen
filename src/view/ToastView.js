/**
 * Short, polite status messages ("Link copied").
 */
import { h } from '../utils/dom.js?v=202612142200';

export class ToastView {
  #root;

  constructor(root) {
    this.#root = root;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
  }

  show(message, { tone = 'info', duration = 3200 } = {}) {
    const toast = h('div', { class: `toast toast--${tone}`, text: message });
    this.#root.append(toast);
    while (this.#root.children.length > 3) this.#root.firstElementChild.remove();
    setTimeout(() => {
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 600);
    }, duration);
  }
}
