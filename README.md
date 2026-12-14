# CatanGen

A fan-made board generator for Catan. It builds fair, random boards for
3–4 and 5–6 players, lets you hide the numbers and flip them one by one,
and scores how balanced each board is. It is a plain static site: no build
step, no server, no tracking.

## Features

- **Modes:** Random, Fair, Tournament and Beginner (the fixed starter board).
  Changing any rule switches to Custom.
- **Fair-play rules, each one a separate switch:**
  - no 6 next to 8
  - no 2 next to 12
  - no matching numbers side by side
  - no corner worth more than 12 pips
  - balanced resources (each resource gets a fair share of the dice)
  - no same resource side by side
  - harbor balance (a 2:1 harbor never sits on its own resource)
  - desert in the center
- **Two sizes:** 19 hexes for 3–4 players and 30 hexes for 5–6 players.
- **Painted frame:** the 3–4 player board sits in a hand-painted sea frame
  with its nine harbors painted on, so harbors never move. Fair harbors then
  keeps each 2:1 harbor's own resource off its two tiles. The 5–6 player board
  keeps a drawn sea and places its own harbors.
- **Reshuffle one part:** numbers only or resources only.
- **Hidden numbers:** tokens lie face down. Tap one to flip it with a
  coin-flip animation, flip the next one, or reveal them all. The fair-play
  rules still apply to hidden boards.
- **Board stats:** a balance score from 0 to 100, dice share per resource,
  the strongest settlement spots and a check of every rule.
- **Seeds and sharing:** every board has a seed like `windy-harbor-27`.
  The same seed and settings always give the same board. Copy link shares
  the exact board, settings included.
- **Export:** save the board as a PNG or print it with a summary.
- Probability dots, red 6 and 8, and an **Animations** switch for instant changes.
- Painted tile art for all six tiles (five resources and the desert). Works on phones, with the
  keyboard and with screen readers.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| G | New board |
| N | Shuffle numbers |
| T | Shuffle resources |
| F | Flip the next hidden number |
| R | Reveal all numbers |

## How the generator works

Boards are built by a small constraint solver
(`src/services/solver.service.js`). It places resources first, then number
tokens (highest-probability numbers first), then harbors (skipped when the
frame has them painted on), backtracking when
a rule breaks. Each phase has a work budget and the whole search restarts
up to 30 times. If a combination of rules can't be met in time, the
generator relaxes the least important rule, tells you which one, and still
gives you a board.

Over 150 seeds per mode, every board met every active rule. Typical times
in Node: under 1 ms for a 19-hex board and under 10 ms for a 30-hex
tournament board.

## Project structure

```
index.html              page shell
_headers                Cloudflare Pages security and cache headers
manifest.webmanifest
favicon.ico             browser tab icon (16, 32 and 48 px)
assets/                 logo (the sheep in a hex), icons/ (tab, home-screen and
                        app icons), frame/ (painted sea frame) and tiles/
                        (resource tile art), each as WebP with a PNG fallback;
                        art/ holds the sheep mascots, badges and icons (WebP)
src/
  main.js               entry point
  config/               board specs, rules, modes, starter layouts, frames
  model/                HexGrid, Board, Settings, Store, app state and reducer
  view/                 views (board SVG, controls, stats, toasts, print)
    components/         shared SVG defs, tokens, harbors, icons, geometry
  controller/           App, Board, Settings and Share controllers
  services/             generator, solver, rules, fairness, share, storage,
                        export, random numbers, starter layouts
  middleware/           store middleware: validate settings, save state,
                        keep the URL in sync
  utils/                DOM helpers, event emitter, formatting
  styles/               CSS split by concern
tests/                  node:test suites; support/ boots the real page in jsdom
design/                 source art and the scripts that cut it out (not used by the site)
```

The app follows MVC. Views only draw and emit what the user asked for.
Controllers turn those intents into store actions. The store runs every
action through middleware and the reducer, and views re-render from the new
state. Services hold the game logic and have no DOM code, so they can be
tested in Node.

## Run it locally

ES modules need a web server, so opening `index.html` from disk won't work.

```bash
npm start            # small Node server on port 5173
```

Then open http://localhost:5173. This server tells the browser never to keep
old copies, so after a `git pull` a plain reload shows the new code. Other
static servers (such as `python3 -m http.server`) let the browser reuse old
scripts for a while; if you use one, reload with Ctrl+Shift+R (Cmd+Shift+R on
a Mac) after pulling.

## Tests

```bash
npm test
```

Needs Node 20 or newer. The tests check the hex grid, run the generator
over many seeds in every mode and size, check share links and scoring.

The page tests load the real `index.html` and click through it in jsdom:
every mode and rule switch, both board sizes, both reshuffles, hidden
numbers, the balance panel, seeds and share links, PNG export, print, the
About pop-up, animations switch, saved settings, shortcuts, number tokens, and that nothing loads
from outside the site. They need jsdom, which lives in `tests/package.json`
so the site itself has no dependencies:

```bash
npm run test:setup   # once
npm test
```

Without it, the page tests are skipped and the rest still run. jsdom has no
layout engine, so how the page looks and the flip animation still need a
look in a real browser.

## Look and feel

The site is sheep themed: honey, cream wool and a brown outline, taken from
the logo. The colours, rounded font stack and shapes are design tokens in
`src/styles/tokens.css`. A panel heading can show its own small picture by
setting `--panel-icon`, and buttons take an optional `.btn__icon`.

The sheep art lives in `assets/art` as small WebP files, made from the
ElevenLabs pictures in the project's CatanGen-assets folder. `src/config/art.js`
says which picture goes with each button, mode, resource, building and score,
and `src/styles/art.css` places the rest: the mascots, clouds, meadow, panel
heading pictures and the tiled sheep background. A test checks that every
picture the code asks for is there and that no unused file is left behind.
The share preview image is `assets/art/social-share.jpg`.

## Deploy to Cloudflare Pages

1. Push this folder to a GitHub repository.
2. In the Cloudflare dashboard, open **Workers & Pages**, choose
   **Create**, then **Pages**, then **Connect to Git**, and pick the
   repository.
3. Use these build settings:
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `/`
4. Save and deploy. Every push to the main branch deploys again.

Or deploy from your computer with Wrangler:

```bash
npx wrangler pages deploy . --project-name catangen
```

The `_headers` file sets a strict content security policy and caching
rules. Pages picks it up by itself.

Every script and style address carries a version (`?v=…`), so a browser that
still holds older files never mixes them with new ones. Before you deploy a
change, stamp a new version and commit the files it touches:

```bash
node scripts/version.mjs           # new version on every address
node scripts/version.mjs --check   # confirm nothing was missed
```

The same script lists every module in `index.html` as a `modulepreload`, so
the browser fetches all the code at once and the first board draws straight
away. `npm test` fails if an address lacks the version or a module is missing
from that list.

## Disclaimer

CatanGen is a free, fan-made tool. It is not affiliated with, endorsed by or
sponsored by Catan GmbH or CATAN Studio. CATAN is a trademark of Catan GmbH.
All artwork here is original.
