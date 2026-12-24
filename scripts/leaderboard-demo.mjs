#!/usr/bin/env node
/**
 * Reads the real padel ranking data from ../ranking/site/data/leaderboard.json
 * (a sibling project, not part of this repo) and turns it into the JSON shapes
 * our 8 widget adapters expect (see src/adapters/*.ts), so we can see them
 * rendered with real data instead of made-up examples.
 *
 * This is a one-off demo generator, not the real automation pipeline.
 *
 * Usage: node scripts/leaderboard-demo.mjs [path/to/leaderboard.json]
 * Outputs:
 *   scripts/output/leaderboard-demo.json   (computed widget data, for reuse)
 *   preview-leaderboard.html                (same mock-Bootstrap shell as
 *                                             preview.html, filled with it)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const inputPath =
  process.argv[2] ??
  path.resolve(
    REPO_ROOT,
    "../ranking/site/data/leaderboard.json"
  );

const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const players = raw.leaderboard;

function parseDdMmYyyy(d) {
  const [day, month, year] = d.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}
function toIso(d) {
  return parseDdMmYyyy(d).toISOString().slice(0, 10);
}

// --- Leaderboard: rank by eloRating ------------------------------------
const ranked = [...players].sort((a, b) => b.eloRating - a.eloRating);

const rankings = ranked.map((p, i) => {
  const h = p.history;
  // Not a real previous-rank delta (we don't have historical snapshots) —
  // approximated from the player's elo swing in their last match, just so
  // the trend arrows have something to show in this demo.
  const change =
    h.length >= 2
      ? Math.round((h[h.length - 1].eloRating - h[h.length - 2].eloRating) / 10)
      : 0;
  return {
    rank: i + 1,
    name: p.participantId,
    points: p.eloRating,
    change,
    wins: p.wins,
    ties: p.ties,
    losses: p.losses,
    lastPlayedAt: h.length > 0 ? toIso(h[h.length - 1].date) : undefined,
  };
});

const topRankings = rankings.slice(0, 10);
const podium = rankings.slice(0, 3);

// --- Points chart: top player's elo over time, one point per active day -
const top = ranked[0];
const byDay = new Map();
for (const match of top.history) {
  byDay.set(toIso(match.date), match.eloRating);
}
const pointsChart = [...byDay.entries()]
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([date, total], i, arr) => ({
    date,
    total,
    change: i === 0 ? 0 : total - arr[i - 1][1],
  }));

const pointsBadge = { name: top.participantId, total: top.eloRating };

// --- Streak: longest/current *winning* streak (not daily engagement — -
// padel is played sporadically, so calendar-day streaks would all be
// length 1; a win streak is the meaningful equivalent for this data).
function winStreaks(history) {
  const runs = [];
  let current = null;
  for (const match of history) {
    if (match.outcome === "win") {
      if (!current) current = { start: match.date, end: match.date, length: 1 };
      else {
        current.end = match.date;
        current.length += 1;
      }
    } else if (current) {
      runs.push(current);
      current = null;
    }
  }
  if (current) runs.push(current);
  return runs;
}

const runs = winStreaks(top.history);
const longestRun = runs.reduce(
  (best, r) => (r.length > (best?.length ?? 0) ? r : best),
  null
);
const lastMatch = top.history[top.history.length - 1];
const trailingRun =
  lastMatch?.outcome === "win" ? runs[runs.length - 1] : null;

const streakBadge = {
  length: trailingRun?.length ?? 0,
  frequency: "weekly",
};

const streakCard = {
  currentStreak: trailingRun?.length ?? 0,
  longestStreak: longestRun?.length ?? 0,
  total: top.wins,
  periods: runs.map((r) => ({ start: toIso(r.start), end: toIso(r.end) })),
};

// --- Milestones: thresholds on the top player's real wins/matches -------
function achievedAtNthWin(history, n) {
  let count = 0;
  for (const match of history) {
    if (match.outcome === "win") {
      count += 1;
      if (count === n) return toIso(match.date);
    }
  }
  return null;
}

const milestoneDefs = [
  { id: "first-match", name: "Primer partido jugado", n: 1, of: "matches" },
  { id: "ten-wins", name: "10 victorias", n: 10, of: "wins" },
  { id: "thirty-wins", name: "30 victorias", n: 30, of: "wins" },
];

const milestones = milestoneDefs.map((def) => {
  if (def.of === "matches") {
    const achieved = top.matchesPlayed >= def.n;
    return {
      id: def.id,
      name: def.name,
      trigger: "metric",
      progress: Math.min(100, Math.round((top.matchesPlayed / def.n) * 100)),
      achievedAt: achieved ? toIso(top.history[0].date) : null,
    };
  }
  return {
    id: def.id,
    name: def.name,
    trigger: "metric",
    progress: Math.min(100, Math.round((top.wins / def.n) * 100)),
    achievedAt: achievedAtNthWin(top.history, def.n),
  };
});

const milestoneBadge = milestones[1]; // "10 victorias"

const result = {
  source: inputPath,
  fetchedAt: raw.fetchedAt,
  topPlayer: top.participantId,
  widgets: {
    "leaderboard-rankings": topRankings,
    "leaderboard-podium": podium,
    "points-badge": pointsBadge,
    "points-chart": pointsChart,
    "streak-badge": streakBadge,
    "streak-card": streakCard,
    "milestone-badge": milestoneBadge,
    "milestone-grid": milestones,
  },
};

const outDir = path.resolve(REPO_ROOT, "scripts/output");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "leaderboard-demo.json"),
  JSON.stringify(result, null, 2)
);

function widgetBlock(component, id, data) {
  return `<div class="trophy-widget" data-component="${component}" data-source="${id}"></div>
<pre class="trophy-data" id="${id}" style="display: none">
${JSON.stringify(data)}
</pre>`;
}

const html = `<!doctype html>
<!-- Generated by scripts/leaderboard-demo.mjs from real data (${inputPath}).
     Top player: ${top.participantId}. Run \`npm run build:widget\` first. -->
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>trophywiki — preview (datos reales)</title>
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
    />
  </head>
  <body>
    <nav class="navbar navbar-expand bg-body-tertiary border-bottom mb-4">
      <div class="container">
        <span class="navbar-brand">Padel Wiki — ranking real (Tweeki mock)</span>
      </div>
    </nav>

    <div class="container">
      <h2>Leaderboard (top 10 por Elo)</h2>
      <div class="d-flex flex-wrap gap-4 mb-4">
        ${widgetBlock("leaderboard-rankings", "rankings-1", topRankings)}
        ${widgetBlock("leaderboard-podium", "podium-1", podium)}
      </div>

      <h2>Points — ${top.participantId}</h2>
      <div class="d-flex flex-wrap gap-4 mb-4">
        ${widgetBlock("points-badge", "points-badge-1", pointsBadge)}
        <div style="width: 480px">
          ${widgetBlock("points-chart", "points-chart-1", pointsChart)}
        </div>
      </div>

      <h2>Streaks — ${top.participantId} (racha de victorias)</h2>
      <div class="d-flex flex-wrap gap-4 mb-4">
        ${widgetBlock("streak-badge", "streak-badge-1", streakBadge)}
        ${widgetBlock("streak-card", "streak-card-1", streakCard)}
      </div>

      <h2>Milestones — ${top.participantId}</h2>
      <div class="d-flex flex-wrap gap-4 mb-4">
        ${widgetBlock("milestone-badge", "milestone-badge-1", milestoneBadge)}
        <div style="width: 480px">
          ${widgetBlock("milestone-grid", "milestone-grid-1", milestones)}
        </div>
      </div>
    </div>

    <script src="./dist/trophy-wiki.iife.js"></script>
    <script>
      window.TrophyWiki.init(document)
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.resolve(REPO_ROOT, "preview-leaderboard.html"), html);

console.log(`Top player: ${top.participantId} (Elo ${top.eloRating})`);
console.log(`Wrote scripts/output/leaderboard-demo.json`);
console.log(`Wrote preview-leaderboard.html`);
