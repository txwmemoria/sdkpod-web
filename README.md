# SDK Pods

Personal app studio site for **sdkpod.com**. Plain HTML, CSS and a few lines of JavaScript — no build step, no dependencies, no web fonts.

```
index.html                    language redirect (saved choice → browser language)
en/index.html                 home (English)
zh/index.html                 home (中文)
en/apps/sync-work/index.html  sw guide (English)
zh/apps/sync-work/index.html  sw guide (中文)
en/apps/lingo-dict/index.html LingoDict guide (English)
zh/apps/lingo-dict/index.html LingoDict guide (中文)
games/                        摸鱼司 mini-games (own hub, bilingual in-page, plain scripts)
404.html                      self-contained not-found page
assets/css/site.css           all styles, light + dark
assets/js/site.js             theme toggle, copy buttons, language memory
assets/img/mark.svg           logo / favicon
```

All links are relative, so the site works at a domain root or under a sub-path (e.g. `user.github.io/repo/`).

## Preview locally

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>.

## Editing

Edit the HTML directly. Each page exists once per language; keep `en/` and `zh/` in step. To add an app, copy `en/apps/sync-work/` and `zh/apps/sync-work/` to a new folder and add a matching `<article class="work">` block to both home pages.

The games live in `games/`: `js/core.js` (store, effects), `js/i18n.js` (all copy, zh + en), `js/app.js` (hub and game shell), one file per game in `js/games/`. To add a game, create `js/games/<id>.js` that calls `MG.register({...})`, add its `<script>` tag to `games/index.html` before `js/app.js`, and add its copy to `i18n.js`. Keep new games slow-paced and easy on the eyes: no screen shake, no flashing. The games read the site's `theme` and `lang` choices from localStorage.

## Deploy

### GitHub Pages

1. Push to GitHub.
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `/ (root)`.
3. The `CNAME` file sets the custom domain to `sdkpod.com`. At the DNS provider (DNSPod), point the domain at GitHub:
   - `@` → four `A` records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www` → `CNAME` `txwmemoria.github.io`
4. Once GitHub has issued the certificate, tick **Enforce HTTPS** under Settings → Pages.

`.nojekyll` tells Pages to serve the files as they are.

### Cloudflare (Workers static assets)

The site is deployed as a Cloudflare Worker named `sdkpod-web` with static assets only — no build step and no Worker script. `wrangler.toml` points the assets directory at the repo root, and `.assetsignore` keeps `.git`, this README and the config files from being uploaded.

With the GitHub repo connected under Workers & Pages, every push to `main` redeploys. Leave the build command empty; the deploy command is `npx wrangler deploy`. To deploy by hand:

```bash
npx wrangler deploy
```

`_headers` sets a few response headers there; GitHub Pages ignores it. `_redirects` is the same kind of file: Workers turn the `/zh/games/…` lines into real 301s, and GitHub Pages ignores it.

## Games: music and ads

- **Music** (`games/js/music.js`): shuffles quiet pieces from Musopen's Complete Chopin Collection on the Internet Archive (CC0, public domain), streamed from archive.org. It never autoplays, and pauses for the boss key and when the site is muted.
- **Google AdSense**: publisher `ca-pub-8749238606288275`. The AdSense script sits in the `<head>` of every page except the 404 page (AdSense uses it to verify the site), and `ads.txt` at the site root carries the publisher line. The games page has two hand-placed slots (`games/js/ads.js`); they stay empty until their ad unit ids are filled in `games/index.html`:

  ```html
  <script>window.MG_ADS = { client: 'ca-pub-8749238606288275', hub: '1234567890', play: '0987654321' };</script>
  ```

  `hub` is shown between the game list and the achievements; `play` under the rules on each game page. Both are labelled and kept away from game controls and pop-up panels.

  `play` uses display unit `8050100466`; `hub` is left empty because the hub already carries the in-feed card. Display slots also fade in only when filled and remove themselves otherwise.

  `feed` is an in-feed (fluid) unit, slot `8241672150`, shown as a card after the fourth game in the hub list. It fades in only once AdSense reports `data-ad-status="filled"`; if it comes back unfilled, or nothing happens within 8 seconds (ad blockers), the card is removed so the list has no gap.

## Games pages

Every live game has its own indexable page, playable on the same page with a how-to guide below it:

| page | URL |
|---|---|
| Chinese hub | `/games/` |
| English hub | `/en/games/` |
| Game (zh / en) | `/games/{id}/` · `/en/games/{id}/` |
| Aliases | `/zh/games/…` → `/games/…`. On Cloudflare this is a 301 from `_redirects` (it wins over the HTML file). The `zh/games/**/index.html` pages stay as a noindex fallback for GitHub Pages, which cannot send a 301 from the repo. |
| Unknown id | `/games/#/g/{nope}` keeps the hub and shows a note. A game page whose id is not registered fills `#view` with a link back. `/games/{unknown}/` is a normal 404 (`404.html` offers the games hub; Workers use `not_found_handling = "404-page"`). |
| Share image | `games/og/{zh,en}/{id}.png`, 1200×630, one per game and per hub. Wired into `og:image` and `twitter:image`. |

These files are **generated** by `tools/build-games.mjs` (no npm dependencies, Node 18+); do not edit them by hand. It also runs `tools/build-og.mjs`, which needs `rsvg-convert` (librsvg) to redraw the PNGs from `games/og/svg/`. If the SVG is unchanged the PNG is left as committed. Inputs:

- `games/js/i18n.js`: names, taglines, how-to text, controls, tags, durations and achievement texts (`game.{id}.*`, `ach.{id}.*`) are read from the dictionaries.
- `games/guides/{id}.json`: per-game guide content (`zh` / `en`: `metaDesc`, `intro`, `rules`, `tips`, `faq`). A missing file falls back to the i18n texts.
- `games/catalog.json`: game order, achievement ids and the three related games per game.
- `tools/templates/page.html`: the shared page shell (head, header, footer, script list with `?v=` versions). Bump versions there.
- `tools/build-og.mjs`: the share-image template. Names, taglines and durations come from `i18n.js`. Edit the script, then re-run the build, and commit both the SVGs and the PNGs.

```bash
node tools/build-games.mjs
```

Re-run it after editing game texts in `i18n.js`, any guide, the catalog or the template, and commit the generated pages. It also rewrites the games entries in `sitemap.xml` (other entries are kept).

For local preview use `python3 -m http.server` from the repo root and open `http://localhost:8000/games/`: the pages use root-absolute paths, which do not work over `file://`.
