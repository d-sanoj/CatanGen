/**
 * Shared SVG <defs> for the board: sea waves, resource icons, token faces and the robber.
 * The terrain tiles themselves are painted images (assets/tiles).
 * Every id is prefixed "cg-" so it can't clash with the page.
 */
import { RESOURCE_ICON_PATHS } from './resourceIcons.js?v=202612142040';

const icons = Object.entries(RESOURCE_ICON_PATHS)
  .map(([terrain, paths]) => `<g id="cg-icon-${terrain}">${paths}</g>`)
  .join('');

const patterns = `
  <pattern id="cg-waves" width="64" height="36" patternUnits="userSpaceOnUse">
    <rect width="64" height="36" fill="#2b76ab"/>
    <path d="M4 12q7-6 14 0t14 0M36 30q7-6 14 0t14 0" fill="none" stroke="#7ab8e0"
      stroke-width="2.6" stroke-linecap="round" opacity=".55"/>
  </pattern>
  <radialGradient id="cg-token-face" cx="40%" cy="35%" r="75%">
    <stop offset="0" stop-color="#fff6de"/><stop offset="1" stop-color="#ecd7a6"/>
  </radialGradient>
  <radialGradient id="cg-token-back" cx="40%" cy="35%" r="75%">
    <stop offset="0" stop-color="#a7713b"/><stop offset="1" stop-color="#6b401d"/>
  </radialGradient>
  <g id="cg-robber">
    <ellipse cx="0" cy="30" rx="22" ry="6" fill="#000" opacity=".25"/>
    <path d="M-17 30C-17 10-9 4-7-3A13 13 0 1 1 7-3C9 4 17 10 17 30z" fill="#45413d"/>
    <path d="M-12 26C-11 12-5 6-3 0" stroke="#6d6863" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-4" cy="-18" r="3.5" fill="#77706a"/>
  </g>`;

/** Markup for the board's <defs>. */
export function tileDefsMarkup() {
  return `${patterns}${icons}`;
}
