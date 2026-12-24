#!/usr/bin/env node
/**
 * Template generator for a league status wiki page. Reads the JSON that
 * ../psi_abm/scripts/simulate_league.py produces (participants -> pairs ->
 * divisions -> groups, round-robin standings + a knockout bracket per
 * division) and turns it into one wikitext page: a leaderboard-rankings
 * widget per group, plus a plain-wikitext knockout bracket and a
 * milestone-badge for each division's champion.
 *
 * This *is* the "league status page template" — the structure is fixed,
 * the content comes from whatever league.json you point it at, so a new
 * simulation run (or real results, once there are any) just means
 * re-running this script, not re-designing the page.
 *
 * Usage:
 *   node scripts/league-status-page.mjs [path/to/league.json]
 * Outputs:
 *   scripts/output/league-status.wikitext   (ready to paste or push)
 *   preview-league.html                      (local visual check)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const inputPath =
  process.argv[2] ??
  path.resolve(REPO_ROOT, "../../psi_abm/runs/league/league.json");

const league = JSON.parse(fs.readFileSync(inputPath, "utf8"));

function slug(...parts) {
  return parts
    .join("-")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function widgetBlock(component, id, data) {
  return `<div class="trophy-widget" data-component="${component}" data-source="${id}"></div>\n<pre class="trophy-data" id="${id}" style="display: none">\n${JSON.stringify(data)}\n</pre>`;
}

function bracketWikitext(division, knockout) {
  if (knockout.rounds.length === 0) {
    return `Solo hay un grupo en esta categoría, así que su ganador es directamente el campeón — no hace falta fase eliminatoria.`;
  }
  const lines = [];
  knockout.rounds.forEach((round, i) => {
    const isFinal = i === knockout.rounds.length - 1;
    lines.push(`'''${isFinal ? "Final" : `Ronda ${i + 1}`}'''`);
    for (const m of round) {
      lines.push(`* ${m.a} ${m.scoreA} — ${m.scoreB} ${m.b} → ganador: '''${m.winner}'''`);
    }
  });
  return lines.join("\n");
}

function championMilestoneId(division) {
  return slug("champion", division.category);
}

const divisionSections = league.divisions.map((division) => {
  const groupBlocks = division.groups
    .map((group) => {
      const id = slug(division.category, group.name);
      const positionId = slug(division.category, group.name, "pos");
      const positionBlock = group.positionSeries
        ? `\n\n${widgetBlock("group-position-chart", positionId, group.positionSeries)}`
        : "";
      return `=== ${group.name} ===\n${widgetBlock("leaderboard-rankings", id, group.standings)}${positionBlock}`;
    })
    .join("\n\n");

  const champion = division.knockout.champion;
  const championId = championMilestoneId(division);
  const lastMatchday = division.groups
    .flatMap((g) => g.standings.map((s) => s.lastPlayedAt))
    .filter(Boolean)
    .sort()
    .at(-1);

  const championMilestone = champion
    ? widgetBlock("milestone-badge", championId, {
        id: championId,
        name: `Campeón ${division.name}`,
        trigger: "metric",
        progress: 100,
        achievedAt: lastMatchday ?? null,
      })
    : "";

  return `== ${division.name} ==

${groupBlocks}

==== Fase eliminatoria ====
${bracketWikitext(division, division.knockout)}

${champion ? `🏆 '''Campeón de ${division.name}:''' ${champion}\n\n${championMilestone}` : ""}`;
});

const wikitext = `Estado de la Liga Padelogos, generado automáticamente desde una simulación
(''scripts/simulate_league.py'' en psi_abm + ''scripts/league-status-page.mjs''
en trophywiki). ${league.nParticipants} participantes, ${league.nPairs} parejas,
${league.divisions.length} categorías. Datos desde ${league.startDate}.

${divisionSections.join("\n\n")}
`;

const outDir = path.resolve(REPO_ROOT, "scripts/output");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "league-status.wikitext"), wikitext);

// --- Local HTML preview (same mock-Bootstrap shell as preview.html) -----
const previewSections = league.divisions
  .map((division) => {
    const groupBlocks = division.groups
      .map((group) => {
        const id = slug(division.category, group.name, "preview");
        const positionId = slug(division.category, group.name, "pos-preview");
        const positionBlock = group.positionSeries
          ? `\n${widgetBlock("group-position-chart", positionId, group.positionSeries)}`
          : "";
        return `<h3>${group.name}</h3>\n${widgetBlock("leaderboard-rankings", id, group.standings)}${positionBlock}`;
      })
      .join("\n");
    const champion = division.knockout.champion;
    return `<h2>${division.name}</h2>\n${groupBlocks}\n${
      champion ? `<p>🏆 Campeón: <strong>${champion}</strong></p>` : ""
    }`;
  })
  .join("\n");

const html = `<!doctype html>
<!-- Generated by scripts/league-status-page.mjs from ${inputPath}.
     Run \`npm run build:widget\` first. -->
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>trophywiki — liga (preview)</title>
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
    />
  </head>
  <body>
    <nav class="navbar navbar-expand bg-body-tertiary border-bottom mb-4">
      <div class="container">
        <span class="navbar-brand">Liga Padelogos (Tweeki mock)</span>
      </div>
    </nav>
    <div class="container">
      ${previewSections}
    </div>
    <script src="./dist/trophy-wiki.iife.js"></script>
    <script>
      window.TrophyWiki.init(document)
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.resolve(REPO_ROOT, "preview-league.html"), html);

console.log(`${league.divisions.length} divisions, ${league.nPairs} pairs`);
console.log("Wrote scripts/output/league-status.wikitext");
console.log("Wrote preview-league.html");
