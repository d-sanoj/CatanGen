<p align="center">
  <img src="assets/logo.png" alt="CatanGen logo: a sheep's face inside a honey-coloured hex" width="120">
</p>

<h1 align="center">CatanGen</h1>

<p align="center">
  <b>A sheep-themed board generator for Catan.</b><br>
  Build fair or random boards for 3–4 and 5–6 players, hide the numbers and flip them at the table, and see how balanced each board really is.
</p>

<p align="center">
  <a href="https://catan.sanoj.dev"><img alt="Live site: catan.sanoj.dev" src="https://img.shields.io/badge/live-catan.sanoj.dev-f0a94e?style=flat-square"></a>
  <img alt="Node 20 or newer for the tests" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square&logo=node.js&logoColor=white">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/d-sanoj/CatanGen?style=flat-square"></a>
  <a href="https://github.com/d-sanoj/CatanGen/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/d-sanoj/CatanGen?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://catan.sanoj.dev"><b>Play with it live</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#fair-play-number-hide">Number hide</a> ·
  <a href="#run-it-locally">Run locally</a> ·
  <a href="#tests">Tests</a>
</p>

<p align="center">
  <a href="https://catan.sanoj.dev"><img src="assets/art/social-share.jpg" alt="CatanGen: a cute sheep waving beside a small Catan board in a meadow" width="900"></a>
</p>

CatanGen is a free, fan-made tool that lays out the island for you. Pick a mode, press **New board**, and a little sheep dealer clears the old board, shuffles the tiles and deals the new ones out one by one. It runs entirely in your browser as a plain static site: no build step, no server, no tracking.

## Features

- **Four modes, each with its own sheep badge:**
  - **Random**: a pure shuffle. Anything can happen, just like tipping out the box.
  - **Fair**: the classic fair-play rules: no 6 by 8, no 2 by 12, no matching numbers side by side, balanced odds.
  - **Tournament**: every balance rule on, for the most even board you can get.
  - **Beginner**: a fixed, well-balanced starter board that is easy to learn on.
  - Change any rule and the mode switches to **Custom**.
- **Eight fair-play rules, each its own switch:**

  | Rule | What it does |
  | --- | --- |
  | No 6 next to 8 | The red numbers never touch, so no spot gets two of them. |
  | No 2 next to 12 | The rarest rolls never touch, so no spot is nearly dead. |
  | No matching numbers touching | Two tiles with the same number never share an edge. |
  | No hot spots | No crossroads collects more than 12 dots of production. |
  | Balanced resource odds | Every resource gets a fair share of the dice, within 20% of its tile share. |
  | No same resource touching | Two tiles of the same resource never share an edge. |
  | Fair harbors | A 2:1 harbor never sits next to the resource it trades. |
  | Desert in the center | The desert goes in the middle (both deserts for 5–6 players). |

- **Two board sizes:** 19 hexes for 3–4 players and 30 hexes for 5–6 players.
- **Painted sea frame:** the 3–4 player board sits in a hand-painted sea frame with its nine harbors painted on, so the harbors never move. The 5–6 player board draws its own sea and places its own harbors.
- **Shuffle one part:** keep the board and reshuffle only the numbers, or only the resources.
- **Hidden numbers:** press **Hide numbers** beside **New board** and tokens start face down, to be flipped at the table. See [Fair-play number hide](#fair-play-number-hide).
- **Balance panel:** a score from 0 to 100 with a grade (Excellent, Balanced, Uneven or Wild), the dice share of each resource, the strongest starting spots and a check of every rule. A sheep reacts to the result: it sleeps while numbers are hidden, celebrates a good board and thinks hard about a weak one.
- **Seeds and sharing:** every board has a friendly seed like `windy-harbor-27`. The same seed and settings always give the same board, and you can type any word as a seed. Shuffling one part adds to the seed (`windy-harbor-27-n1` is its first numbers shuffle, `-t1` its first resources shuffle), so the seed always builds the board you see. **Share → Copy link** gives a link that opens the exact board, settings included.
- **Back to an earlier board:** every new board gets its own step in the browser's history, so Back and Forward move between boards, settings and flipped numbers included.
- **Save and print:** download the board as a PNG, or print it with a one-line summary (size, mode, seed and balance score).
- **Animations switch:** turn it off for instant changes. With reduced motion on, the board simply fades in.
- **Everywhere:** painted tile art for every resource, probability dots, red 6s and 8s, and support for phones, the keyboard and screen readers. Your settings are remembered for next time.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| <kbd>G</kbd> | New board |
| <kbd>N</kbd> | Shuffle numbers |
| <kbd>T</kbd> | Shuffle resources |
| <kbd>F</kbd> | Flip a hidden number |
| <kbd>R</kbd> | Reveal all numbers |

## Fair-play number hide

Press **Hide numbers** beside **New board** (or use the switch under *Number tokens*), and every number token starts face down.

- **Tap anywhere on a hex** to flip its token with a coin-flip, or use **Flip one**, **Flip all** and **Hide all**. Flipping them all by accident can be undone for a few seconds.
- **The game survives a reload:** the numbers you have flipped stay flipped if the page reloads, for example after a phone locks.
- **The sheep dealer helps:** its hoof taps a hidden token to flip it, and revealing them all is one sweep that flips them in a wave.
- **No peeking from the stats:** while any token is face down, the balance panel keeps the resource odds and the strongest spots covered, and the score sheep takes a nap.
- **The deal gives nothing away:** when the sheep deals a hidden board, the numbers it moves around all lie face down, so nobody can follow where a number ends up.
- **The fair-play rules still apply** to hidden boards, so the board underneath is just as balanced.
- **Saved PNGs keep hidden tokens face down**, and share links remember that the numbers were hidden, so a shared board opens face down for anyone you send it to.

## How the generator works

Boards are built by a small constraint solver (`src/services/solver.service.js`). It places resources first, then number tokens (highest-probability numbers first), then harbors (skipped when the frame has them painted on), and backtracks when a rule breaks. Each phase has a work budget, and the whole search restarts up to 30 times. If a combination of rules can't be met in time, the generator relaxes the least important rule, tells you which one, and still gives you a board.

Over 150 seeds per mode, every board met every active rule. Typical times in Node: under 1 ms for a 19-hex board and under 10 ms for a 30-hex tournament board.

The balance score mixes five measures: resource odds (35), hot spots (25), number clustering (20), resource clumps (12) and harbors (8). See `src/services/fairness.service.js`.

## Look and feel

The whole site is sheep themed: honey, cream wool and a brown outline, taken from the sheep-in-a-hex logo. Sheep mascots peek over the board, nap or cheer beside the balance score, and graze in the meadow along the bottom. Each button, mode and resource has its own small sheep-style picture.

The sheep art lives in `assets/art` as small WebP files, and `src/config/art.js` says which picture goes with what. The colours, font stack and shapes are design tokens in `src/styles/tokens.css`.

## Run it locally

ES modules need a web server, so opening `index.html` from disk won't work.

```bash
npm start            # small Node server on port 5173
```

Then open http://localhost:5173. This server tells the browser never to keep old copies, so after a `git pull` a plain reload shows the new code. Other static servers (such as `python3 -m http.server`) let the browser reuse old scripts for a while; if you use one, reload with Ctrl+Shift+R (Cmd+Shift+R on a Mac) after pulling.

## Tests

```bash
npm test
```

Needs Node 20 or newer. The tests check the hex grid, run the generator over many seeds in every mode and size, and check share links and scoring.

The page tests load the real `index.html` and click through it in jsdom: every mode and rule switch, both board sizes, both reshuffles, hidden numbers, the balance panel, seeds and share links, PNG export, print, the About pop-up, the animations switch, saved settings, shortcuts and number tokens, and that nothing loads from outside the site. They need jsdom, which lives in `tests/package.json` so the site itself has no dependencies:

```bash
npm run test:setup   # once
npm test
```

Without it, the page tests are skipped and the rest still run. jsdom has no layout engine, so how the page looks and the deal animation still need a look in a real browser.

## Project structure

```text
index.html              page shell
_headers                Cloudflare Pages security and cache headers
manifest.webmanifest
favicon.ico             browser tab icon (16, 32 and 48 px)
assets/                 logo (the sheep in a hex), icons/ (tab, home-screen and app icons),
                        frame/ (painted sea frame), tiles/ (resource tile art) and
                        art/ (sheep mascots, badges, icons and the share image)
src/
  main.js               entry point
  config/               board specs, rules, modes, starter layouts, frames, art
  model/                HexGrid, Board, Settings, Store, app state and reducer
  view/                 views (board SVG, controls, stats, pop-ups, toasts, print)
    components/         shared SVG defs, tokens, harbors, icons, geometry, sheep dealer
  controller/           App, Board, Settings and Share controllers
  services/             generator, solver, rules, fairness, share, storage,
                        export, random numbers, starter layouts
  middleware/           store middleware: validate settings, save state,
                        keep the URL in sync
  utils/                DOM helpers, event emitter, formatting
  styles/               CSS split by concern
scripts/                local server and the asset version stamp
tests/                  node:test suites; support/ boots the real page in jsdom
```

The app follows MVC. Views only draw and emit what the user asked for. Controllers turn those intents into store actions. The store runs every action through middleware and the reducer, and views re-render from the new state. Services hold the game logic and have no DOM code, so they can be tested in Node.

## Deploy to Cloudflare Pages

The live site at [catan.sanoj.dev](https://catan.sanoj.dev) is served by Cloudflare.

1. Push this folder to a GitHub repository.
2. In the Cloudflare dashboard, open **Workers & Pages**, choose **Create**, then **Pages**, then **Connect to Git**, and pick the repository.
3. Use these build settings:
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `/`
4. Save and deploy. Every push to the main branch deploys again.

Or deploy from your computer with Wrangler:

```bash
npx wrangler pages deploy . --project-name catangen
```

The `_headers` file sets a strict content security policy and caching rules. Pages picks it up by itself.

Every script and style address carries a version (`?v=…`), so a browser that still holds older files never mixes them with new ones. Before you deploy a change, stamp a new version and commit the files it touches:

```bash
node scripts/version.mjs           # new version on every address
node scripts/version.mjs --check   # confirm nothing was missed
```

The same script lists every module in `index.html` as a `modulepreload`, so the browser fetches all the code at once and the first board draws straight away. `npm test` fails if an address lacks the version or a module is missing from that list.

## License

MIT. See [LICENSE](LICENSE).

## Disclaimer

CatanGen is a free, fan-made tool. It is not affiliated with, endorsed by or sponsored by Catan GmbH or CATAN Studio. CATAN is a trademark of Catan GmbH. All artwork here is original.

---

<p align="center">
  If CatanGen made your next game night easier, a ⭐ helps other people find it.<br>
  Try it at <a href="https://catan.sanoj.dev"><b>catan.sanoj.dev</b></a>
</p>
