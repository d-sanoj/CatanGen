/**
 * Short, polite status messages ("Link copied"), with an optional button such as Undo.
 */
import { h } from '../utils/dom.js?v=202612142200';

export class ToastView {
  #root;

  constructor(root) {
    this.#root = root;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
  }

  /** @param {{ tone?: string, duration?: number, action?: { label: string, run: () => void } }} [options] */
  show(message, { tone = 'info', duration = 3200, action = null } = {}) {
    const toast = h('div', { class: `toast toast--${tone}` }, message);
    if (action) {
      toast.append(h('button', {
        type: 'button',
        class: 'toast__action',
        text: action.label,
        onclick: () => { toast.remove(); action.run(); },
      }));
    }
    this.#root.append(toast);
    while (this.#root.children.length > 3) this.#root.firstElementChild.remove();
    setTimeout(() => {
      toast.classList.add('is-leaving');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 600);
    }, duration);
  }
}
