/**
 * Flat resource icons on a 24×24 grid, used in the panels and on 2:1 harbors.
 * All artwork is original to CatanGen.
 */
export const RESOURCE_ICON_PATHS = Object.freeze({
  forest: `
    <rect x="2.5" y="8" width="15" height="9" rx="3" fill="#8a5a2b"/>
    <path d="M5.5 11h8M5.5 14h6" stroke="#5e3a18" stroke-width="1.2" stroke-linecap="round"/>
    <ellipse cx="18" cy="12.5" rx="3.4" ry="4.5" fill="#e2b77c" stroke="#6b4220" stroke-width="1.2"/>
    <ellipse cx="18" cy="12.5" rx="1.4" ry="2" fill="none" stroke="#b07d42" stroke-width=".9"/>
    <path d="M9 8c0-3 2.5-4.5 5-4.5-.5 2.5-2 4-5 4.5z" fill="#4f9a3f"/>`,
  hills: `
    <rect x="1.5" y="13" width="10" height="6.5" rx="1.2" fill="#b4522a" stroke="#7a3214" stroke-width="1"/>
    <rect x="12.5" y="13" width="10" height="6.5" rx="1.2" fill="#c8673a" stroke="#7a3214" stroke-width="1"/>
    <rect x="7" y="5.5" width="10" height="6.5" rx="1.2" fill="#d27a48" stroke="#7a3214" stroke-width="1"/>`,
  pasture: `
    <circle cx="7" cy="12" r="4" fill="#fbf8ee"/><circle cx="11" cy="9.5" r="4.2" fill="#fbf8ee"/>
    <circle cx="14.5" cy="12.5" r="4" fill="#fbf8ee"/><circle cx="10.5" cy="14" r="4" fill="#fbf8ee"/>
    <path d="M4 12a4 4 0 0 1 7-4.5 4 4 0 0 1 7 4.6 4 4 0 0 1-7.5 5.4A4 4 0 0 1 4 12z"
      fill="none" stroke="#9c9478" stroke-width="1"/>
    <ellipse cx="19" cy="10.5" rx="3" ry="3.6" fill="#3b3532"/>
    <path d="M8 17.5v3M13 17.5v3" stroke="#3b3532" stroke-width="1.6" stroke-linecap="round"/>`,
  fields: `
    <path d="M12 22V5" stroke="#a87c1a" stroke-width="1.5" stroke-linecap="round"/>
    <g fill="#f3cf55" stroke="#b5861d" stroke-width=".8">
      <ellipse cx="9.6" cy="8" rx="1.9" ry="3.2" transform="rotate(-28 9.6 8)"/>
      <ellipse cx="14.4" cy="8" rx="1.9" ry="3.2" transform="rotate(28 14.4 8)"/>
      <ellipse cx="9.6" cy="12.5" rx="1.9" ry="3.2" transform="rotate(-28 9.6 12.5)"/>
      <ellipse cx="14.4" cy="12.5" rx="1.9" ry="3.2" transform="rotate(28 14.4 12.5)"/>
      <ellipse cx="9.8" cy="17" rx="1.9" ry="3.2" transform="rotate(-28 9.8 17)"/>
      <ellipse cx="14.2" cy="17" rx="1.9" ry="3.2" transform="rotate(28 14.2 17)"/>
      <ellipse cx="12" cy="3.8" rx="1.8" ry="3"/>
    </g>`,
  mountains: `
    <path d="M2.5 19.5 7 9l4 4 3.5-7 7 13.5z" fill="#7c828b" stroke="#4d525a" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M14.5 6 12 11l2 1.2 1.5-1.5 1.6 1.3z" fill="#f4f6f8"/>
    <path d="M7 9 5.5 12.5l1.8.6 1.4-1.6z" fill="#e8ebee"/>`,
});

/** Inline SVG markup for HTML use. */
export const resourceIconMarkup = (terrain, label = '') =>
  `<svg class="icon icon--${terrain}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${RESOURCE_ICON_PATHS[terrain] ?? ''}</svg>`;
