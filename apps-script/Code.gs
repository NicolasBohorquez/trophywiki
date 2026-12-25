/**
 * Reads a "round robin" results sheet (League Name / Season / Category /
 * Number of Teams + a STANDINGS table driven by RANK.EQ formulas, see this
 * sheet's own cells) and publishes the category's page to the MediaWiki
 * wiki, via Padelogos' bot account. No groups, no knockout bracket here —
 * this sheet is a flat round robin, so the published page only has an
 * Organización section and a Ranking table (leaderboard-rankings widget),
 * same wikitext convention as trophywiki/scripts/league-status-page.mjs but
 * without the Fase de grupos / Fase eliminatoria sections that template
 * uses for psi_abm's synthetic (grouped + knockout) categories.
 *
 * Setup (one time):
 *   1. Extensions > Apps Script, paste this file as Code.gs, save.
 *   2. Run `setupBotCredentials` once (prompts for the bot username/password
 *      and stores them in this script's Script Properties - NOT in a sheet
 *      cell, so they aren't visible to anyone who can merely view the
 *      sheet). Authorize the script when prompted (needs permission to call
 *      an external URL and show dialogs).
 *   3. Reload the sheet - a "Padelogos" menu appears.
 *
 * Usage: Padelogos menu > "Probar sin publicar" (dry-run, no save) or
 * "Publicar en la wiki" (real edit, bot-flagged).
 */

const WIKI_API_URL = 'https://padel.miraheze.org/w/api.php';

// --- Sheet layout (see the "8 Team Round Robin" template this is bound to) ---
const CELL_LEAGUE_NAME = 'F7';
const CELL_SEASON = 'F8';
const CELL_CATEGORY = 'F9';
const CELL_N_TEAMS = 'F10';
const CELL_WIN_POINTS = 'I15';
const CELL_DRAW_POINTS = 'I16';
// STANDINGS table: rank, team name, wins, losses, draws, total points.
const RANGE_STANDINGS = 'C21:H28';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Padelogos')
    .addItem('Probar sin publicar (dry-run)', 'dryRunPublish')
    .addItem('Publicar en la wiki', 'publishToWiki')
    .addSeparator()
    .addItem('Configurar credenciales del bot', 'setupBotCredentials')
    .addToUi();
}

function setupBotCredentials() {
  const ui = SpreadsheetApp.getUi();
  const userResp = ui.prompt('Usuario del bot', 'Ej. Padelogos@trophywiki-bot', ui.ButtonSet.OK_CANCEL);
  if (userResp.getSelectedButton() !== ui.Button.OK) return;
  const passResp = ui.prompt('Contraseña del bot', '(se guarda en las propiedades del script, no en la hoja)', ui.ButtonSet.OK_CANCEL);
  if (passResp.getSelectedButton() !== ui.Button.OK) return;

  PropertiesService.getScriptProperties().setProperties({
    MW_BOT_USERNAME: userResp.getResponseText().trim(),
    MW_BOT_PASSWORD: passResp.getResponseText().trim(),
  });
  ui.alert('Credenciales guardadas. No quedan visibles en ninguna celda de la hoja.');
}

function dryRunPublish() {
  const data = readLeagueData_();
  const title = subpageTitle_(data);
  const wikitext = categoryWikitext_(data);

  login_();
  const res = mwApiPost_({ action: 'parse', title, text: wikitext, prop: 'text', disablelimitreport: '1' });
  if (res.error) {
    SpreadsheetApp.getUi().alert('Error al parsear: ' + JSON.stringify(res.error));
    return;
  }
  const html = res.parse.text['*'];
  const errorCount = (html.match(/class="error"/g) || []).length;
  SpreadsheetApp.getUi().alert(
    'Dry-run OK para "' + title + '".\n' +
    'HTML generado: ' + html.length + ' caracteres.\n' +
    'Errores detectados: ' + errorCount + '\n\n' +
    '(No se guardó nada - esto solo valida el wikitext contra la wiki real.)'
  );
}

function publishToWiki() {
  const data = readLeagueData_();
  const title = subpageTitle_(data);
  const wikitext = categoryWikitext_(data);

  const ui = SpreadsheetApp.getUi();
  const confirm = ui.alert('Publicar en la wiki', 'Esto va a editar la página "' + title + '" en padel.miraheze.org. ¿Continuar?', ui.ButtonSet.YES_NO);
  if (confirm !== ui.Button.YES) return;

  login_();
  const token = csrfToken_();
  const res = mwApiPost_({
    action: 'edit',
    title,
    text: wikitext,
    summary: 'Actualización automática desde la hoja de resultados (Google Apps Script)',
    bot: '1',
    token,
  });
  if (res.error) {
    ui.alert('Error al publicar: ' + JSON.stringify(res.error));
    return;
  }
  ui.alert('Publicado: "' + title + '", revisión ' + res.edit.newrevid + '.');
}

// --- Reading the sheet -----------------------------------------------------

function readLeagueData_() {
  const sheet = SpreadsheetApp.getActiveSheet();
  const leagueName = sheet.getRange(CELL_LEAGUE_NAME).getValue().toString().trim();
  const season = sheet.getRange(CELL_SEASON).getValue().toString().trim();
  const category = sheet.getRange(CELL_CATEGORY).getValue().toString().trim();
  const nTeams = sheet.getRange(CELL_N_TEAMS).getValue();
  const winPoints = sheet.getRange(CELL_WIN_POINTS).getValue();
  const drawPoints = sheet.getRange(CELL_DRAW_POINTS).getValue();

  if (!leagueName || !season || !category) {
    throw new Error('Completa League Name, Season y Category antes de publicar.');
  }

  const standingsRows = sheet.getRange(RANGE_STANDINGS).getValues();
  const standings = standingsRows
    .map(function (row) {
      return {
        rank: row[0],
        name: row[1],
        wins: row[2],
        losses: row[3],
        ties: row[4],
        points: row[5],
      };
    })
    .filter(function (row) { return row.name; })
    .sort(function (a, b) { return a.rank - b.rank; });

  return { leagueName, season, category, nTeams, winPoints, drawPoints, standings };
}

function subpageTitle_(data) {
  return data.leagueName + '/' + data.season + '/' + data.category;
}

function slug_(text) {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// --- Wikitext generation (same widget convention as league-status-page.mjs) -

function widgetBlock_(component, id, data) {
  return '<div class="trophy-widget" data-component="' + component + '" data-source="' + id + '"></div>\n' +
    '<pre class="trophy-data" id="' + id + '" style="display: none">\n' + JSON.stringify(data) + '\n</pre>';
}

function organizationText_(data) {
  return data.category + ' juega un todos contra todos (\'\'round robin\'\') entre sus ' + data.nTeams +
    ' parejas: cada partido ganado otorga ' + data.winPoints + ' puntos y cada empate ' + data.drawPoints +
    ' punto(s). Las parejas empatadas en puntos comparten posición en la tabla (como la función \'\'RANK()\'\' de SQL).';
}

function categoryWikitext_(data) {
  const id = slug_(data.category) + '-overall';
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

  return "''Categoría de la [[" + data.leagueName + '|' + data.leagueName + ' ' + data.season + "]]. " +
    'Actualizado el ' + today + " desde la hoja de resultados.''\n\n" +
    '=== Organización ===\n' + organizationText_(data) + '\n\n' +
    '=== Ranking ===\n' + widgetBlock_('leaderboard-rankings', id, data.standings) + '\n';
}

// --- MediaWiki API client (cookie jar ported from trophywiki's Node bot scripts) -

const _cookies = {};

function _storeCookies(response) {
  let raw = response.getAllHeaders()['Set-Cookie'];
  if (!raw) return;
  if (!Array.isArray(raw)) raw = [raw];
  raw.forEach(function (entry) {
    const pair = entry.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > -1) _cookies[pair.slice(0, eq)] = pair.slice(eq + 1);
  });
}

function _cookieHeader() {
  return Object.keys(_cookies).map(function (k) { return k + '=' + _cookies[k]; }).join('; ');
}

function mwApiGet_(params) {
  params.format = 'json';
  const query = Object.keys(params).map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
  }).join('&');
  const response = UrlFetchApp.fetch(WIKI_API_URL + '?' + query, {
    method: 'get',
    headers: { Cookie: _cookieHeader() },
    muteHttpExceptions: true,
  });
  _storeCookies(response);
  return JSON.parse(response.getContentText());
}

function mwApiPost_(params) {
  params.format = 'json';
  const response = UrlFetchApp.fetch(WIKI_API_URL, {
    method: 'post',
    payload: params,
    headers: { Cookie: _cookieHeader() },
    muteHttpExceptions: true,
  });
  _storeCookies(response);
  return JSON.parse(response.getContentText());
}

function login_() {
  const props = PropertiesService.getScriptProperties();
  const username = props.getProperty('MW_BOT_USERNAME');
  const password = props.getProperty('MW_BOT_PASSWORD');
  if (!username || !password) {
    throw new Error('Faltan credenciales del bot - corre "Configurar credenciales del bot" primero.');
  }

  const tokenRes = mwApiGet_({ action: 'query', meta: 'tokens', type: 'login' });
  const loginToken = tokenRes.query.tokens.logintoken;
  const loginRes = mwApiPost_({ action: 'login', lgname: username, lgpassword: password, lgtoken: loginToken });
  if (!loginRes.login || loginRes.login.result !== 'Success') {
    throw new Error('Login fallido: ' + JSON.stringify(loginRes.login || loginRes));
  }
}

function csrfToken_() {
  const res = mwApiGet_({ action: 'query', meta: 'tokens', type: 'csrf' });
  return res.query.tokens.csrftoken;
}
