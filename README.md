# SDK Pods

Personal app studio site for **sdkpod.com**. Plain HTML, CSS and a few lines of JavaScript. The generated parts are committed; one display font (Familjen Grotesk, OFL) is served from `assets/fonts/`.

```
index.html                    root page, generated from en/index.html
content/works.json            every work: names, links, colour and look of its pea
{zh,en}/works/index.html      all works, generated
en/index.html                 home (English)
zh/index.html                 home (中文)
en/apps/sync-work/index.html  sw guide (English)
zh/apps/sync-work/index.html  sw guide (中文)
en/apps/lingo-dict/index.html LingoDict guide (English)
zh/apps/lingo-dict/index.html LingoDict guide (中文)
games/                        摸鱼司 mini-games (own hub, bilingual in-page, plain scripts)
404.html                      not-found page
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

Edit the HTML directly. Each page exists once per language; keep `en/` and `zh/` in step. To add an app, copy `en/apps/sync-work/` and `zh/apps/sync-work/` to a new folder, then add the work to `content/works.json` as below.

### Notes

Notes are Markdown in `content/notes/<slug>.{zh,en}.md`, written by hand or at `/admin/`; `npm run build` turns them into pages. `content/notes-art.json` gives a note its colour (day and dark) and its picture. A note without an entry gets the notebook picture and a colour picked by its slug. A picture on its own line, `![alt](/assets/img/notes/x.jpg "caption")`, becomes a figure.

The pictures are small 3D scenes in `tools/peas/notes.js`:

```bash
node tools/build-note-art.mjs           # redraw all (needs Chrome, about 20 s)
node tools/build-note-art.mjs cups      # redraw one; SAMPLES=16 for a quick draft
```

### Works and the pod

`content/works.json` drives the pod at the top of the home pages, the game covers on the home pages, both works pages and their sitemap entries. The first six entries with `"featured": true` sit in the pod; every entry appears on the works pages. `pea.look` is one of `prompt`, `glasses`, `nap`, `lens`, `stripes`, `coin`, `smile` or `glyph`.

```bash
npm run build                 # notes, works pages, pod and covers markup, root page
node tools/build-peas.mjs     # redraw the pea pictures (needs Chrome, about 40 s); then npm run build
node tools/build-covers.mjs   # after adding a game or changing its cover (needs Chrome)
node tools/build-share.mjs    # redraw assets/img/og.png from the pod (needs Chrome)
```

`npm run build` does not need Chrome.

The games live in `games/`: `js/core.js` (store, effects), `js/i18n.js` (all copy, zh + en), `js/app.js` (hub and game shell), one file per game in `js/games/`. To add a game, create `js/games/<id>.js` that calls `MG.register({...})`, add its `<script>` tag to `games/index.html` before `js/app.js`, and add its copy to `i18n.js`. Keep new games slow-paced and easy on the eyes: no screen shake, no flashing. The games read the site's `theme` and `lang` choices from localStorage.

## Deploy (GitHub Pages)

1. Push to GitHub.
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `/ (root)`.
3. The `CNAME` file sets the custom domain to `sdkpod.com`. At the DNS provider (DNSPod), point the domain at GitHub:
   - `@` → four `A` records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www` → `CNAME` `txwmemoria.github.io`
4. Once GitHub has issued the certificate, tick **Enforce HTTPS** under Settings → Pages.

`.nojekyll` tells Pages to serve the files as they are.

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
| Aliases | `/zh/games/…` are noindex pages with a canonical link to `/games/…`, plus a meta refresh and `location.replace`. GitHub Pages serves those pages; there is no server 301. |
| Unknown id | `/games/#/g/{nope}` keeps the hub and shows a note. A game page whose id is not registered fills `#view` with a link back. `/games/{unknown}/` is a normal 404 (`404.html` offers the games hub). |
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
