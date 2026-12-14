/**
 * A small pop-up opened from a button in the top bar: a title, a close button and
 * a body. Opens as a modal where the browser can, and closes on the backdrop.
 */
import { h } from '../utils/dom.js?v=202612142040';

export class PopUpView {
  #dialog;
  #opener;

  /**
   * @param {HTMLDialogElement} dialog  the empty <dialog> to fill
   * @param {HTMLElement} [opener]      the button that opens it
   * @param {{ id: string, title: string, body: Node | Node[] }} content
   */
  constructor(dialog, opener, { id, title, body }) {
    this.#dialog = dialog;
    this.#opener = opener;
    const close = h('button', { type: 'button', class: 'popup__close', 'aria-label': `Close ${title.toLowerCase()}`, text: '×' });
    dialog.replaceChildren(
      h('div', { class: 'popup__head' },
        h('h2', { class: 'popup__title', id, text: title }),
        close),
      ...[body].flat());
    close.addEventListener('click', () => this.close());
    // A click on the dim backdrop lands on the dialog itself, outside its content box.
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) this.close();
    });
    dialog.addEventListener('close', () => this.#sync());
    opener?.addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    this.#sync();
  }

  get isOpen() {
    return this.#dialog.hasAttribute('open');
  }

  open() {
    try {
      if (typeof this.#dialog.showModal !== 'function') throw new Error('no showModal');
      this.#dialog.showModal();
    } catch {
      this.#dialog.setAttribute('open', '');
    }
    this.#sync();
  }

  close() {
    if (typeof this.#dialog.close === 'function') this.#dialog.close();
    else this.#dialog.removeAttribute('open');
    this.#sync();
    this.#opener?.focus();
  }

  #sync() {
    this.#opener?.setAttribute('aria-expanded', String(this.isOpen));
  }
}

/** The fan-made disclaimer, moved out of the footer into its own pop-up. */
export const aboutView = (dialog, opener) => new PopUpView(dialog, opener, {
  id: 'about-title',
  title: 'About CatanGen',
  body: [
    h('p', { class: 'about__text', text: 'CatanGen is a free, fan-made tool. It is not affiliated with, endorsed by or sponsored by Catan GmbH or CATAN Studio. CATAN is a trademark of Catan GmbH. All artwork here is original.' }),
  ],
});
