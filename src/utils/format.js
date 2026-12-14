/** Small formatting helpers shared by views. */
export const percent = (value, digits = 0) => `${(value * 100).toFixed(digits)}%`;
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const listJoin = (items) => {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
};
