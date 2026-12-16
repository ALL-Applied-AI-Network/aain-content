// What Ben asked of the public pages (his notes of Dec 15 2026, section A, plus B3 and B4 wherever the site or the
// legal pages state them). Static checks on the HTML, CSS and TS sources, so they run without a browser or a build:
//
//   node --import tsx --test scripts/test-site-pages.mjs        (npm run test:site; also part of npm run validate)
//
// R4_ROOT=<a checkout> runs the same checks against another copy of the repository (used to show each one fails
// on the code before the change).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.env.R4_ROOT ? resolve(process.env.R4_ROOT) : resolve(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const read = (rel) => readFileSync(join(root, rel), "utf8");
const has = (rel) => existsSync(join(root, rel));
const pages = readdirSync(site).filter((f) => f.endsWith(".html")).sort();
const navOf = (html) => /<nav class="nav"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
const footerOf = (html) => /<footer class="footer">[\s\S]*?<\/footer>/.exec(html)?.[0] ?? "";
/** The visible words of a piece of HTML, entities decoded enough for these checks. */
const words = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&rsquo;|&#39;|’/g, "'")
    .replace(/&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
/** One element by id, through its closing tag (the first closing tag of its kind after the last opening one). */
function section(html, id) {
  const open = new RegExp(`<(section|div|nav|aside|header)\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!open) return "";
  const tag = open[1];
  let depth = 0;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = open.index;
  for (let m; (m = re.exec(html)); ) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(open.index, m.index + m[0].length);
  }
  return html.slice(open.index);
}
const navPages = pages.filter((p) => read(`site/${p}`).includes('class="nav__cta"'));

/* ───────────────────────────── A1 · Sign Up ───────────────────────────── */

test("A1: every header has one button, Sign Up, and no separate Sign in or Find a Chapter", () => {
  assert.ok(navPages.length >= 25, `expected the reader and legal pages to carry the header, found ${navPages.length}`);
  for (const page of navPages) {
    const nav = navOf(read(`site/${page}`));
    const cta = /<div class="nav__cta">([\s\S]*?)<\/div>/.exec(nav)?.[1] ?? "";
    const buttons = cta.match(/<(a|button)\b/g) ?? [];
    assert.equal(buttons.length, 1, `${page}: the header should have exactly one button`);
    assert.match(cta, /<a [^>]*class="nav__cta-btn"[^>]*\bdata-signup\b[^>]*>Sign Up<\/a>/, `${page}: the button reads Sign Up and opens the chooser`);
    assert.doesNotMatch(nav, /Find a Chapter/, `${page}: Find a Chapter left the header`);
    assert.doesNotMatch(nav, />Sign in</i, `${page}: the separate Sign in link left the header`);
  }
});

test("A1: the legal page generator writes the same header", () => {
  const gen = read("scripts/build-legal-pages.mjs");
  const nav = /const NAV = `([\s\S]*?)`;/.exec(gen)?.[1] ?? "";
  assert.match(nav, /class="nav__cta-btn" data-signup[^>]*>Sign Up<\/a>/);
  assert.doesNotMatch(nav, /Find a Chapter|>Sign in</);
});

test("A1: the chooser's two doors, each with its own sign-in", async () => {
  const { SIGN_UP_CHOICES } = await import(pathToFileURL(join(site, "ts/sign-up-choices.ts")).href);
  assert.deepEqual(
    SIGN_UP_CHOICES.map((c) => [c.who, c.signUp, c.signIn]),
    [
      ["I’m a student or chapter officer", "https://dashboard.all-ai-network.org/sign-up", "https://dashboard.all-ai-network.org/sign-in"],
      ["I’m with a company or organization", "https://sponsors.all-ai-network.org/sign-up", "https://sponsors.all-ai-network.org/sign-in"],
    ],
  );
  for (const c of SIGN_UP_CHOICES) assert.ok(has(c.mark.replace(/^\.\//, "")), `${c.mark} is in the repository's public/`);
  const ui = read("site/ts/sign-up.ts");
  assert.match(ui, /Already have an account\? /, "each door says Already have an account? Sign in");
  assert.match(read("site/vite.config.ts"), /src="\.\/ts\/sign-up\.ts"/, "the build adds the chooser to every page with the header");
});

test("A1: Find a Chapter stays reachable from every page's footer", () => {
  for (const page of navPages) {
    const footer = footerOf(read(`site/${page}`));
    if (!footer) continue;
    assert.match(footer, /href="(?:\.\/students\.html)?#find">Find a Chapter</, `${page}: the footer keeps Find a Chapter`);
  }
});

/* ───────────────────────────── A7 · the favicon ───────────────────────────── */

test("A7: the tab icon is the brain logo, with PNG and touch icons beside it", () => {
  const svg = read("public/favicon.svg");
  assert.match(svg, /aria-label="ALL Applied AI Network"/);
  assert.match(svg, /aain-fav-site-/, "the round 4 brain favicon (its ids are prefixed aain-fav-site-)");
  for (const file of ["public/favicon-32.png", "public/apple-touch-icon.png", "public/icon-512.png", "public/favicon.ico"]) {
    assert.ok(has(file), `${file} exists`);
  }
  for (const page of pages) {
    const html = read(`site/${page}`);
    assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\.\/public\/favicon\.svg" \/>/, `${page}: SVG icon`);
    assert.match(html, /<link rel="icon" type="image\/png" sizes="32x32" href="\.\/public\/favicon-32\.png" \/>/, `${page}: PNG icon`);
    assert.match(html, /<link rel="apple-touch-icon" href="\.\/public\/apple-touch-icon\.png" \/>/, `${page}: touch icon`);
  }
  assert.match(read("site/vite.config.ts"), /\["CNAME", "robots\.txt", "sitemap\.xml", "favicon\.ico"\]/, "/favicon.ico is copied to the domain root");
});

/* ───────────────────────────── A2, A3 · Supporters: compute providers, then the states ───────────────────────────── */

test("A2: working with a state is a section of the Supporters page, and nothing there leads away to states.html", () => {
  const html = read("site/supporters.html");
  const gov = section(html, "government");
  assert.ok(gov, "the Supporters page has its #government section");
  const text = words(gov);
  assert.match(text, /Real AI Experiences to Your State's Future Innovators/i);
  assert.match(text, /at No Extra Cost/i);
  assert.match(text, /connect technologists to companies, like MKE Tech Hub/);
  assert.match(gov, /href="\.\/talk\.html\?topic=states"/, "its call to action opens the Talk page on the states topic");
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ""), /href="\.\/states\.html/, "no link on the Supporters page sends people to states.html");
  assert.ok(has("site/states.html"), "states.html itself stays live");
});

test("A3: compute providers get a section above the states section, with the dashboard's words", () => {
  const html = read("site/supporters.html");
  const cx = section(html, "compute");
  assert.ok(cx, "the Supporters page has a #compute section");
  assert.ok(html.indexOf('id="compute"') < html.indexOf('id="government"'), "compute comes before the states section");
  const text = words(cx);
  assert.match(text, /Your Compute Could Be the Next One Here\./);
  const steps = [...cx.matchAll(/<p class="su-cx__t">([^<]+)/g)].map((m) => m[1].trim());
  assert.deepEqual(steps, ["Agree to the Basics", "Go Live as Listed", "Earn Reviewed"]);
  assert.match(text, /Listing opens once our provider data agreement is ready\. Tell us now and we'll write when it is\./);
  assert.match(cx, /href="\.\/talk\.html\?topic=compute"/, "its call to action opens the Talk page on the compute topic");
});

test("A2, A3: the Talk page has the states and compute topics those buttons open", () => {
  const ts = read("site/ts/talk.ts");
  const topics = /const TOPICS = \[([^\]]+)\]/.exec(ts)?.[1] ?? "";
  for (const t of ["states", "compute"]) {
    assert.match(topics, new RegExp(`"${t}"`), `TOPICS has ${t}`);
    assert.match(read("site/talk.html"), new RegExp(`<input type="radio" name="topic" value="${t}" />`), `talk.html has a ${t} card`);
    assert.match(ts, new RegExp(`\\n  ${t}: \\{\\n    intent:`), `WORDS has ${t}`);
    assert.match(ts, new RegExp(`\\n  ${t}: "all-ai-network/`), `BOOKING has ${t}`);
  }
});

/* ───────────────────────────── A4 · Companies ───────────────────────────── */

test("A4: the Companies page no longer ends on Bring a problem / Pick how long students spend on it", () => {
  const html = read("site/companies.html");
  const text = words(html);
  assert.ok(!section(html, "community"), "the #community band is gone");
  assert.doesNotMatch(text, /Pick how long students spend on/);
  assert.doesNotMatch(text, /Tell us about your problem/);
  assert.doesNotMatch(text, /At Hacksgiving, the hackathon our founding chapter runs/);
  assert.doesNotMatch(html, /href="#community"/, "no link points at the removed band");
  assert.doesNotMatch(read("site/aud-companies.css"), /\.co-np|\.co-len|\.co-print/, "its styles went with it");
});

/* ───────────────────────────── A5 · the $4,000 ───────────────────────────── */

test("A5: every $4,000 on the site says the decided words, and none ties it to a $5,000 prize pool", () => {
  const decided = /\$4,000 to your chapter for every Innovation Lab it hosts by 2028, while it runs its events on ALL/;
  assert.match(words(read("site/students.html")), decided, "students page");
  assert.match(words(read("site/schools.html")), decided, "schools page, the Lab band");
  assert.match(words(read("site/schools.html")), /\$4,000 for every Innovation Lab your chapter hosts by 2028 while it runs its events on ALL/, "schools page, the short list");
  for (const page of pages) {
    const text = words(read(`site/${page}`));
    for (const m of text.matchAll(/\$4,000[^.]{0,160}/g)) {
      assert.match(m[0], /by 2028/, `${page}: "${m[0]}" says by 2028`);
      assert.match(m[0], /runs its events on ALL/, `${page}: "${m[0]}" says while it runs its events on ALL`);
      assert.doesNotMatch(m[0], /prize pool/, `${page}: "${m[0]}" no longer mentions a prize pool`);
    }
  }
});

/* ───────────────────────────── A6 · the landing page's partner tiers ───────────────────────────── */

test("A6: the landing page shows the four tiers, top first, in the new tier cubes, after the support ask", () => {
  const html = read("site/index.html");
  const band = section(html, "partners");
  assert.ok(band, "the landing page has a #partners band");
  assert.ok(html.indexOf('id="next"') < html.indexOf('id="partners"'), "it follows Where it's going and its support ask");
  assert.ok(html.indexOf('id="partners"') < html.indexOf('id="start"'), "and comes before the doors and the footer");
  const names = [...band.matchAll(/<h3 class="hp-tier__name">([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(names, ["Title Partners", "National Partners", "Network Partners", "Members"]);
  const cubes = [...band.matchAll(/src="\.\/public\/brand\/(tier-[a-z]+\.svg)"/g)].map((m) => m[1]);
  assert.deepEqual(cubes, ["tier-title.svg", "tier-national.svg", "tier-network.svg", "tier-member.svg"]);
  for (const c of cubes) assert.ok(has(`public/brand/${c}`), `public/brand/${c} exists`);
  assert.match(band, /href="https:\/\/sponsors\.all-ai-network\.org\/[^"]*"[^>]*>[\s\S]*?Become a Partner/, "one call to become a partner, on the sponsor portal");
  assert.match(html, /<link rel="stylesheet" href="\.\/home-partners\.css" \/>/);
});

test("A6: no sponsor is named under a tier (the site has no record of who holds which tier)", () => {
  const band = section(read("site/index.html"), "partners");
  const text = words(band);
  // the band's only words: its heading, the lede, the four tier names and the button
  const allowed = /^The Partner Program Partner With ALL for the School Year Every tier runs Innovation Labs with chapters\. Title Partners National Partners Network Partners Members Become a Partner$/;
  assert.match(text, allowed, `unexpected words in the band: "${text}"`);
  assert.doesNotMatch(band, /<img(?![^>]*public\/brand\/tier-)[^>]*>/, "no logo other than the tier cubes");
});

/* ───────────────────────────── B3, B4 · terms and prices wherever the site or the legal pages state them ───────────────────────────── */

const LEGAL = ["terms", "privacy", "cookies", "partner-terms", "talent-terms", "sponsor-terms", "dpa", "subprocessors", "security", "accessibility", "event-code-of-conduct"];

test("B3: no page offers a membership longer than one school year", () => {
  const multiYear = /\b(?:two|three|2|3)[- ]years?\b(?:[^.]{0,40}\b(?:term|commitment|membership|partner))|\bmulti-?year\b|longer term|unless the tier shows/i;
  for (const page of pages) {
    const text = words(read(`site/${page}`));
    // other uses of years (record keeping, how long a club ran) are fine; a membership or tier term is not
    for (const m of text.matchAll(new RegExp(multiYear.source, "gi"))) {
      assert.fail(`${page}: "${text.slice(Math.max(0, m.index - 80), m.index + 120)}"`);
    }
  }
  const partner = words(read("site/partner-terms.html"));
  assert.match(partner, /17\.1 Term\.[^]*?which is one school year for every tier/, "Partner Terms 17.1: every tier is one school year");
});

test("B3: the Partner Terms that changed carry the new version and date, and the sitemap says so", () => {
  const html = read("site/partner-terms.html");
  assert.match(html, /Effective <time datetime="2026-12-16">December 16, 2026<\/time>/);
  assert.match(html, /Version 2026-12-16/);
  assert.match(read("public/sitemap.xml"), /<loc>https:\/\/all-ai-network\.org\/partner-terms<\/loc>\s*<lastmod>2026-12-16<\/lastmod>/);
});

test("B4: no page states a Member price or Labs per tier that differ from $15,000 with one Lab, Labs at $10,000", () => {
  for (const page of pages) {
    const text = words(read(`site/${page}`));
    for (const m of text.matchAll(/\bMembers?\b[^.]{0,80}?\$(\d[\d,]*)(?:,000|K)?/g)) {
      assert.match(m[0], /\$15,000|\$15K/, `${page}: a Member price other than $15,000: "${m[0]}"`);
    }
    assert.doesNotMatch(text, /\$25,000|\$25K/, `${page}: Member is no longer $25,000`);
    assert.doesNotMatch(text, /Members?\b[^.]{0,60}\b(?:two|2) Labs included/i, `${page}: Member includes one Lab`);
  }
});
