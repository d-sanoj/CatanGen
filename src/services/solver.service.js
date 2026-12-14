/**
 * Depth-first backtracking search with a node budget.
 * Each generator phase describes its problem as callbacks; this file knows nothing about boards.
 *
 * problem = {
 *   size,                     number of decisions
 *   candidates(depth) -> [],  values to try at this depth, in order
 *   accept(depth, value),     constraint check before applying
 *   apply(depth, value), undo(depth, value),
 *   complete() -> boolean     optional final check once every decision is made
 * }
 */
const OUT_OF_BUDGET = Symbol('out-of-budget');

export function search(problem, maxNodes) {
  let nodes = 0;
  const step = (depth) => {
    if (depth === problem.size) return problem.complete ? problem.complete() : true;
    for (const value of problem.candidates(depth)) {
      nodes += 1;
      if (nodes > maxNodes) throw OUT_OF_BUDGET;
      if (!problem.accept(depth, value)) continue;
      problem.apply(depth, value);
      if (step(depth + 1)) return true;
      problem.undo(depth, value);
    }
    return false;
  };
  try {
    return { solved: step(0), nodes };
  } catch (error) {
    if (error === OUT_OF_BUDGET) return { solved: false, nodes, exhausted: true };
    throw error;
  }
}
