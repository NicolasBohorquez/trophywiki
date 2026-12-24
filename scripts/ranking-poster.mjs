#!/usr/bin/env node
/**
 * Generates one shareable ranking poster (PNG) per category/division, in
 * the style of club ranking graphics (bold title, pill-shaped position
 * badges, alternating rows) but with Padelogos' own palette — reusing the
 * green/gold tokens from src/trophy-theme.css, no external brand assets.
 *
 * Self-contained: plain HTML/CSS rendered via a headless Chromium
 * screenshot, no Google Fonts or other network fetch at render time (a
 * bold system font stack stands in for the condensed display font in the
 * reference images), so it works offline and isn't flaky to automate.
 *
 * Usage:
 *   node scripts/ranking-poster.mjs [path/to/league.json] [wikiBaseUrl] [rootTitle]
 * Requires a `chromium`/`chromium-browser`/`google-chrome` binary on PATH.
 * Outputs: scripts/output/posters/categoria-<slug>.png
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const inputPath =
  process.argv[2] ??
  path.resolve(REPO_ROOT, "../../psi_abm/runs/league/league.json");

// The QR code points at each category's own subpage (see
// league-status-page.mjs's two-level page tree: root page + one subpage per
// category per season). Override the base URL or root title if either changes.
const WIKI_BASE_URL = process.argv[3] ?? "https://padel.miraheze.org/wiki";
const ROOT_TITLE = process.argv[4] ?? "Test league 1";

const league = JSON.parse(fs.readFileSync(inputPath, "utf8"));

/** Matches league-status-page.mjs's slug() output for category names, so
 * the two scripts agree on a filename for the same category independently. */
function categorySlug(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Most recent match date across the division's standings — the "fecha de
 * corte" (as-of date) shown on the poster, since the ranking only reflects
 * matches played up to that point. */
function cutoffDate(standings) {
  const dates = standings.map((s) => s.lastPlayedAt).filter(Boolean).sort();
  const latest = dates.at(-1);
  if (!latest) return "—";
  return new Date(`${latest}T00:00:00Z`).toLocaleDateString("es", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function divisionUrl(division) {
  const title = `${ROOT_TITLE}/${league.leagueName}/${division.name}`.replace(/ /g, "_");
  return `${WIKI_BASE_URL}/${title}#Ranking`;
}

/** Same combined-table logic as league-status-page.mjs (kept independent —
 * these two generator scripts don't share a module, by design). */
function combinedStandings(division) {
  const rows = division.groups.flatMap((g) => g.standings);
  rows.sort((a, b) => {
    const playedA = a.wins + a.ties + a.losses;
    const playedB = b.wins + b.ties + b.losses;
    const rateA = playedA > 0 ? a.wins / playedA : 0;
    const rateB = playedB > 0 ? b.wins / playedB : 0;
    return rateB - rateA || b.points - a.points || b.wins - a.wins;
  });
  let rank = 1;
  return rows.map((row, i) => {
    if (i > 0 && row.points < rows[i - 1].points) rank = i + 1;
    return { ...row, rank };
  });
}

function findChromium() {
  for (const bin of ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]) {
    try {
      execFileSync("which", [bin], { stdio: "pipe" });
      return bin;
    } catch {
      // try next
    }
  }
  throw new Error("No chromium/chrome binary found on PATH");
}

// Fixed pixel sizes the poster is laid out with — kept as constants so the
// generator can compute the exact total image height (see below) instead
// of guessing and risking a cropped screenshot.
const HEADER_HEIGHT = 330;
const ROW_HEIGHT = 92;
const QR_SIZE = 180;
// Estimate only, used to size the headless window before the -trim crop —
// the footer's own CSS height is auto now (brand line + date line + QR
// code stack to varying heights), unlike the other fixed-height blocks.
const FOOTER_HEIGHT_ESTIMATE = QR_SIZE + 160;
const BODY_PADDING_TOP = 64;
const BODY_PADDING_BOTTOM = 48;
const TABLE_BORDER = 4;

// A bit of fun per category, instead of a flat "RANKING GENERAL" every
// time — varies by gender (division.gender: "M" | "F" | "X"), not by the
// specific category name, so it still makes sense for a future category
// this list hasn't seen yet.
const VIBE_BY_GENDER = {
  M: { emoji: "🔥", tagline: "PADEL PALS" },
  F: { emoji: "👑", tagline: "¡LAS REINAS DE LA CANCHA!" },
  X: { emoji: "💥", tagline: "¡MIXTO EXPLOSIVO!" },
};

function categoryVibe(division) {
  return VIBE_BY_GENDER[division.gender] ?? { emoji: "🎾", tagline: "RANKING GENERAL" };
}

function rankBadgeColor(rank) {
  if (rank === 1) return "#e9c46a"; // gold
  if (rank === 2) return "#cbd5c0"; // silver-ish
  if (rank === 3) return "#d08a4f"; // bronze
  return "#2f6b4f"; // default green pill
}

async function posterHtml(division, standings) {
  const qrDataUrl = await QRCode.toDataURL(divisionUrl(division), {
    margin: 1,
    width: QR_SIZE,
    color: { dark: "#0c2318", light: "#f4f1eaff" },
  });

  const rows = standings
    .map((row, i) => {
      const bg = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "transparent";
      return `
      <div class="row" style="background:${bg}">
        <div class="posSlot"><div class="pos" style="background:${rankBadgeColor(row.rank)}">${row.rank}</div></div>
        <div class="name">${row.name}</div>
        <div class="points">${row.points}</div>
      </div>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  /* Without its own background, html's canvas inherits body's (CSS
   * Backgrounds §2.11.2), painting the *entire* viewport regardless of
   * body's real (content-sized) height — which defeats the -trim step
   * below, since there'd be no plain-colored margin left to crop. An
   * explicit flat background here keeps body's gradient confined to its
   * own box. */
  html { background: #ffffff; }
  body {
    width: 1080px;
    font-family: "Arial Black", Arial, sans-serif;
    background:
      radial-gradient(circle at 8% 6%, rgba(233,196,106,0.12), transparent 22%),
      radial-gradient(circle at 94% 92%, rgba(233,196,106,0.10), transparent 24%),
      linear-gradient(160deg, #0c2318 0%, #123420 55%, #0c2318 100%);
    color: #f4f1ea;
    padding: 64px 56px 48px;
  }
  /* Fixed pixel heights throughout (instead of sizing from padding/font) so
   * the generator script can compute the exact total image height up
   * front — a headless screenshot captures the viewport, not the full
   * scrollable page, so an inaccurate estimate would silently crop rows. */
  .header { height: ${HEADER_HEIGHT}px; }
  .eyebrow {
    text-align: center;
    font-size: 30px;
    letter-spacing: 0.35em;
    color: #e9c46a;
    font-weight: 900;
  }
  h1 {
    text-align: center;
    font-size: 108px;
    line-height: 1;
    letter-spacing: -0.01em;
    color: #f4f1ea;
    text-shadow: 0 6px 0 rgba(0,0,0,0.25);
    margin-top: 6px;
  }
  h2 {
    text-align: center;
    font-size: 56px;
    color: #e9c46a;
    margin-top: 10px;
    letter-spacing: 0.02em;
  }
  .rule {
    width: 160px;
    height: 6px;
    background: #e9c46a;
    margin: 28px auto 0;
    border-radius: 3px;
  }
  .table {
    border-radius: 28px;
    overflow: hidden;
    border: 2px solid rgba(233,196,106,0.5);
  }
  .head {
    height: ${ROW_HEIGHT}px;
    display: flex;
    align-items: center;
    gap: 0;
    background: #e9c46a;
    color: #0c2318;
    font-size: 26px;
    font-weight: 900;
    letter-spacing: 0.04em;
    padding: 0 28px;
  }
  .head span:first-child, .row .posSlot { flex: 0 0 90px; }
  .head span:nth-child(2), .row .name { flex: 1 1 auto; }
  .head span:last-child, .row .points { flex: 0 0 160px; }
  .row {
    height: ${ROW_HEIGHT}px;
    display: flex;
    align-items: center;
    padding: 0 28px;
    border-bottom: 1px solid rgba(255,255,255,0.08);
  }
  /* Separate the 90px column slot from the badge itself — putting the
   * flex-basis directly on .pos would override its own width (flex-basis
   * wins over width at equal specificity), stretching the circle into an
   * oval instead of centering it in a wider column. */
  .posSlot {
    display: flex;
    align-items: center;
  }
  .pos {
    width: 54px;
    height: 54px;
    flex: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    font-weight: 900;
    color: #0c2318;
  }
  .name {
    font-size: 30px;
    font-weight: 900;
    font-family: Arial, sans-serif;
    text-transform: none;
  }
  .points {
    text-align: right;
    font-size: 36px;
    font-weight: 900;
    color: #e9c46a;
  }
  .footer {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding-top: 36px;
  }
  .footerBrand {
    font-size: 26px;
    letter-spacing: 0.3em;
    color: rgba(244,241,234,0.6);
    font-weight: 900;
  }
  .footerDate {
    font-size: 24px;
    letter-spacing: 0.05em;
    color: rgba(244,241,234,0.8);
    font-weight: 700;
    font-family: Arial, sans-serif;
    text-transform: uppercase;
  }
  .qr {
    width: ${QR_SIZE}px;
    height: ${QR_SIZE}px;
    border-radius: 12px;
    background: #f4f1ea;
    padding: 10px;
    display: block;
  }
</style>
</head>
<body>
  <div class="header">
    <p class="eyebrow">${categoryVibe(division).emoji} ${categoryVibe(division).tagline} ${categoryVibe(division).emoji}</p>
    <h1>PADELOGOS</h1>
    <h2>${categoryVibe(division).emoji} ${division.name.toUpperCase()} ${categoryVibe(division).emoji}</h2>
    <div class="rule"></div>
  </div>
  <div class="table">
    <div class="head"><span>POS.</span><span>PAREJA</span><span style="text-align:right">PUNTOS</span></div>
    ${rows}
  </div>
  <div class="footer">
    <p class="footerBrand">PADELOGOS · LIGA ${league.leagueName}</p>
    <p class="footerDate">Datos al ${cutoffDate(standings)}</p>
    <img class="qr" src="${qrDataUrl}" alt="QR hacia la página de la liga" />
  </div>
</body>
</html>`;
}

const chromium = findChromium();
const outDir = path.resolve(REPO_ROOT, "scripts/output/posters");
fs.mkdirSync(outDir, { recursive: true });

for (const division of league.divisions) {
  const standings = combinedStandings(division);
  const html = await posterHtml(division, standings);
  const slug = categorySlug(division.name);
  const htmlPath = path.join(outDir, `categoria-${slug}.html`);
  const pngPath = path.join(outDir, `categoria-${slug}.png`);
  fs.writeFileSync(htmlPath, html);

  // A headless screenshot only captures the viewport (--window-size), not
  // the full scrollable page, so an under-sized window silently crops rows.
  // Rather than trust an arithmetic estimate of the rendered height, render
  // into a deliberately tall window (the body's own background ends where
  // its content does, leaving plain white below it, since body height is
  // "auto") and let ImageMagick's `-trim` crop away that white margin.
  const maxHeight =
    BODY_PADDING_TOP +
    HEADER_HEIGHT +
    TABLE_BORDER +
    ROW_HEIGHT * (standings.length + 1) + // +1 for the table header row
    FOOTER_HEIGHT_ESTIMATE +
    BODY_PADDING_BOTTOM +
    200; // safety margin in case fonts render taller than estimated

  execFileSync(chromium, [
    "--headless",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--window-size=1080,${maxHeight}`,
    `--screenshot=${pngPath}`,
    `file://${htmlPath}`,
  ]);
  execFileSync("convert", [pngPath, "-trim", "+repage", pngPath]);

  console.log(`${division.name}: ${standings.length} parejas -> ${pngPath}`);
}
