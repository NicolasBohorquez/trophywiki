# trophywiki

Renders real [Trophy UI Kit](https://ui.trophy.so) components (leaderboard, points,
streaks, milestones) inside wiki pages running the
[Tweeki](https://www.mediawiki.org/wiki/Skin:Tweeki) skin (Bootstrap 5) on
[padel.miraheze.org](https://padel.miraheze.org), fed by plain JSON blocks that editors
write directly in wikitext — no Trophy account, no backend, no server-side code.

## How it works

- The components are real React 18 + shadcn/ui code (MIT-licensed, pulled from Trophy's
  shadcn registry), built into one self-contained bundle: `dist/trophy-wiki.iife.js`. No
  code-splitting, no external runtime dependencies, no separate CSS file — a single
  `<script>` tag loads everything.
- **Each widget renders inside its own Shadow DOM**, with its compiled Tailwind/shadcn CSS
  injected directly into that shadow root (see `src/mount.tsx`). This isn't just class
  scoping (an earlier version used a `.trophy-root` class instead, and shipped on
  padel.miraheze.org before this was caught) — Bootstrap 5 and Tailwind independently use
  several identical utility class names (`.text-primary`, `.border`, `.rounded`, `.shadow`,
  `.p-*`/`.m-*` spacing, etc.), and Bootstrap's color utilities ship with `!important`,
  which wins over a same-specificity Tailwind rule regardless of class scoping or source
  order. Shadow DOM gives genuine two-way isolation instead: Tweeki/Bootstrap styles can
  never leak into a widget, and a widget's styles can never leak out. Verified by loading
  real Bootstrap 5 CSS next to a widget and confirming `.text-primary !important` no longer
  wins (see git history around the `mount.tsx` Shadow DOM change for how this was found and
  reproduced).
- Wiki editors write two adjacent HTML elements directly in wikitext (MediaWiki's sanitizer
  allows plain `div`/`pre` with `class`/`id`/`style`, so JSON travels as **plain text
  content**, never inside a `<script>` tag):

  ```html
  <div class="trophy-widget" data-component="leaderboard-rankings" data-source="rank1"></div>
  <pre class="trophy-data" id="rank1" style="display:none">
  [{"rank":1,"name":"Ana Gómez","points":1420},{"rank":2,"name":"Luis Pérez","points":1310}]
  </pre>
  ```

  A small script (loaded via `MediaWiki:Common.js`) scans the rendered page for
  `.trophy-widget` elements, reads the sibling JSON block, and mounts the matching React
  component into it.

## Repo layout

```
src/
  components/ui/*.tsx   Trophy UI components (shadcn "open code" style — edit freely)
  trophy-theme.css       Tokens + scoped reset (.trophy-root only)
  adapters/*.ts          wikitext JSON -> component props, one file per component category
  registry.tsx            data-component name -> { adapter, Component }
  mount.tsx               DOM scan + React root mounting (idempotent, safe to call repeatedly)
  lib-entry.ts            production bundle entry point (exposes window.TrophyWiki.init)
  App.tsx / examples.ts   dev-only preview (npm run dev), exercises the same mount pipeline
dist/                    built widget bundle — committed, this is what the wiki loads
wiki-kit/                copy-paste snippets + an optional Template/Module for editors
preview.html             static smoke test: the *built* bundle next to real Bootstrap 5
```

## Supported components (v1)

| data-component          | JSON shape |
|--------------------------|------------|
| `leaderboard-rankings`   | `[{ rank, name, points, change?, avatarUrl?, wins?, ties?, losses?, lastPlayedAt? }, ...]` — rank supports up to 4 digits; the G/E/P/rate/last-played columns only appear if at least one row sets `wins` |
| `leaderboard-podium`     | same shape, top 3 are used |
| `points-badge`           | `{ name, total }` |
| `points-chart`           | `[{ date, total, change? }, ...]` |
| `streak-badge`           | `{ length, frequency: "daily"\|"weekly"\|"monthly" }` |
| `streak-card`            | `{ currentStreak, longestStreak, total, periods: [{ start, end, usedFreeze? }, ...] }` |
| `milestone-badge`        | `{ id, name, trigger?, progress?, achievedAt }` |
| `milestone-grid`         | `[{ id, name, trigger?, progress?, achievedAt }, ...]` |

See `src/adapters/*.ts` for the exact mapping and defaults for missing fields.

### Custom components (not from Trophy's registry)

Trophy's catalog doesn't have a multi-series "rank over time" chart, so this one is
hand-built (same shadcn/recharts conventions, own file, not pulled via `shadcn add`):

| data-component          | JSON shape |
|--------------------------|------------|
| `group-position-chart`  | `[{ name, history: [{ date, rank }, ...] }, ...]` — one line per pair, Y axis reversed (rank 1 at top), colored from the dataviz skill's validated categorical palette (`--chart-1`..`--chart-6` in `src/trophy-theme.css`), capped at 6 series (round-robin groups of 4 or 6) |

### Adding more Trophy components later

Trophy ships more components than v1 uses (e.g. `leaderboard-card`, `streak-calendar`
standalone, `points-awards`, `points-boost`, `points-levels-list`, `points-levels-timeline`,
`milestone-card`, `milestone-list`, `milestone-unlocked`). To add one:

1. `npx shadcn@latest add https://ui.trophy.so/<component-name>`
   - If the install fails with `"The item at https://ui.shadcn.com/r/styles/.../<dep>.json
     was not found"`, that component has a cross-registry dependency the shadcn CLI
     mis-resolves. Fetch `https://ui.trophy.so/r/<component-name>.json` directly and write
     its `files[].content` into `src/components/ui/` by hand (see git history for the exact
     pattern used for `streak-card`/`milestone-grid`).
2. Add a `to<Name>Props`-style function to the matching file in `src/adapters/`.
3. Register it in `src/registry.tsx`.
4. `npm run build:widget` and check it in `preview.html`.

## Building and publishing the bundle

```sh
npm install
npm run build:widget   # -> dist/trophy-wiki.iife.js
```

This repo's `origin` is a self-hosted GitLab instance, which jsDelivr can't serve from. The
agreed setup is a **GitHub mirror** used only for CDN distribution:

1. Create a GitHub repo: `github.com/NicolasBohorquez/trophywiki` (must be public — jsDelivr
   can't read private repos).
2. `git remote add github git@github.com:NicolasBohorquez/trophywiki.git`
3. After building and committing `dist/`, tag the release and push both to GitHub:
   ```sh
   git tag v0.1.0
   git push github master v0.1.0
   ```
4. The bundle is now at:
   - `https://cdn.jsdelivr.net/gh/NicolasBohorquez/trophywiki@v0.1.4/dist/trophy-wiki.iife.js`

   Always pin to a tag (not `@master`/`@latest`) so a future push can't silently change
   what's live on the wiki. To ship an update: bump the version, tag, push, then update the
   tag in `wiki-kit/Common.js.snippet` below.

## One-time wiki setup (padel.miraheze.org)

1. **Enable Tweeki.** As the wiki owner, go to `Special:ManageWiki` → *Skins* and enable
   Tweeki (confirmed available on Miraheze's skin list). Set it as default if desired.
2. **Paste `wiki-kit/Common.js.snippet`** into page `MediaWiki:Common.js` (already points at
   `NicolasBohorquez/trophywiki@v0.1.4` — bump the tag after each new release). This is the
   only page you need: with Shadow DOM, widgets carry their own CSS, so
   `MediaWiki:Common.css` isn't required. `wiki-kit/Common.css.snippet` still exists as an
   optional no-JS fallback (hides the raw JSON blocks if a visitor's JS never runs) — paste
   it too if you want that extra safety net.
3. *(Optional)* Install `wiki-kit/Module-TrophyLeaderboard.lua` as
   `Module:TrophyLeaderboard` and `wiki-kit/Template-TrophyLeaderboard.wikitext` as
   `Template:TrophyLeaderboard`, so editors can fill in a template instead of hand-writing
   JSON for leaderboards (Scribunto is enabled by default on Miraheze).
4. Edit any page and add a widget block (see the table above for each component's JSON
   shape, or `preview.html` for full working examples of all 8).

### Verifying the wikitext survives MediaWiki's sanitizer

Before relying on this for real content, make one throwaway edit with the exact snippet
from the "How it works" section above and confirm it renders unchanged (view source / use
`action=parse`). MediaWiki versions differ slightly in what attributes they allow through
the sanitizer — if `data-*` attributes get stripped on your wiki version, that's a
same-day fix (swap to reading `id`-derived attributes instead), but needs catching early.

## Local development

```sh
npm run dev           # Vite dev server, live-reloads src/App.tsx (mock Tweeki page + all 8 widgets)
npm run build:widget  # the real deployable artifact
```

`preview.html` is the closest thing to a production rehearsal: it loads the *built* files
exactly as `<script src>`/`<link>` tags, the same way the wiki will, next to real Bootstrap
5 CSS from a CDN. Open it directly in a browser after running `npm run build:widget`.

## Automating page writes (test script)

`scripts/wiki-bot-test.mjs` is a minimal, dependency-free proof that writing wiki pages
programmatically works end to end, via a **Bot Password** and the MediaWiki action API. It's
a one-off test, not a real pipeline — once the data source for automated ranking pages is
decided, that pipeline should live in its own project (per the plan agreed for this repo).

### 1. Create a Bot Password

1. Log into padel.miraheze.org, go to `Special:BotPasswords`.
2. Pick a bot name (e.g. `trophywiki-bot`) and grant at least:
   - *Edit existing pages* and *Create, edit, and move pages*
   - *High-volume editing* (optional, lifts rate limits for bulk writes later)
3. Submit — MediaWiki shows the generated password **once**. Save it; the login for the API
   is `YourUsername@trophywiki-bot` + that generated password (not your normal account
   password).

### 2. Important: this wiki restricts read access

padel.miraheze.org currently denies both the action API and REST API to anonymous requests
(`readapidenied` / `rest-read-denied`) — the wiki's `*` group has read access turned off (see
the Main Page's own permission notice). A Bot Password only changes *authentication*, not
*authorization*: the bot still edits as your account, under your account's group
permissions. If your account is already in a group that can read+edit (e.g. you're the wiki
owner), the script below works as-is. If not, add the bot's owning account to a group with
those rights first (`Special:ManageWiki` → *Permissions*, or `Special:UserRights`).

### 3. Run it

```sh
MW_API_URL="https://padel.miraheze.org/w/api.php" \
MW_BOT_USERNAME="YourUsername@trophywiki-bot" \
MW_BOT_PASSWORD="<the generated bot password>" \
node scripts/wiki-bot-test.mjs
```

It logs in, then creates/edits `User:<YourUsername>/TrophyWikiBotTest` — a sandbox subpage
under your own user page, so it never touches real content — with a short wikitext page
that also includes one `trophy-widget` block, as a demo of writing both the ranking data
*and* the widget markup in the same automated edit. Override the target page with
`MW_TEST_PAGE_TITLE` if you want to test elsewhere.

**Never commit real bot passwords** — pass them as environment variables only, as shown
above (not in a tracked `.env` file).

## Generating a league status page

Two scripts in two sibling repos, chained together:

1. **`../../psi_abm/scripts/simulate_league.py`** (standalone, no Mesa/OpenSkill) generates
   synthetic participants, pairs them up, assigns divisions by category, splits each
   division into groups of 4-6 pairs, and simulates round-robin + a knockout bracket per
   division using the project's realistic outcome model. See that repo's README for flags.
   ```sh
   cd ../../psi_abm
   uv run python scripts/simulate_league.py --n-participants 72 --out runs/league/league.json
   ```
2. **`scripts/league-status-page.mjs`** reads that JSON and generates the actual page: one
   `leaderboard-rankings` widget per group (with the G/E/P/Rate/Última columns from real
   W/T/L records), a plain-wikitext knockout bracket per division, and a `milestone-badge`
   for each division's champion. This script **is** the league status page template — its
   structure is fixed, the content comes from whichever `league.json` you point it at.
   ```sh
   node scripts/league-status-page.mjs ../../psi_abm/runs/league/league.json
   ```
   Outputs `scripts/output/league-status.wikitext` (ready to paste or push via
   `wiki-bot-test.mjs`'s pattern) and `preview-league.html` for a local visual check.

### Shareable ranking posters (one PNG per category)

`scripts/ranking-poster.mjs` renders the same combined-division standings as a branded,
shareable image (Padelogos' own green/gold palette, not an external brand) — plain HTML/CSS
screenshotted via headless Chromium, no network fetch at render time, so it's safe to
automate. Requires `chromium`/`google-chrome` and ImageMagick's `convert` on `PATH`.

```sh
node scripts/ranking-poster.mjs ../../psi_abm/runs/league/league.json
```

Outputs `scripts/output/posters/categoria-<N>.png`. Upload each to the wiki (filename
`Ranking-Categoria-<N>.png` — `league-status-page.mjs`'s generated wikitext already
references that name in each division's "Ranking" section via `[[Archivo:...]]`) using the
same bot-login pattern as `wiki-bot-test.mjs`, substituting a multipart `action=upload` for
`action=edit`.

## Known limitations

- Bundle size is ~315KB gzipped (React + ReactDOM + Radix + Base UI + Recharts + 9
  components + the compiled CSS, all self-contained, no externals — the CSS is embedded as
  a string and injected per widget's Shadow DOM, see "How it works"). Acceptable for a wiki
  add-on, but could be trimmed later (externalize React via a CDN `<script>` +
  `rollupOptions.external`, drop unused primitives) if load time becomes a concern.
- No live sync with a real Trophy.so account — all data comes from what editors write in
  wikitext. If real Trophy-hosted gamification data is wanted later, that's a separate,
  larger integration (Trophy's actual API + a signing backend), not covered here.
