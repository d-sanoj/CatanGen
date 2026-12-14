/** Minimal event emitter used by views to report user intents to controllers. */
export class Emitter {
  #handlers = new Map();

  on(type, handler) {
    if (!this.#handlers.has(type)) this.#handlers.set(type, new Set());
    this.#handlers.get(type).add(handler);
    return () => this.#handlers.get(type)?.delete(handler);
  }

  emit(type, payload) {
    this.#handlers.get(type)?.forEach((handler) => handler(payload));
  }
}
