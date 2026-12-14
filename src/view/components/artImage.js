/**
 * A small picture from the sheep art set. Decorative unless given alt text.
 */
import { artSrc } from '../../config/art.js?v=202612142200';
import { h } from '../../utils/dom.js?v=202612142200';

export function artImage(name, { alt = '', className = 'art', size = 24, lazy = false } = {}) {
  return h('img', {
    class: className,
    src: artSrc(name),
    alt,
    width: size,
    height: size,
    loading: lazy ? 'lazy' : null,
    decoding: 'async',
    draggable: 'false',
  });
}
