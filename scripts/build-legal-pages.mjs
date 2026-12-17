#!/usr/bin/env node
// Builds the public legal pages (site/terms.html, site/privacy.html, ...)
// from the reviewed Markdown, plus /.well-known/security.txt.
//
//   node scripts/build-legal-pages.mjs --src "<folder holding the reviewed .md files>"
//
// The Markdown lives OUTSIDE this public repository, next to private drafting
// notes (collateral/legal). Only the generated HTML is committed here, so a
// drafting note or an internal document can never be published by accident.
//
// What the generator does to the text, and nothing more:
//   - drops the document's own H1, "Effective ..." line and hand-written
//     Contents list (the page header and the generated table of contents
//     replace them);
//   - removes every HTML comment (the drafts carry <!-- depends: ... -->
//     notes about what must ship first; they are printed, never published);
//   - turns each "> **In short:** ..." quote into a styled callout;
//   - gives every section heading and numbered clause a stable anchor
//     (#s4, #s4-2) so other pages and support replies can deep-link;
//   - points links to our own legal pages at the relative .html file, so
//     the built site works offline and on preview hosts;
//   - marks any [[BEN: ...]] blank as a visible "to be completed" highlight
//     (without the drafting note, which stays in the private Markdown).
//     scripts/check-legal-pages.mjs --strict refuses to deploy while one
//     remains (see .github/workflows/pages.yml).
//
// It also keeps the Legal link group in every page's footer in sync with
// the list below, and writes the two redirect stubs for older URLs.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import YAML from "yaml";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const site = join(root, "site");

// ── The documents ──────────────────────────────────────────────────────
// page: the file in site/ and the URL path (GitHub Pages serves /terms from
// terms.html). slug: the URL the Markdown itself uses for the document.
export const LEGAL_DOCS = [
  { src: "terms-of-use.md", page: "terms", slug: "terms", input: "terms", label: "Terms of Use" },
  { src: "privacy-policy.md", page: "privacy", slug: "privacy", input: "privacy", label: "Privacy Policy" },
  { src: "cookie-notice.md", page: "cookies", slug: "cookies", input: "cookies", label: "Cookie Notice" },
  { src: "partner-terms.md", page: "partner-terms", slug: "partner-terms", input: "partnerTerms", label: "Partner Terms" },
  { src: "talent-data-agreement.md", page: "talent-terms", slug: "talent-data-agreement", input: "talentTerms", label: "Talent Data Agreement" },
  { src: "sponsor-donor-terms.md", page: "sponsor-terms", slug: "sponsor-donor-terms", input: "sponsorTerms", label: "Sponsor and Donor Terms" },
  { src: "dpa-template.md", page: "dpa", slug: "dpa", input: "dpa", label: "Data Processing Addendum" },
  { src: "subprocessors.md", page: "subprocessors", slug: "subprocessors", input: "subprocessors", label: "Subprocessors" },
  { src: "security.md", page: "security", slug: "security", input: "security", label: "Security" },
  { src: "accessibility.md", page: "accessibility", slug: "accessibility", input: "accessibility", label: "Accessibility" },
  { src: "event-code-of-conduct.md", page: "event-code-of-conduct", slug: "event-code-of-conduct", input: "event-code-of-conduct", label: "Event Code of Conduct" },
];

// Older URLs the documents (and earlier drafts of the apps) use. Each gets a
// redirect stub so a typed or printed link still lands on the right page.
export const LEGAL_ALIASES = [
  { page: "talent-data-agreement", input: "talentDataAgreement", to: "talent-terms" },
  { page: "sponsor-donor-terms", input: "sponsorDonorTerms", to: "sponsor-terms" },
];

const ORIGIN = "https://all-ai-network.org";
const SOCIAL_IMAGE = `${ORIGIN}/public/social/all-network-2026-09.png`;
const SOCIAL_ALT = "ALL Applied AI Network — Learn AI. Build something real. Students collaborating on a project.";

// The Partner Terms section the sponsor site links to when it asks a company
// admin to accept the Talent Data Agreement (sponsor-portal
// src/lib/talent-terms.ts: partner-terms#talent-data).
const SECTION_ID_OVERRIDES = { "partner-terms": { s10: "talent-data" } };
const RELATED_NOTES = {
  "partner-terms": {
    "talent-data":
      '<p class="legal-related"><span class="legal-related__label">Related</span> ' +
      'Every Partner also accepts the <a href="./talent-terms.html">Talent Data Agreement</a> with these terms. ' +
      "It adds to this section.</p>",
  },
};

// ── Small helpers ──────────────────────────────────────────────────────
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const stripTags = (s) => String(s).replace(/<[^>]+>/g, "");
const decode = (s) =>
  String(s)
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const slugify = (s) =>
  decode(stripTags(s)).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function longDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function frontMatter(md, file) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(md);
  if (!m) throw new Error(`${file}: no front matter`);
  const data = YAML.parse(m[1]);
  for (const key of ["title", "slug", "effective", "version", "summary"]) {
    if (!data[key]) throw new Error(`${file}: front matter is missing "${key}"`);
  }
  data.effective = String(data.effective);
  data.version = String(data.version);
  return { data, body: md.slice(m[0].length) };
}

/** Remove every HTML comment; return the cleaned text and the comments found. */
export function stripComments(md) {
  const found = [];
  const lineOf = (index) => md.slice(0, index).split("\n").length;
  md.replace(/<!--([\s\S]*?)-->/g, (all, inner, index) => {
    found.push({ line: lineOf(index), text: inner.trim().replace(/\s+/g, " ") });
    return all;
  });
  const cleaned = md
    // A comment on a line of its own goes with its line, so the paragraphs
    // either side stay separate.
    .replace(/^[ \t]*<!--[\s\S]*?-->[ \t]*\r?\n/gm, "")
    .replace(/[ \t]*<!--[\s\S]*?-->/g, "");
  return { cleaned, found };
}

/**
 * [[BEN: ...]] blanks become visible highlights; count them. The drafting
 * note itself stays in the private Markdown: this repository is public, so
 * the page shows only that something is still to be completed.
 */
export function markTodos(md) {
  let count = 0;
  const out = md.replace(/\[\[BEN:\s*[\s\S]*?\]\]/g, () => {
    count++;
    return '<mark class="legal-todo" data-legal-todo="">[to be completed before publishing]</mark>';
  });
  return { out, count };
}

function linkTarget(href) {
  const m = /^https?:\/\/(?:www\.)?all-ai-network\.org\/([a-z0-9.-]+(?:\/[a-z0-9.-]+)?)\/?(#[\w-]*)?$/i.exec(href);
  if (!m) return href;
  const path = m[1].toLowerCase();
  const hash = m[2] ?? "";
  if (path === ".well-known/security.txt") return `./.well-known/security.txt`;
  const doc = LEGAL_DOCS.find((d) => d.page === path || d.slug === path);
  if (doc) return `./${doc.page}.html${hash}`;
  const alias = LEGAL_ALIASES.find((a) => a.page === path);
  if (alias) return `./${alias.to}.html${hash}`;
  return href;
}

/** Markdown → article HTML plus the table of contents entries. */
export function renderDocument(md, doc) {
  const overrides = SECTION_ID_OVERRIDES[doc.page] ?? {};
  const used = new Set();
  const unique = (id) => {
    let out = id, n = 2;
    while (used.has(out)) out = `${id}-${n++}`;
    used.add(out);
    return out;
  };
  const toc = [];
  let firstH2Seen = false;

  const renderer = {
    heading(text, level, raw) {
      if (level === 1) return "";
      const num = /^(\d+[A-Za-z]?)(?:\.(\d+))?\.?\s+/.exec(raw);
      let id = num ? `s${num[1].toLowerCase()}${num[2] ? `-${num[2]}` : ""}` : slugify(raw);
      id = overrides[id] ?? id;
      id = unique(id);
      if (level === 2) {
        firstH2Seen = true;
        const label = num ? text.replace(/^\s*\d+[A-Za-z]?\.\s+/, "") : text;
        toc.push({ id, num: num ? num[1] : "", label });
      }
      return `<h${level} id="${id}">${text}</h${level}>\n`;
    },
    blockquote(quote) {
      const lead = /^\s*<p><strong>In short:?<\/strong>:?\s*/.exec(quote);
      if (!lead) return `<blockquote>\n${quote}</blockquote>\n`;
      let rest = quote.slice(lead[0].length);
      // "> **In short:**" on a line of its own (followed by a list) closes its
      // paragraph straight away; otherwise the summary continues in it.
      rest = /^<\/p>/.test(rest) ? rest.replace(/^<\/p>\s*/, "") : `<p>${rest}`;
      const cls = firstH2Seen ? "legal-inshort" : "legal-inshort legal-inshort--lead";
      const body = rest;
      return `<aside class="${cls}" aria-label="In short"><p class="legal-inshort__label" aria-hidden="true">In short</p>\n${body}</aside>\n`;
    },
    paragraph(text) {
      const clause = /^<strong>(\d+[A-Za-z]?)\.(\d+)(?:\.(\d+))?\s/.exec(text);
      if (clause) {
        const id = `s${clause[1].toLowerCase()}-${clause[2]}${clause[3] ? `-${clause[3]}` : ""}`;
        if (!used.has(id)) {
          used.add(id);
          return `<p id="${id}">${text}</p>\n`;
        }
      }
      return `<p>${text}</p>\n`;
    },
    link(href, title, text) {
      const target = linkTarget(href ?? "");
      const t = title ? ` title="${esc(title)}"` : "";
      return `<a href="${esc(target)}"${t}>${text}</a>`;
    },
    table(header, body) {
      return `<div class="legal-table-wrap" role="region" tabindex="0" aria-label="__TABLE_LABEL__">\n<table class="legal-table">\n<thead>\n${header}</thead>\n<tbody>\n${body}</tbody>\n</table>\n</div>\n`;
    },
    tablecell(content, flags) {
      const tag = flags.header ? "th" : "td";
      const scope = flags.header ? ' scope="col"' : "";
      const align = flags.align ? ` style="text-align:${flags.align}"` : "";
      return `<${tag}${scope}${align}>${content}</${tag}>\n`;
    },
    hr() {
      return `<hr class="legal-rule" />\n`;
    },
  };

  const local = new Marked({ gfm: true, breaks: false });
  local.use({ renderer });
  let html = local.parse(md, { async: false });

  // A rule straight before a section heading only repeats the heading's own
  // divider; a rule at the very top or bottom separates nothing.
  html = html.replace(/<hr class="legal-rule" \/>\s*(?=<h2\b)/g, "");
  html = html.replace(/^\s*<hr class="legal-rule" \/>\s*/, "").replace(/\s*<hr class="legal-rule" \/>\s*$/, "\n");

  // Name each table after the heading it sits under, for screen readers.
  let lastHeading = doc.label;
  html = html.replace(/<h[23] id="[^"]+">([\s\S]*?)<\/h[23]>|aria-label="__TABLE_LABEL__"/g, (m, heading) => {
    if (heading !== undefined) {
      lastHeading = decode(stripTags(heading)).trim();
      return m;
    }
    return `aria-label="${esc(`Table: ${lastHeading}`)}"`;
  });

  for (const [anchor, note] of Object.entries(RELATED_NOTES[doc.page] ?? {})) {
    const re = new RegExp(`(<h2 id="${anchor}">[\\s\\S]*?<\\/h2>\\s*(?:<aside class="legal-inshort"[\\s\\S]*?<\\/aside>\\s*)?)`);
    if (!re.test(html)) throw new Error(`${doc.src}: no section #${anchor} for its related note`);
    html = html.replace(re, `$1${note}\n`);
  }
  return { html, toc };
}

/** Pull the H1, the Effective line and any hand-written Contents list out of the body. */
function prepareBody(body) {
  let meta = null;
  let text = body.replace(/^\s*#\s+.+\r?\n/, "");
  text = text.replace(/^\s*\*\*((?:Effective|Template version)[^*]+)\*\*\s*\r?\n/, (_m, line) => {
    meta = line.trim();
    return "";
  });
  // "**Contents**" followed by a list: replaced by the generated contents.
  text = text.replace(/^\*\*Contents\*\*\s*\r?\n\s*\r?\n(?:(?:\d+\.|[-*])\s+.+\r?\n)+/m, "");
  return { text, meta };
}

function metaLine(fm, meta) {
  const eff = `<time datetime="${esc(fm.effective)}">${esc(longDate(fm.effective))}</time>`;
  if (meta && /^Template version/i.test(meta)) {
    return (
      `<span>Template version ${esc(fm.version)}</span><span class="legal-meta__dot" aria-hidden="true">&middot;</span>` +
      `<span>Published ${eff}</span><span class="legal-meta__dot" aria-hidden="true">&middot;</span>` +
      `<span>Takes effect on the date the last party signs</span>`
    );
  }
  return (
    `<span>Effective ${eff}</span><span class="legal-meta__dot" aria-hidden="true">&middot;</span>` +
    `<span>Version ${esc(fm.version)}</span>`
  );
}

// ── Shared chrome ──────────────────────────────────────────────────────
const NAV = `  <nav class="nav" aria-label="Main">
    <div class="nav__inner">
      <a href="./" class="nav__brand">
        <img src="./public/all-logo-transparent.png" alt="ALL Logo" class="nav__logo" />
        <span>ALL Applied AI Network</span>
      </a>
      <button class="nav__toggle" id="nav-toggle" aria-label="Toggle menu">&#9776;</button>
      <ul class="nav__links" id="nav-links">
        <li><a href="./students.html">Students</a></li>
        <li><a href="./schools.html">Schools</a></li>
        <li><a href="./companies.html">Companies</a></li>
        <li><a href="./supporters.html">Supporters</a></li>
        <li><a href="./about.html">About</a></li>
      </ul>
      <div class="nav__cta">
        <a href="./get-started.html" class="nav__cta-link nav__cta-link--signup" data-signup aria-haspopup="dialog" aria-expanded="false">Sign Up</a>
        <a href="./talk.html?topic=general" class="nav__cta-btn">Talk with Us &rarr;</a>
      </div>
    </div>
  </nav>`;

/** The Legal link group, identical in every page's footer. */
export function footerLegalGroup(currentPage = "") {
  const items = LEGAL_DOCS.map((d) => {
    const current = d.page === currentPage ? ' aria-current="page"' : "";
    return `            <li><a href="./${d.page}.html"${current}>${esc(d.label)}</a></li>`;
  }).join("\n");
  return `<nav class="footer__group" aria-labelledby="footer-legal-title">
          <p class="footer__group-title" id="footer-legal-title">Legal</p>
          <ul class="footer__link-col">
${items}
          </ul>
        </nav>`;
}

function footer(currentPage) {
  return `  <footer class="footer">
    <div class="footer__inner">
      <div>
        <div class="footer__brand-area">
          <img src="./public/all-logo-transparent.png" alt="ALL Logo" class="footer__brand-logo" />
          <span class="footer__brand">ALL Applied AI Network</span>
        </div>
        <p class="footer__legal">
          ALL Applied AI Network Foundation, Inc. is a 501(c)(3) nonprofit.<br />
          Content licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="license noopener">CC BY-NC-SA 4.0</a>. Code licensed under MIT.
        </p>
      </div>
      <div class="footer__links">
        <ul class="footer__link-col">
          <li><a href="./students.html">For Students</a></li>
          <li><a href="./schools.html">For Schools</a></li>
          <li><a href="./companies.html">For Companies</a></li>
          <li><a href="./supporters.html">For Supporters</a></li>
        </ul>
        <ul class="footer__link-col">
          <li><a href="./students.html#find">Find a Chapter</a></li>
          <li><a href="https://dashboard.all-ai-network.org/sign-up?role=officer" rel="noopener">Start a Chapter</a></li>
          <li><a href="./playbooks.html">Playbooks</a></li>
          <li><a href="./tree.html">Learning Tree</a></li>
          <li><a href="https://sponsors.all-ai-network.org" target="_blank" rel="noopener">Sponsor Site</a></li>
        </ul>
        <ul class="footer__link-col">
          <li><a href="./about.html">About</a></li>
          <li><a href="https://dashboard.all-ai-network.org/donate/msoe-ai-club" target="_blank" rel="noopener">Donate</a></li>
          <li><a href="https://dashboard.all-ai-network.org" target="_blank" rel="noopener">Dashboard</a></li>
          <li><a href="https://dashboard.all-ai-network.org/docs" target="_blank" rel="noopener">API Docs</a></li>
          <li><a href="https://github.com/ALL-Applied-AI-Network" target="_blank" rel="noopener">GitHub</a></li>
        </ul>
        ${footerLegalGroup(currentPage)}
      </div>
    </div>
  </footer>`;
}

const NAV_SCRIPT = `  <script>
    const toggle = document.getElementById('nav-toggle'), links = document.getElementById('nav-links');
    if (toggle && links) toggle.addEventListener('click', () => {
      const open = links.classList.toggle('nav__links--open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  </script>`;

function head({ title, description, page }) {
  const full = `${title} — ALL Applied AI Network`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)} &mdash; ALL Applied AI Network</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${ORIGIN}/${page}" />
  <meta property="og:title" content="${esc(full)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${ORIGIN}/${page}" />
  <meta property="og:site_name" content="ALL Applied AI Network" />
  <meta property="og:image" content="${SOCIAL_IMAGE}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(SOCIAL_ALT)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(full)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${SOCIAL_IMAGE}" />
  <meta name="twitter:image:alt" content="${esc(SOCIAL_ALT)}" />
  <link rel="icon" type="image/png" sizes="32x32" href="./public/favicon-32.png" />
  <link rel="icon" type="image/svg+xml" href="./public/favicon.svg" />
  <link rel="apple-touch-icon" href="./public/apple-touch-icon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Work+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="./styles.css" />
  <link rel="stylesheet" href="./legal.css" />
</head>`;
}

function legalPage(doc, fm, meta, article, toc) {
  // The Talent Data Agreement page also answers to #talent-data, so the
  // sponsor site can link either page with the same anchor.
  const articleId = doc.page === "talent-terms" ? ' id="talent-data"' : "";
  const tocItems = toc
    .map(
      (t) =>
        `            <li><a href="#${t.id}"><span class="legal-toc__num"${t.num ? "" : ' aria-hidden="true"'}>${esc(t.num)}</span><span class="legal-toc__text">${t.label}</span></a></li>`,
    )
    .join("\n");
  return `${head({ title: fm.title, description: fm.summary, page: doc.page })}
<body class="legal-body">

  <a class="legal-skip" href="#legal-content">Skip to content</a>

${NAV}

  <main id="legal-content" class="legal" tabindex="-1">
    <header class="legal-hero">
      <p class="legal-eyebrow">Legal</p>
      <h1>${esc(fm.title)}</h1>
      <p class="legal-meta">${metaLine(fm, meta)}</p>
    </header>

    <div class="legal-layout">
      <nav class="legal-toc" aria-labelledby="legal-toc-title">
        <details class="legal-toc__details" open>
          <summary class="legal-toc__summary"><span id="legal-toc-title">Contents</span></summary>
          <ol class="legal-toc__list">
${tocItems}
          </ol>
        </details>
      </nav>

      <article class="legal-doc"${articleId}>
${article.trim()}
        <p class="legal-top"><a href="#legal-content">Back to top</a></p>
      </article>
    </div>
  </main>

${footer(doc.page)}

${NAV_SCRIPT}
  <script type="module" src="./ts/legal-page.ts"></script>
</body>
</html>
`;
}

function aliasPage(alias) {
  const target = LEGAL_DOCS.find((d) => d.page === alias.to);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(target.label)} &mdash; ALL Applied AI Network</title>
  <meta http-equiv="refresh" content="0; url=./${alias.to}.html" />
  <link rel="canonical" href="${ORIGIN}/${alias.to}" />
  <meta name="robots" content="noindex" />
  <link rel="icon" type="image/png" sizes="32x32" href="./public/favicon-32.png" />
  <link rel="icon" type="image/svg+xml" href="./public/favicon.svg" />
  <link rel="apple-touch-icon" href="./public/apple-touch-icon.png" />
  <script>location.replace('./${alias.to}.html' + location.hash);</script>
  <style>body{margin:0;background:#111113;color:#a0a0ad;font:16px/1.6 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}a{color:#22d3ee}</style>
</head>
<body>
  <p>The ${esc(target.label)} lives at a new address. <a href="./${alias.to}.html">Continue to the ${esc(target.label)} &rarr;</a></p>
</body>
</html>
`;
}

/**
 * Replace the Legal group in an existing page's footer, or add it the first
 * time: the single link column becomes an "Explore" group beside "Legal",
 * and the lone Privacy Policy link under the brand moves into the group.
 */
export function syncFooter(html, file = "page") {
  if (!html.includes('<footer class="footer">')) return html;
  const group = footerLegalGroup();
  const existing = /<nav class="footer__group" aria-labelledby="footer-legal-title">[\s\S]*?<\/nav>/;
  if (existing.test(html)) return html.replace(existing, group);
  const column = /<div class="footer__links">\s*<ul class="footer__link-col">\n([\s\S]*?)\n\s*<\/ul>\s*<\/div>/;
  const m = column.exec(html);
  if (!m) throw new Error(`${file}: footer links are not in the expected shape; add the Legal group by hand`);
  const items = m[1].split("\n").map((line) => `  ${line.trimEnd()}`).join("\n");
  const links = `<div class="footer__links">
        <nav class="footer__group" aria-labelledby="footer-explore-title">
          <p class="footer__group-title" id="footer-explore-title">Explore</p>
          <ul class="footer__link-col">
${items}
          </ul>
        </nav>
        ${group}
      </div>`;
  return html
    .replace(column, links)
    .replace(/<br \/>\s*<a href="\.\/privacy\.html">Privacy Policy<\/a>\s*(<\/p>)/, "\n        $1");
}

// ── Main ───────────────────────────────────────────────────────────────
function main() {
  const args = process.argv.slice(2);
  const srcFlag = args.indexOf("--src");
  const src = srcFlag > -1 ? args[srcFlag + 1] : process.env.LEGAL_SRC;
  if (!src || !existsSync(src)) {
    console.error('Usage: node scripts/build-legal-pages.mjs --src "<folder with the reviewed legal .md files>"');
    process.exit(1);
  }

  const report = [];
  for (const doc of LEGAL_DOCS) {
    const file = join(src, doc.src);
    const raw = readFileSync(file, "utf8");
    const { data: fm, body } = frontMatter(raw, doc.src);
    if (fm.slug !== doc.slug) throw new Error(`${doc.src}: slug "${fm.slug}" but the generator expects "${doc.slug}"`);
    const { cleaned, found } = stripComments(body);
    const { text, meta } = prepareBody(cleaned);
    const { out, count } = markTodos(text);
    const { html, toc } = renderDocument(out, doc);
    if (/<!--/.test(html)) throw new Error(`${doc.src}: an HTML comment survived`);
    if (/\[\[BEN:/.test(html)) throw new Error(`${doc.src}: a [[BEN: ...]] blank was not converted`);
    const page = legalPage(doc, fm, meta, html, toc);
    writeFileSync(join(site, `${doc.page}.html`), page);
    // Line numbers are in the source file, front matter included.
    const offset = raw.length - body.length;
    const fmLines = raw.slice(0, offset).split("\n").length - 1;
    report.push({ doc, sections: toc.length, todos: count, comments: found.map((c) => ({ ...c, line: c.line + fmLines })) });
  }

  for (const alias of LEGAL_ALIASES) writeFileSync(join(site, `${alias.page}.html`), aliasPage(alias));

  // security.txt goes in Vite's publicDir (site/public), which is copied to
  // the ROOT of dist. The repository-level public/ folder is copied to
  // dist/public/ instead, where /.well-known/ would not be found.
  const txt = join(src, "security.txt");
  if (existsSync(txt)) {
    const dir = join(site, "public", ".well-known");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "security.txt"), readFileSync(txt, "utf8"));
  }

  // Keep every other page's footer on the same Legal list. The legal pages
  // were just written with their own group, which marks the current page.
  const legalPages = new Set(LEGAL_DOCS.map((d) => `${d.page}.html`));
  for (const name of readdirSync(site)) {
    if (!name.endsWith(".html") || legalPages.has(name)) continue;
    const path = join(site, name);
    const html = readFileSync(path, "utf8");
    const synced = syncFooter(html, name);
    if (synced !== html) writeFileSync(path, synced);
  }

  for (const r of report) {
    console.log(`${r.doc.page}.html  ${r.sections} sections  ${r.todos ? `${r.todos} to complete  ` : ""}${r.comments.length} comment(s) removed`);
    for (const c of r.comments) console.log(`    ${r.doc.src}:${c.line}  <!-- ${c.text} -->`);
  }
  const todos = report.reduce((n, r) => n + r.todos, 0);
  if (todos) console.log(`\n${todos} [[BEN: ...]] blank(s) are highlighted on the pages. Deploys stay blocked until they are filled in.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
