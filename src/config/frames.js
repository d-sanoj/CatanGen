/**
 * Painted board frames. Measured from the source art, in its own pixels:
 * the island hole's centre and the hex radius that reaches the middle of its coastline.
 * Boards without a frame keep the drawn sea ring.
 */
export const BOARD_FRAMES = Object.freeze({
  standard: Object.freeze({
    src: 'assets/frame/frame-standard', // .webp, with .png as the fallback
    width: 2035,
    height: 1764,
    centerX: 1016.82,
    centerY: 881.33,
    hexRadius: 181.5,
  }),
});

/** Terrain art, cut as pointy-top hexes. */
export const tileArtSrc = (terrain) => `assets/tiles/${terrain}`;

/** Outline colour of each tile's painted rim, picked from the art. */
export const TILE_RIM = Object.freeze({
  forest: '#5f6337',
  hills: '#9d472f',
  pasture: '#7b823c',
  fields: '#ac7736',
  mountains: '#535151',
  desert: '#ad7237',
});
