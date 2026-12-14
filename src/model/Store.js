/**
 * A small observable state container with Redux-style middleware:
 * middleware = (store) => (next) => (action) => result.
 */
export function createStore(reducer, initialState, middleware = []) {
  let state = initialState;
  const listeners = new Set();

  const baseDispatch = (action) => {
    const previous = state;
    state = reducer(state, action);
    if (state !== previous) listeners.forEach((listener) => listener(state, previous, action));
    return action;
  };

  let dispatch = () => {
    throw new Error('Cannot dispatch while middleware is being set up');
  };
  const api = { getState: () => state, dispatch: (action) => dispatch(action) };
  dispatch = middleware.map((mw) => mw(api)).reduceRight((next, mw) => mw(next), baseDispatch);

  return {
    getState: api.getState,
    dispatch: api.dispatch,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
