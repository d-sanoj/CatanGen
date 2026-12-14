# Design work

- `tiles/`: the six resource tiles, cut out as regular flat-top hexes. `tiles/web/` has WebP and PNG copies at 256 and 512 px.
- `frame/`: the final painted sea frame at full size (`frame-standard-full.png`) and the scripts that cut it out, measured its island hole, found the painted harbors, made the web copies and rendered the preview. The site uses the copies in `assets/frame` and `assets/tiles`.
- `previews/`: board and border mockups made while choosing the look. `final-frame-board-3-4-players.png` is the finished board. The latest are `border-only-reference-hex-line-piers-3-4-players.png` (border only, for restyling) and `your-tiles-canvas-layout-3-4-players.png` (full board).
- `mockup-source/`: the Node scripts that drew the previews. They are not part of the site.

## Logo

`logo/logo-cutout-full.png` is the sheep-in-a-hex logo from the Gemini image,
cut out of its white background with `logo/cutout.py`:
`python3 logo/cutout.py <source.jpg> <out.png>`. It flood-fills the white from
the edges, un-blends the soft edge against white, and squares the crop. The
site's logo, tab icons and app icons are resized copies of it.
