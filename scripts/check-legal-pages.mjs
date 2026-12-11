#!/usr/bin/env node
// Checks the generated legal pages before they ship.
//
//   node scripts/check-legal-pages.mjs            structure only (npm run validate)
//   node scripts/check-legal-pages.mjs --strict   also fails on any blank still
//                                                 marked "to be completed" (deploy gate
//                                                 in .github/workflows/pages.yml)
//   node scripts/check-legal-pages.mjs --dist     also checks the built site in dist/
//
// The dashboard and the sponsor site link /terms, /privacy and /partner-terms
// from their sign-up boxes and acceptance screens, and the sponsor site sends
// company admins to /partner-terms#talent-data before talent access. A page
// that is missing, or that still shows a drafting blank, must never deploy.

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { LEGAL_DOCS, LEGAL_ALIASES } from "./build-legal-pages.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const args = new Set(process.argv.slice(2));
const strict = args.has("--strict");
const failures = [];
const warnings = [];
const fail = (msg) => failures.push(msg);

const viteConfig = readFileSync(join(site, "vite.config.ts"), "utf8");

for (const doc of LEGAL_DOCS) {
  const file = join(site, `${doc.page}.html`);
  const where = `site/${doc.page}.html`;
  if (!existsSync(file)) {
    fail(`${where} is missing (run scripts/build-legal-pages.mjs)`);
    continue;
  }
  const html = readFileSync(file, "utf8");
  if (!viteConfig.includes(`"${doc.page}.html"`)) fail(`${where} is not a build input in site/vite.config.ts`);
  if (/<!--/.test(html)) fail(`${where} contains an HTML comment (drafting notes must not publish)`);
  if (/\[\[BEN:/i.test(html)) fail(`${where} contains a raw [[BEN: ...]] blank`);
  const todos = (html.match(/data-legal-todo/g) ?? []).length;
  if (todos) (strict ? fail : (m) => warnings.push(m))(`${where} has ${todos} blank(s) still marked "to be completed"`);
  if (!/<h1>[^<]+<\/h1>/.test(html)) fail(`${where} has no title`);
  if (!/<time datetime="\d{4}-\d{2}-\d{2}">/.test(html)) fail(`${where} shows no effective date`);
  if (!/[Vv]ersion \d{4}-\d{2}-\d{2}/.test(html)) fail(`${where} shows no version`);
  if (!html.includes(`<link rel="canonical" href="https://all-ai-network.org/${doc.page}" />`)) fail(`${where} has no canonical URL`);
  if (!html.includes('class="legal-inshort')) fail(`${where} has no "In short" summary`);

  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) fail(`${where} repeats id(s): ${[...new Set(dupes)].join(", ")}`);
  const toc = [...html.matchAll(/<li><a href="#([^"]+)">/g)].map((m) => m[1]);
  if (toc.length < 2) fail(`${where} has no table of contents`);
  for (const id of toc) if (!ids.includes(id)) fail(`${where}: contents entry #${id} points nowhere`);

  // Links to our own pages must resolve inside the built site.
  for (const [, target] of html.matchAll(/href="\.\/([^"#?]+\.html)(?:#[^"]*)?"/g)) {
    if (!existsSync(join(site, target))) fail(`${where} links ./${target}, which does not exist`);
  }
  for (const [, target, hash] of html.matchAll(/href="\.\/([^"#?]+\.html)#([^"]+)"/g)) {
    const other = join(site, target);
    if (existsSync(other) && !readFileSync(other, "utf8").includes(`id="${hash}"`)) {
      fail(`${where} links ./${target}#${hash}, which has no such anchor`);
    }
  }
}

// The sponsor site's Talent Data Agreement gate links /partner-terms#talent-data.
for (const page of ["partner-terms", "talent-terms"]) {
  const file = join(site, `${page}.html`);
  if (existsSync(file) && !readFileSync(file, "utf8").includes('id="talent-data"')) {
    fail(`site/${page}.html must carry id="talent-data" (sponsor-portal src/lib/talent-terms.ts)`);
  }
}

for (const alias of LEGAL_ALIASES) {
  const file = join(site, `${alias.page}.html`);
  if (!existsSync(file)) fail(`site/${alias.page}.html (redirect to /${alias.to}) is missing`);
  else if (!readFileSync(file, "utf8").includes(`url=./${alias.to}.html`)) fail(`site/${alias.page}.html does not redirect to ./${alias.to}.html`);
  if (!viteConfig.includes(`"${alias.page}.html"`)) fail(`site/${alias.page}.html is not a build input`);
}

// Every page with the site footer lists every legal document.
for (const name of readdirSync(site).filter((n) => n.endsWith(".html"))) {
  const html = readFileSync(join(site, name), "utf8");
  if (!html.includes('<footer class="footer">')) continue;
  const group = /<nav class="footer__group" aria-labelledby="footer-legal-title">([\s\S]*?)<\/nav>/.exec(html);
  if (!group) {
    fail(`site/${name}: footer has no Legal group`);
    continue;
  }
  for (const doc of LEGAL_DOCS) {
    if (!group[1].includes(`href="./${doc.page}.html"`)) fail(`site/${name}: footer Legal group is missing ${doc.label}`);
  }
}

// RFC 9116: Contact and Expires are required; Expires under a year out is
// recommended. Canonical must name the URL it is served from.
const txtPath = join(site, "public", ".well-known", "security.txt");
if (!existsSync(txtPath)) fail("site/public/.well-known/security.txt is missing");
else {
  const txt = readFileSync(txtPath, "utf8");
  if (!/^Contact: mailto:security@all-ai-network\.org$/m.test(txt)) fail("security.txt: Contact line missing");
  if (!/^Canonical: https:\/\/all-ai-network\.org\/\.well-known\/security\.txt$/m.test(txt)) fail("security.txt: Canonical line missing");
  if (!/^Policy: https:\/\/all-ai-network\.org\/security$/m.test(txt)) fail("security.txt: Policy line missing");
  const expires = /^Expires: (.+)$/m.exec(txt)?.[1];
  const when = expires ? Date.parse(expires) : NaN;
  if (!Number.isFinite(when)) fail("security.txt: Expires line missing or unreadable");
  else if (when < Date.now()) fail(`security.txt expired on ${expires}; renew it`);
  else if (when - Date.now() < 30 * 864e5) warnings.push(`security.txt expires ${expires}; renew it soon`);
}

if (args.has("--dist")) {
  const dist = join(root, "dist");
  for (const page of [...LEGAL_DOCS.map((d) => d.page), ...LEGAL_ALIASES.map((a) => a.page)]) {
    if (!existsSync(join(dist, `${page}.html`))) fail(`dist/${page}.html was not built`);
    else if (/<!--\s*depends/i.test(readFileSync(join(dist, `${page}.html`), "utf8"))) fail(`dist/${page}.html contains a depends comment`);
  }
  if (!existsSync(join(dist, ".well-known", "security.txt"))) fail("dist/.well-known/security.txt was not built");
}

for (const w of warnings) console.warn(`WARN  ${w}`);
if (failures.length) {
  for (const f of failures) console.error(`FAIL  ${f}`);
  process.exit(1);
}
console.log(`OK    ${LEGAL_DOCS.length} legal pages${strict ? " (strict)" : ""}${args.has("--dist") ? " and the built site" : ""}`);
