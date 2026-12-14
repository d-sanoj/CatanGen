# Design work

- `tiles/`: the six resource tiles, cut out as regular flat-top hexes. `tiles/web/` has WebP and PNG copies at 256 and 512 px.
- `frame/`: the final painted sea frame at full size (`frame-standard-full.png`) and the scripts that cut it out, measured its island hole, found the painted harbors, made the web copies and rendered the preview. The site uses the copies in `assets/frame` and `assets/tiles`.
- `previews/`: board and border mockups made while choosing the look. `final-frame-board-3-4-players.png` is the finished board. The latest are `border-only-reference-hex-line-piers-3-4-players.png` (border only, for restyling) and `your-tiles-canvas-layout-3-4-players.png` (full board).
- `mockup-source/`: the Node scripts that drew the previews. They are not part of the site.
