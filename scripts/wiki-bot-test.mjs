#!/usr/bin/env node
/**
 * Minimal test script: logs into the wiki with a Bot Password and creates/
 * edits one page via the MediaWiki action API. No dependencies beyond
 * Node's built-in fetch — this is a one-off proof that automated writes
 * work end-to-end before building a real pipeline around it.
 *
 * Setup: see README.md's "Automating page writes" section for how to
 * create a Bot Password. Then run:
 *
 *   MW_API_URL="https://padel.miraheze.org/w/api.php" \
 *   MW_BOT_USERNAME="YourUsername@trophywiki-bot" \
 *   MW_BOT_PASSWORD="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
 *   node scripts/wiki-bot-test.mjs
 *
 * Optional: MW_TEST_PAGE_TITLE (defaults to a sandbox subpage under the
 * bot's own user page, so it never touches real wiki content).
 */

const API_URL = requireEnv("MW_API_URL");
const BOT_USERNAME = requireEnv("MW_BOT_USERNAME");
const BOT_PASSWORD = requireEnv("MW_BOT_PASSWORD");

const baseUsername = BOT_USERNAME.split("@")[0];
const PAGE_TITLE =
  process.env.MW_TEST_PAGE_TITLE ?? `User:${baseUsername}/TrophyWikiBotTest`;

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required env var ${name}`);
    process.exit(1);
  }
  return value;
}

/** Tiny cookie jar: native fetch doesn't persist cookies across requests. */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  store(response) {
    for (const raw of response.headers.getSetCookie?.() ?? []) {
      const [pair] = raw.split(";");
      const eq = pair.indexOf("=");
      if (eq > -1) this.cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
    }
  }
  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

const jar = new CookieJar();

async function apiGet(params) {
  const url = new URL(API_URL);
  url.search = new URLSearchParams({ format: "json", ...params }).toString();
  const res = await fetch(url, { headers: { Cookie: jar.header() } });
  jar.store(res);
  return res.json();
}

async function apiPost(params) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: jar.header(),
    },
    body: new URLSearchParams({ format: "json", ...params }),
  });
  jar.store(res);
  return res.json();
}

async function login() {
  const tokenRes = await apiGet({ action: "query", meta: "tokens", type: "login" });
  const loginToken = tokenRes.query.tokens.logintoken;

  const loginRes = await apiPost({
    action: "login",
    lgname: BOT_USERNAME,
    lgpassword: BOT_PASSWORD,
    lgtoken: loginToken,
  });

  if (loginRes.login?.result !== "Success") {
    throw new Error(`Login failed: ${JSON.stringify(loginRes.login ?? loginRes)}`);
  }
  console.log(`Logged in as ${loginRes.login.lgusername}`);
}

async function getCsrfToken() {
  const res = await apiGet({ action: "query", meta: "tokens", type: "csrf" });
  return res.query.tokens.csrftoken;
}

async function editPage(title, text, summary) {
  const token = await getCsrfToken();
  const res = await apiPost({
    action: "edit",
    title,
    text,
    summary,
    bot: "1",
    token,
  });
  if (res.error) {
    throw new Error(`Edit failed: ${JSON.stringify(res.error)}`);
  }
  return res.edit;
}

const testPageContent = `This page was created automatically by scripts/wiki-bot-test.mjs
in the trophywiki repo, as a proof that automated page writes work.

== Example Trophy widget ==
<div class="trophy-widget" data-component="streak-badge" data-source="bot-test-streak"></div>
<pre class="trophy-data" id="bot-test-streak" style="display:none">
{ "length": 3, "frequency": "weekly" }
</pre>
`;

try {
  await login();
  const result = await editPage(
    PAGE_TITLE,
    testPageContent,
    "Automated test edit (trophywiki bot script)"
  );
  console.log("Edit result:", result);
  console.log(`Page: ${API_URL.replace(/w\/api\.php$/, "")}index.php?title=${encodeURIComponent(PAGE_TITLE)}`);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
