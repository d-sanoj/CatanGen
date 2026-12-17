/**
 * Composition root: creates the store, views and controllers, wires intents to actions
 * and renders views from state. Views never touch the store directly.
 */
import { appReducer, createInitialState } from '../model/appState.js?v=202612142200';
import { Board } from '../model/Board.js?v=202612142200';
import { createStore } from '../model/Store.js?v=202612142200';
import { isFixedLayout, sanitizeSettings } from '../model/Settings.js?v=202612142200';
import { persistState } from '../middleware/persistState.js?v=202612142200';
import { boardEntry, syncUrl } from '../middleware/syncUrl.js?v=202612142200';
import { validateSettings } from '../middleware/validateSettings.js?v=202612142200';
import { analyzeBoard } from '../services/fairness.service.js?v=202612142200';
import { encodeBoard, parseShareHash } from '../services/share.service.js?v=202612142200';
import { createStorage } from '../services/storage.service.js?v=202612142200';
import { ActionBarView } from '../view/ActionBarView.js?v=202612142200';
import { BoardView } from '../view/BoardView.js?v=202612142200';
import { ControlsView } from '../view/ControlsView.js?v=202612142200';
import { aboutView } from '../view/PopUpView.js?v=202612142200';
import { PrintSummaryView } from '../view/PrintSummaryView.js?v=202612142200';
import { StatsView } from '../view/StatsView.js?v=202612142200';
import { ToastView } from '../view/ToastView.js?v=202612142200';
import { TopbarToolsView } from '../view/TopbarToolsView.js?v=202612142200';
import { BoardController } from './BoardController.js?v=202612142200';
import { SettingsController } from './SettingsController.js?v=202612142200';
import { ShareController } from './ShareController.js?v=202612142200';
import { reportProblem } from '../utils/problems.js?v=202612142200';

const SHORTCUTS = Object.freeze({
  g: 'generate',
  n: 'reshuffle-numbers',
  t: 'reshuffle-terrain',
  r: 'reveal-all',
  f: 'reveal-next',
});

/** The face-down tokens in saved data, minus anything that isn't a token on this board. */
const hiddenOn = (board, list) => {
  const tokens = new Set(board.tokenIndices());
  return Array.isArray(list) ? list.filter((i) => tokens.has(i)) : [];
};

export class AppController {
  #doc;
  #win;
  #store;
  #storage;
  #views;
  #board;
  #settings;
  #share;
  #analyses = new WeakMap();
  #hiddenCache = { source: null, set: new Set() };

  constructor({ doc = document, win = window } = {}) {
    this.#doc = doc;
    this.#win = win;
  }

  init() {
    const $ = (id) => this.#doc.getElementById(id);
    this.#storage = createStorage(this.#win.localStorage);
    const saved = this.#storage.load();

    this.#store = createStore(
      appReducer,
      createInitialState(sanitizeSettings(saved?.settings)),
      [validateSettings, persistState(this.#storage), syncUrl(this.#win)],
    );

    const toast = new ToastView($('toasts'));
    const notify = (message, options) => toast.show(message, options);
    this.#views = {
      board: new BoardView($('board')),
      actions: new ActionBarView($('actions')),
      controls: new ControlsView($('controls')),
      stats: new StatsView($('stats')),
      about: aboutView($('about'), $('about-open')),
      tools: new TopbarToolsView(this.#doc.querySelector('.topbar__tools'), $('share')),
      print: new PrintSummaryView($('print-summary')),
      toast,
    };

    this.#board = new BoardController(this.#store, { notify });
    this.#settings = new SettingsController(this.#store, this.#board);
    this.#share = new ShareController(this.#store, {
      boardController: this.#board, boardView: this.#views.board, notify, win: this.#win,
    });

    this.#bindViews();
    this.#bindKeyboard();
    this.#store.subscribe((state) => this.#render(state));
    this.#bindHistory();

    const entry = boardEntry(this.#win.history.state);
    if (!this.#loadFromHash({ entry, saved }) && !this.#loadSaved(saved)) this.#board.generate();
    this.#render(this.#store.getState());
  }

  /** Back and Forward return to a board as it was left; a link pasted into the address bar opens fresh. */
  #bindHistory() {
    this.#win.addEventListener('popstate', (event) => {
      const entry = boardEntry(event.state);
      if (entry) this.#loadFromHash({ entry });
    });
    this.#win.addEventListener('hashchange', () => {
      if (!boardEntry(this.#win.history.state)) this.#loadFromHash({ announce: true });
    });
  }

  #bindViews() {
    const { board, actions, controls, tools } = this.#views;
    board.on('reveal', (index) => this.#board.revealToken(index));
    actions.on('action', (action) => this.#runAction(action));
    controls.on('action', (action) => this.#runAction(action));
    controls.on('players', (specId) => this.#settings.setPlayers(specId));
    controls.on('mode', (mode) => this.#settings.setMode(mode));
    controls.on('rule', ({ id, value }) => this.#settings.setRule(id, value));
    controls.on('hideNumbers', (value) => this.#settings.setHideNumbers(value));
    controls.on('showPips', (value) => this.#settings.setShowPips(value));
    controls.on('animations', (value) => this.#settings.setAnimations(value));
    tools.on('seed', (text) => this.#share.useSeed(text));
    tools.on('action', (action) => this.#runAction(action));
    this.#oneSectionOpen();
    this.#fadeSidebarEdge();
  }

  /** Keep one sidebar section open at a time, also in browsers that ignore <details name>. */
  #oneSectionOpen() {
    const sidebar = this.#doc.querySelector('.sidebar');
    sidebar?.addEventListener('toggle', (event) => {
      const opened = event.target;
      const isOpen = event.newState ? event.newState === 'open' : opened.open;
      if (!isOpen || opened.getAttribute?.('name') !== 'sidebar') return;
      sidebar.querySelectorAll('details[name="sidebar"][open]').forEach((other) => {
        if (other !== opened) other.open = false;
      });
    }, true);
  }

  /** Fade the sidebar's bottom edge while more of it is below, so it reads as scrollable. */
  #fadeSidebarEdge() {
    const sidebar = this.#doc.querySelector('.sidebar');
    if (!sidebar) return;
    const win = this.#doc.defaultView;
    const update = () => {
      const more = sidebar.scrollHeight - sidebar.clientHeight - sidebar.scrollTop > 4;
      sidebar.classList.toggle('has-more', more);
    };
    const soon = () => (win?.requestAnimationFrame ?? setTimeout)(update);
    sidebar.addEventListener('scroll', update, { passive: true });
    sidebar.addEventListener('toggle', soon, true);
    win?.addEventListener('resize', soon);
    if (win?.ResizeObserver) {
      const observer = new win.ResizeObserver(soon);
      observer.observe(sidebar);
      [...sidebar.children].forEach((child) => observer.observe(child));
    }
    soon();
  }

  #runAction(action) {
    const handlers = {
      generate: () => this.#views.board.dealing('board', () => this.#board.generate()),
      'reshuffle-numbers': () => this.#views.board.dealing('numbers', () => this.#board.reshuffle('numbers')),
      'reshuffle-terrain': () => this.#views.board.dealing('terrain', () => this.#board.reshuffle('terrain')),
      'reveal-next': () => this.#board.revealNext(),
      'reveal-all': () => this.#board.revealAll(),
      'hide-all': () => this.#settings.setHideNumbers(true),
      'toggle-hide': () => this.#settings.setHideNumbers(!this.state.settings.hideNumbers),
      share: () => this.#share.copyLink(),
      export: () => this.#share.exportPng(),
      print: () => this.#share.print(),
    };
    try {
      handlers[action]?.();
    } catch (error) {
      reportProblem(error, action);
    }
  }

  #bindKeyboard() {
    this.#doc.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const action = SHORTCUTS[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      this.#runAction(action);
    });
  }

  /**
   * Returns true when the hash held a board (valid or not) and was handled.
   * `entry` (the history entry's state) and `saved` (the last visit) say which tokens were already flipped.
   */
  #loadFromHash({ announce = false, entry = null, saved = null }) {
    const shared = parseShareHash(this.#win.location.hash);
    if (!shared) return false;
    if (shared.invalid) {
      this.#views.toast.show('That board link couldn\'t be read, so here is a fresh board.', { tone: 'warn' });
      this.#board.generate();
      return true;
    }
    this.#settings.restore(shared.settings);
    const hidden = shared.settings.hideNumbers ? this.#stillHidden(shared.board, { entry, saved }) : [];
    this.#board.load({ board: shared.board, seed: shared.seed, hidden });
    if (announce) this.#views.toast.show('Loaded the shared board.');
    return true;
  }

  #stillHidden(board, { entry, saved }) {
    if (entry) return hiddenOn(board, entry.hidden);
    const last = saved?.settings?.hideNumbers && saved.board ? Board.fromJSON(saved.board) : null;
    if (last && encodeBoard(last) === encodeBoard(board)) return hiddenOn(board, saved.hidden);
    return board.tokenIndices();
  }

  #loadSaved(saved) {
    const board = saved?.board ? Board.fromJSON(saved.board) : null;
    if (!board || board.specId !== this.#store.getState().settings.specId) return false;
    const seed = typeof saved.seed === 'string' ? saved.seed : null;
    this.#board.load({ board, seed, hidden: hiddenOn(board, saved.hidden) });
    return true;
  }

  #analysisFor(board) {
    if (!board) return null;
    if (!this.#analyses.has(board)) this.#analyses.set(board, analyzeBoard(board));
    return this.#analyses.get(board);
  }

  #hiddenSet(hidden) {
    if (this.#hiddenCache.source !== hidden) this.#hiddenCache = { source: hidden, set: new Set(hidden) };
    return this.#hiddenCache.set;
  }

  #render(state) {
    const { board, settings, hidden, seed, relaxed } = state;
    if (!board) return;
    const analysis = this.#analysisFor(board);
    const fixedLayout = isFixedLayout(settings);
    const { views } = this;
    this.#doc.documentElement.classList.toggle('no-motion', !settings.animations);
    views.board.render({
      board, hidden: this.#hiddenSet(hidden), hideMode: settings.hideNumbers, showPips: settings.showPips,
      animate: settings.animations,
    });
    views.actions.render({ fixedLayout, hideNumbers: settings.hideNumbers });
    views.tools.render({ seed });
    views.controls.render({ settings, seed, hiddenCount: hidden.length, tokenCount: board.tokenIndices().length });
    views.stats.render({ analysis, numbersHidden: hidden.length > 0, relaxed, settings, fixedLayout });
    views.print.render({ settings, seed, analysis });
  }

  get views() {
    return this.#views;
  }

  /** Current app state, read-only; handy for checks and debugging. */
  get state() {
    return this.#store.getState();
  }
}
