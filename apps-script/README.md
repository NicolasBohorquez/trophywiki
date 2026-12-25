# Google Sheets → wiki (Apps Script)

For a real league tracked by hand in a Google Sheet (the ["8 Team Round
Robin" template](https://docs.google.com/spreadsheets/d/1qsELpDoh9gNgRNZCfDuX5G5dlmRcp9DCDT9MpHg0_PY) —
League Name / Season / Category / Number of Teams, a formula-driven
STANDINGS table using `RANK.EQ` (same tie semantics as our `RANK()`
convention — ties share a rank, no reimplementation needed), and a flat
round-robin SCHEDULE with a `SCORE` column people fill in by hand), this
publishes that category's page directly to the wiki — no Python/Node step.

This is deliberately a different shape from `scripts/league-status-page.mjs`
(psi_abm's synthetic categories): a flat round robin has no groups and no
knockout bracket, so the published page only has **Organización** and
**Ranking** sections, not **Fase de grupos** / **Fase eliminatoria**.

## Setup

1. Open the Sheet → Extensions → Apps Script.
2. Paste `Code.gs`'s contents in as the project's `Code.gs`, save.
3. Run `setupBotCredentials` once (Apps Script editor toolbar: select the
   function, click Run). It prompts for the bot username/password and
   stores them in this script's **Script Properties** — not a sheet cell,
   so they aren't visible to anyone who can merely view the sheet (unlike
   the sheet's own "Padelogos bot api key" row, which is sheet-wide
   visible to anyone with read access — leave that cell blank). Authorize
   the script when Google prompts (it needs permission to call an
   external URL and show dialogs).
4. Reload the spreadsheet tab — a **Padelogos** menu appears next to Help.

## Usage

Fill in League Name / Season / Category / team names, then as real match
scores come in, fill the SCORE columns in the SCHEDULE section (the sheet's
own formulas compute WINS/LOSSES/DRAWS/TOTAL POINTS and rank).

- **Padelogos → Probar sin publicar (dry-run)** — parses the generated
  wikitext against the live wiki without saving, same discipline as this
  repo's other publish scripts (`scripts/wiki-bot-test.mjs` et al.): catch
  Lua/template errors before anything goes live.
- **Padelogos → Publicar en la wiki** — asks for confirmation, then edits
  `{League Name}/{Season}/{Category}` (e.g. "Liga Test/2027-I/Sexta") as
  the bot account, bot-flagged.

## What this doesn't do (yet)

- Doesn't touch the root page's `== {Season} ==` section (the category
  link list) — publishing only updates this one category's own subpage.
  Safe to add later (read-modify-write just that category's `===` block),
  skipped here since it adds real complexity surgically patching wikitext
  that already has other categories in it.
- No poster PNG / QR code — that generator needs headless Chromium +
  ImageMagick, which Apps Script can't run. Posters stay a
  `scripts/ranking-poster.mjs` (Node) thing, for whichever categories still
  go through that pipeline.
