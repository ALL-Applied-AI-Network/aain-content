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
