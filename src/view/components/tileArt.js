/**
 * Original flat artwork for each terrain, as SVG <defs>.
 * Coordinates are centred on the hex with a radius of 100 units (pointy-top).
 * Every id is prefixed "cg-" so it can't clash with the page.
 */
import { hexPoints } from './geometry.js';
import { RESOURCE_ICON_PATHS } from './resourceIcons.js';

const HEX = hexPoints(100);

const use = (id, x, y, scale = 1, flip = false) =>
  `<use href="#cg-${id}" transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})"/>`;

const tree = `
  <g id="cg-tree">
    <ellipse cx="0" cy="6" rx="16" ry="4" fill="#1d4a22" opacity=".35"/>
    <rect x="-3.5" y="-4" width="7" height="10" rx="1.5" fill="#6b4421"/>
    <path d="M0-48-14-27h28zM0-38-18-13h36zM0-26-21-2h42z" fill="#1f5a2a"/>
    <path d="M0-48-14-27H0zM0-38-18-13H0zM0-26-21-2H0z" fill="#2f7a37"/>
  </g>`;

const sheep = `
  <g id="cg-sheep">
    <ellipse cx="0" cy="13" rx="17" ry="3.5" fill="#3f6a22" opacity=".3"/>
    <path d="M-8 6v7M6 6v7" stroke="#38322f" stroke-width="3" stroke-linecap="round"/>
    <g fill="#fbf8ee" stroke="#d4ccb2" stroke-width="1.2">
      <circle cx="-9" cy="-1" r="7"/><circle cx="-2" cy="-6" r="7.5"/><circle cx="6" cy="-2" r="7"/>
      <circle cx="0" cy="3" r="7.5"/><circle cx="-7" cy="4" r="6"/>
    </g>
    <ellipse cx="15" cy="-3" rx="5.5" ry="6.5" fill="#38322f"/>
    <circle cx="17" cy="-5" r="1.2" fill="#fbf8ee"/>
  </g>`;

const stalk = `
  <g id="cg-stalk">
    <path d="M0 0V-38" stroke="#a87c1a" stroke-width="2.2" stroke-linecap="round"/>
    <g fill="#f6da74" stroke="#b5861d" stroke-width="1">
      <ellipse cx="-4" cy="-30" rx="3" ry="5.5" transform="rotate(-28 -4 -30)"/>
      <ellipse cx="4" cy="-30" rx="3" ry="5.5" transform="rotate(28 4 -30)"/>
      <ellipse cx="-4" cy="-21" rx="3" ry="5.5" transform="rotate(-28 -4 -21)"/>
      <ellipse cx="4" cy="-21" rx="3" ry="5.5" transform="rotate(28 4 -21)"/>
      <ellipse cx="-4" cy="-12" rx="3" ry="5.5" transform="rotate(-28 -4 -12)"/>
      <ellipse cx="4" cy="-12" rx="3" ry="5.5" transform="rotate(28 4 -12)"/>
      <ellipse cx="0" cy="-40" rx="2.8" ry="5"/>
    </g>
  </g>
  <g id="cg-sheaf">
    <use href="#cg-stalk" transform="rotate(-16)"/>
    <use href="#cg-stalk" transform="rotate(16)"/>
    <use href="#cg-stalk"/>
    <path d="M-6-8h12" stroke="#8a6414" stroke-width="3" stroke-linecap="round"/>
  </g>`;

const brickStack = `
  <g id="cg-bricks-stack">
    <ellipse cx="0" cy="9" rx="24" ry="4" fill="#6e2c12" opacity=".3"/>
    <g stroke="#7a3214" stroke-width="1.5">
      <rect x="-22" y="-3" width="21" height="10" rx="1.5" fill="#a8461f"/>
      <rect x="1" y="-3" width="21" height="10" rx="1.5" fill="#b9532a"/>
      <rect x="-10.5" y="-14" width="21" height="10" rx="1.5" fill="#cf7040"/>
    </g>
  </g>`;

const cactus = `
  <g id="cg-cactus">
    <ellipse cx="0" cy="2" rx="14" ry="3.5" fill="#a98a4a" opacity=".4"/>
    <g fill="#5c9a47" stroke="#3f7a32" stroke-width="1.5">
      <rect x="-5.5" y="-36" width="11" height="38" rx="5.5"/>
      <path d="M-5.5-14h-6a4 4 0 0 1-4-4v-10a3 3 0 0 1 6 0v8h4"/>
      <path d="M5.5-20h5a4 4 0 0 0 4-4v-9a3 3 0 0 0-6 0v7h-3"/>
    </g>
  </g>`;

const peak = `
  <g id="cg-peak">
    <path d="M-55 30-8-58 40 30z" fill="#6c727b"/>
    <path d="M-8-58 40 30H8z" fill="#5a5f67"/>
    <path d="M-8-58-22-32l7-3 7 6 6-6 7 2z" fill="#f4f6f8"/>
  </g>`;

const grassTuft = `<g id="cg-tuft"><path d="M-5 0-7-7M0 0V-9M5 0 7-7" stroke="#6b9d3a" stroke-width="2" stroke-linecap="round"/></g>`;

const icons = Object.entries(RESOURCE_ICON_PATHS)
  .map(([terrain, paths]) => `<g id="cg-icon-${terrain}">${paths}</g>`)
  .join('');

const art = {
  forest: `
    <polygon points="${HEX}" fill="#3d7a37"/>
    <polygon points="${HEX}" fill="url(#cg-speckle)" opacity=".5"/>
    ${use('tree', 0, -50, 1.05)}${use('tree', -46, -26)}${use('tree', 46, -26)}
    ${use('tree', -62, 44, .9)}${use('tree', 62, 44, .9)}
    ${use('tree', -30, 86, .8)}${use('tree', 30, 86, .8)}`,
  hills: `
    <polygon points="${HEX}" fill="url(#cg-brick-wall)"/>
    <path d="M-100-20C-70-60-42-62-18-34-30-30-60-24-100-6z" fill="#b4542b" opacity=".75"/>
    <path d="M100-26C72-64 40-64 18-38 34-32 64-26 100-8z" fill="#a9491f" opacity=".75"/>
    ${use('bricks-stack', -48, -40, .95)}${use('bricks-stack', 48, -44, .95)}
    ${use('bricks-stack', -50, 56, .85)}${use('bricks-stack', 50, 56, .85)}`,
  pasture: `
    <polygon points="${HEX}" fill="#9cc65b"/>
    <polygon points="${HEX}" fill="url(#cg-meadow)"/>
    ${use('sheep', -44, -40, .95)}${use('sheep', 40, -48, .85, true)}
    ${use('sheep', 58, 36, .9)}${use('sheep', -50, 52, .8, true)}
    ${use('tuft', 0, -68)}${use('tuft', 8, 74)}${use('tuft', -70, 4)}`,
  fields: `
    <polygon points="${HEX}" fill="url(#cg-furrows)"/>
    ${use('sheaf', -44, -28, .95)}${use('sheaf', 44, -28, .95)}${use('sheaf', 0, -50, 1)}
    ${use('sheaf', -58, 74, .8)}${use('sheaf', 58, 74, .8)}`,
  mountains: `
    <polygon points="${HEX}" fill="#8e949c"/>
    <polygon points="${HEX}" fill="url(#cg-speckle)" opacity=".35"/>
    ${use('peak', -38, -8, .95)}${use('peak', 42, -14, 1.05)}
    <ellipse cx="-44" cy="62" rx="16" ry="9" fill="#6c727b"/><ellipse cx="-30" cy="70" rx="10" ry="6" fill="#5a5f67"/>
    <ellipse cx="46" cy="64" rx="14" ry="8" fill="#6c727b"/>`,
  desert: `
    <polygon points="${HEX}" fill="#e7d29b"/>
    <path d="M-100 34Q-50 6 0 34T100 30V100H-100z" fill="#d7bc7c" opacity=".55"/>
    <path d="M-96-28Q-46-52 4-30T96-36" fill="none" stroke="#f4e6bd" stroke-width="7" stroke-linecap="round"/>
    <path d="M-70 64Q-30 48 10 66" fill="none" stroke="#f4e6bd" stroke-width="5" stroke-linecap="round"/>
    ${use('cactus', -46, -20, 1)}${use('cactus', 56, 62, .8)}`,
};

const patterns = `
  <clipPath id="cg-hex-clip"><polygon points="${HEX}"/></clipPath>
  <pattern id="cg-brick-wall" width="28" height="16" patternUnits="userSpaceOnUse">
    <rect width="28" height="16" fill="#c8673a"/>
    <path d="M0 .75H28M0 8.75H28M7 .75V8.75M21 8.75V16" stroke="#e7a073" stroke-width="1.5" opacity=".55"/>
  </pattern>
  <pattern id="cg-furrows" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
    <rect width="18" height="18" fill="#e8c34a"/><rect width="6" height="18" fill="#d8aa30" opacity=".6"/>
  </pattern>
  <pattern id="cg-meadow" width="34" height="30" patternUnits="userSpaceOnUse">
    <circle cx="6" cy="8" r="2" fill="#86b449"/><circle cx="24" cy="22" r="2.4" fill="#b1d57a"/>
    <circle cx="28" cy="5" r="1.6" fill="#86b449"/>
  </pattern>
  <pattern id="cg-speckle" width="26" height="26" patternUnits="userSpaceOnUse">
    <circle cx="5" cy="6" r="2" fill="#000" opacity=".18"/><circle cx="19" cy="17" r="2.6" fill="#fff" opacity=".12"/>
  </pattern>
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
  const terrainArt = Object.entries(art)
    .map(([terrain, body]) => `<g id="cg-art-${terrain}" clip-path="url(#cg-hex-clip)">${body}</g>`)
    .join('');
  return `${patterns}${tree}${sheep}${stalk}${brickStack}${cactus}${peak}${grassTuft}${icons}${terrainArt}`;
}
