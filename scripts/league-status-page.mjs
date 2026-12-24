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

// Spanish round names, Wikipedia-style, nearest-first (final last).
const ROUND_NAMES = ["Final", "Semifinales", "Cuartos de final", "Octavos de final"];

function roundLabel(numRounds, roundIndex) {
  const fromEnd = numRounds - 1 - roundIndex;
  return ROUND_NAMES[fromEnd] ?? `Ronda ${roundIndex + 1}`;
}

/**
 * True bracket tree via [[Módulo:RoundN]] (imported from es.wikipedia.org —
 * same module that renders the knockout-stage diagrams on e.g. the World
 * Cup articles). Only handles a clean power-of-two bracket: RoundN assigns
 * matches to fixed tree positions by their order in the match list, and a
 * bye (an odd entrant count advancing a pair without a match) would shift
 * every later match into the wrong slot — rather than get that placement
 * wrong, byes fall back to the plain list below.
 */
function roundNBracket(division, knockout) {
  const numRounds = knockout.rounds.length;
  const roundParams = knockout.rounds
    .map((_, i) => `|RD${i + 1}=${roundLabel(numRounds, i)}`)
    .join("\n");
  const matches = knockout.rounds
    .flatMap((round) =>
      round.map(
        (m) => `|${m.date ?? ""}|${m.a}|${m.scoreA}|${m.b}|${m.scoreB}`
      )
    )
    .join("\n");

  return `{{#invoke:RoundN|main|columns=${numRounds}|bold_winner=high|widescore=yes
${roundParams}
${matches}
}}`;
}

function bracketWikitextFallback(knockout) {
  const lines = [];
  knockout.rounds.forEach((round, i) => {
    lines.push(`'''${roundLabel(knockout.rounds.length, i)}'''`);
    for (const m of round) {
      lines.push(`* ${m.a} ${m.scoreA} — ${m.scoreB} ${m.b} → ganador: '''${m.winner}'''`);
    }
  });
  return lines.join("\n");
}

/** True for `run_seeded_byes_knockout`'s fixed shape (2 QF, 2 SF, 1 final —
 * see psi_abm/scripts/simulate_league.py): the only `hasBye` bracket this
 * repo currently produces that still has a known, paddable tree shape. */
function isSeededByesShape(knockout) {
  return (
    knockout.rounds.length === 3 &&
    knockout.rounds[0].length === 2 &&
    knockout.rounds[1].length === 2 &&
    knockout.rounds[2].length === 1
  );
}

const BYE_LABEL = "''(bye)''";
function byeMatch(date, name) {
  return { date, a: name, scoreA: 1, b: BYE_LABEL, scoreB: 0 };
}

/**
 * Pads `run_seeded_byes_knockout`'s 2-QF/2-SF/1-final bracket into the
 * clean 8-slot tree RoundN expects, by reconstructing the two byes
 * (group winners a1/b1, read off who each semifinal's first team is) as
 * explicit vs-bye matches in the quarterfinal round. RoundN assigns
 * matches to tree slots in list order, so the bye matches must sit next
 * to the *other* quarterfinal in the pairing each semifinal reflects:
 * sf1 (a1 vs qf2-winner) sits next to qf2, sf2 (b1 vs qf1-winner) next to qf1.
 */
function seededByesRoundNBracket(division, knockout) {
  const [qf1, qf2] = knockout.rounds[0];
  const [sf1, sf2] = knockout.rounds[1];
  const [final] = knockout.rounds[2];
  const a1Name = sf1.a;
  const b1Name = sf2.a;

  const padded = {
    rounds: [
      [byeMatch(qf1.date, a1Name), qf2, qf1, byeMatch(qf2.date, b1Name)],
      [sf1, sf2],
      [final],
    ],
  };
  return roundNBracket(division, padded);
}

function bracketWikitext(division, knockout) {
  if (knockout.rounds.length === 0) {
    return `Solo hay un grupo en esta categoría, así que su ganador es directamente el campeón — no hace falta fase eliminatoria.`;
  }
  if (knockout.hasBye && isSeededByesShape(knockout)) {
    return seededByesRoundNBracket(division, knockout);
  }
  if (knockout.hasBye) {
    return bracketWikitextFallback(knockout);
  }
  return roundNBracket(division, knockout);
}

function championMilestoneId(division) {
  return slug("champion", division.name);
}

/** Matches the filename scripts/ranking-poster.mjs's uploads use. */
function posterFileName(division) {
  return `Ranking-${slug(division.name)}.png`;
}

/** Short prose explaining the category's format, modeled after Wikipedia's
 * World Cup articles' "Organización" sections: group count/size, scoring,
 * how advancement to the knockout stage works, and the tiebreak rule. */
function organizationText(division) {
  const sizes = division.groups.map((g) => g.standings.length);
  const nPairs = sizes.reduce((a, b) => a + b, 0);
  const groupsDesc =
    division.groups.length === 1
      ? `un único grupo de ${sizes[0]} parejas`
      : `${division.groups.length} grupos (${sizes.join(", ")} parejas respectivamente)`;
  const advance =
    division.groups.length > 1
      ? "El ganador de cada grupo avanza a la fase eliminatoria, que define al campeón de la categoría."
      : "El ganador del grupo es directamente el campeón de la categoría — con un solo grupo no hace falta fase eliminatoria.";

  return (
    `${division.name} reúne ${nPairs} parejas distribuidas en ${groupsDesc}. ` +
    `Dentro de cada grupo se juega todos contra todos (''round robin''): cada partido ganado otorga 2 puntos ` +
    `y cada empate 1 punto. ${advance} Las parejas empatadas en puntos comparten posición en la tabla ` +
    `(como la función ''RANK()''); el orden de desempate visual usa la diferencia de juegos.`
  );
}

/**
 * Merges every group's standings into one division-wide table. Groups can
 * differ in size (4 vs 6 pairs -> 3 vs 5 matches each), so raw win count
 * isn't a fair cross-group ranking — sorted by win rate first (comparable
 * regardless of matches played), points as the tiebreak. `rank` is
 * reassigned for this combined order (each row's original per-group rank
 * is discarded here).
 */
function combinedStandings(division) {
  const rows = division.groups.flatMap((g) => g.standings);
  rows.sort((a, b) => {
    const playedA = a.wins + a.ties + a.losses;
    const playedB = b.wins + b.ties + b.losses;
    const rateA = playedA > 0 ? a.wins / playedA : 0;
    const rateB = playedB > 0 ? b.wins / playedB : 0;
    return rateB - rateA || b.points - a.points || b.wins - a.wins;
  });
  return rows.map((row, i) => ({ ...row, rank: i + 1 }));
}

const divisionSections = league.divisions.map((division) => {
  const groupBlocks = division.groups
    .map((group) => {
      const id = slug(division.name, group.name);
      const positionId = slug(division.name, group.name, "pos");
      const positionBlock = group.positionSeries
        ? `\n\n${widgetBlock("group-position-chart", positionId, group.positionSeries)}`
        : "";
      return `==== ${group.name} ====\n${widgetBlock("leaderboard-rankings", id, group.standings)}${positionBlock}`;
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

=== Organización ===
${organizationText(division)}

=== Ranking ===
[[Archivo:${posterFileName(division)}|thumb|center|320px|Ranking general de ${division.name}, listo para compartir]]

${widgetBlock("leaderboard-rankings", slug(division.name, "overall"), combinedStandings(division))}

=== Fase de grupos ===

${groupBlocks}

=== Fase eliminatoria ===
${bracketWikitext(division, division.knockout)}

${champion ? `🏆 '''Campeón de ${division.name}:''' ${champion}\n\n${championMilestone}` : ""}`;
});

const wikitext = `🎾 '''Liga Padelogos ${league.leagueName}''' — ¡que empiecen los partidos! Estado generado
automáticamente desde una simulación (''scripts/simulate_league.py'' en psi_abm +
''scripts/league-status-page.mjs'' en trophywiki). ${league.nParticipants} participantes,
${league.nPairs} parejas, ${league.divisions.length} categorías. Datos desde ${league.startDate}.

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
        const id = slug(division.name, group.name, "preview");
        const positionId = slug(division.name, group.name, "pos-preview");
        const positionBlock = group.positionSeries
          ? `\n${widgetBlock("group-position-chart", positionId, group.positionSeries)}`
          : "";
        return `<h4>${group.name}</h4>\n${widgetBlock("leaderboard-rankings", id, group.standings)}${positionBlock}`;
      })
      .join("\n");
    const champion = division.knockout.champion;

    return `<h2>${division.name}</h2>
<h3>Organización</h3>
<p>${organizationText(division)}</p>
<h3>Ranking</h3>
<img src="./scripts/output/posters/categoria-${slug(division.name)}.png" alt="Ranking ${division.name}" style="max-width:320px;display:block;margin:0 auto 1rem" />
${widgetBlock("leaderboard-rankings", slug(division.name, "overall-preview"), combinedStandings(division))}
<h3>Fase de grupos</h3>
${groupBlocks}
<h3>Fase eliminatoria</h3>
${champion ? `<p>🏆 Campeón: <strong>${champion}</strong></p>` : ""}`;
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
        <span class="navbar-brand">🎾 Liga Padelogos ${league.leagueName} (Tweeki mock)</span>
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
