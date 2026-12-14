// Offline tests for scripts/build-legal-pages.mjs.
//   node --test scripts/test-legal-pages.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { stripComments, markTodos, renderDocument, syncFooter, footerLegalGroup, longDate, LEGAL_DOCS } from "./build-legal-pages.mjs";

const terms = LEGAL_DOCS.find((d) => d.page === "terms");
const partner = LEGAL_DOCS.find((d) => d.page === "partner-terms");

test("drafting comments never publish, and paragraphs either side stay apart", () => {
  const md = [
    "First paragraph. <!-- depends: inline note -->",
    "",
    "<!-- depends: a note on its own line",
    "spanning two lines -->",
    "**8. Backups.** Second paragraph.",
    "",
    "| A | B <!-- depends: in a cell --> |",
    "|---|---|",
    "| 1 | 2 |",
  ].join("\n");
  const { cleaned, found } = stripComments(md);
  assert.equal(found.length, 3);
  assert.deepEqual(found.map((c) => c.line), [1, 3, 7]);
  assert.match(found[1].text, /^depends: a note on its own line spanning two lines$/);
  assert.ok(!cleaned.includes("<!--"));
  assert.ok(cleaned.startsWith("First paragraph.\n\n**8. Backups.**"), "the whole-line comment takes its line with it");
  const { html } = renderDocument(cleaned, terms);
  assert.equal((html.match(/<p[ >]/g) ?? []).length, 2, "two separate paragraphs");
});

test('"In short" quotes become labelled callouts; the first one leads', () => {
  const md = [
    "> **In short:** The whole document in two lines.",
    "",
    "Intro.",
    "",
    "## 1. Who we are",
    "",
    "> **In short:**",
    ">",
    "> - one",
    "> - two",
    "",
    "> A quoted address stays a quote.",
  ].join("\n");
  const { html } = renderDocument(md, terms);
  assert.match(html, /<aside class="legal-inshort legal-inshort--lead" aria-label="In short"><p class="legal-inshort__label" aria-hidden="true">In short<\/p>\n<p>The whole document in two lines.<\/p>/);
  assert.match(html, /<aside class="legal-inshort" aria-label="In short"><p class="legal-inshort__label" aria-hidden="true">In short<\/p>\n<ul>\n<li>one<\/li>/);
  assert.ok(!html.includes("<strong>In short"), "the label is not repeated in the text");
  assert.match(html, /<blockquote>\n<p>A quoted address stays a quote.<\/p>\n<\/blockquote>/);
});

test("sections and numbered clauses get stable anchors; the contents list follows the sections", () => {
  const md = [
    "## 1. Who we are",
    "",
    "**1.1 The Foundation.** Text.",
    "",
    "## 6A. Engagement requests (all Partners)",
    "",
    "### 2.1 Information you give us",
    "",
    "## Schedule 1: Details of processing",
    "",
    "## Change log",
  ].join("\n");
  const { html, toc } = renderDocument(md, terms);
  assert.match(html, /<h2 id="s1">1. Who we are<\/h2>/);
  assert.match(html, /<p id="s1-1"><strong>1.1 The Foundation.<\/strong> Text.<\/p>/);
  assert.match(html, /<h2 id="s6a">/);
  assert.match(html, /<h3 id="s2-1">/);
  assert.match(html, /<h2 id="schedule-1-details-of-processing">/);
  assert.deepEqual(toc.map((t) => [t.id, t.num, t.label]), [
    ["s1", "1", "Who we are"],
    ["s6a", "6A", "Engagement requests (all Partners)"],
    ["schedule-1-details-of-processing", "", "Schedule 1: Details of processing"],
    ["change-log", "", "Change log"],
  ]);
});

test("Partner Terms section 10 answers to #talent-data, with a pointer to the full agreement", () => {
  const md = "## 10. Student Data\n\n> **In short:** Use it only to recruit.\n\n**10.1 Scope.** Text.\n";
  const { html, toc } = renderDocument(md, partner);
  assert.match(html, /<h2 id="talent-data">10. Student Data<\/h2>/);
  assert.equal(toc[0].id, "talent-data");
  assert.ok(html.indexOf('class="legal-related"') > html.indexOf("</aside>"), "the pointer follows the summary");
  assert.match(html, /href="\.\/talent-terms\.html">Talent Data Agreement<\/a>/);
});

test("links to our legal pages stay inside the site; everything else is untouched", () => {
  const md = [
    "[a](https://all-ai-network.org/privacy) [b](https://all-ai-network.org/talent-data-agreement)",
    "[c](https://all-ai-network.org/sponsor-donor-terms#s12) [d](https://all-ai-network.org/partner-terms#talent-data)",
    "[e](https://dashboard.all-ai-network.org/settings) [f](https://all-ai-network.org/.well-known/security.txt)",
    "[g](https://all-ai-network.org/about.html) privacy@all-ai-network.org",
  ].join("\n");
  const { html } = renderDocument(md, terms);
  assert.match(html, /href="\.\/privacy\.html">a</);
  assert.match(html, /href="\.\/talent-terms\.html">b</);
  assert.match(html, /href="\.\/sponsor-terms\.html#s12">c</);
  assert.match(html, /href="\.\/partner-terms\.html#talent-data">d</);
  assert.match(html, /href="https:\/\/dashboard\.all-ai-network\.org\/settings">e</);
  assert.match(html, /href="\.\/\.well-known\/security\.txt">f</);
  assert.match(html, /href="https:\/\/all-ai-network\.org\/about\.html">g</);
  assert.match(html, /href="mailto:privacy@all-ai-network\.org"/);
});

test("tables scroll inside their own labelled region and header cells have a scope", () => {
  const md = "## 3. Core providers\n\n| Provider | Role |\n|---|---|\n| **Vercel** | Hosting |\n";
  const { html } = renderDocument(md, terms);
  assert.match(html, /<div class="legal-table-wrap" role="region" tabindex="0" aria-label="Table: 3. Core providers">/);
  assert.match(html, /<th scope="col">Provider<\/th>/);
  assert.ok(!html.includes("__TABLE_LABEL__"));
});

test("a rule right before a section heading is dropped; others stay", () => {
  const { html } = renderDocument("Intro.\n\n---\n\n## 1. One\n\nText.\n\n---\n\nSignature block.\n", terms);
  assert.equal((html.match(/<hr/g) ?? []).length, 1);
});

test("the footer gains a Legal group once, and later runs only refresh it", () => {
  const page = `<footer class="footer">
    <div class="footer__inner">
      <div>
        <p class="footer__legal">
          Content licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="license noopener">CC BY-NC-SA 4.0</a>. Code licensed under MIT.<br />
          Built at MSOE. Maintained by the ALL community.<br />
          <a href="./privacy.html">Privacy Policy</a>
        </p>
      </div>
      <div class="footer__links">
        <ul class="footer__link-col">
          <li><a href="./impact.html">The Network</a></li>
        </ul>
      </div>
    </div>
  </footer>`;
  const once = syncFooter(page);
  assert.ok(once.includes(footerLegalGroup()));
  assert.match(once, /<p class="footer__group-title" id="footer-explore-title">Explore<\/p>\n\s+<ul class="footer__link-col">\n\s+<li><a href="\.\/impact\.html">The Network<\/a><\/li>/);
  assert.ok(!/<br \/>\s*<a href="\.\/privacy\.html">Privacy Policy/.test(once), "the lone link under the brand moves into the group");
  for (const doc of LEGAL_DOCS) assert.ok(once.includes(`href="./${doc.page}.html"`), doc.label);
  assert.equal(syncFooter(once), once, "idempotent");
  assert.equal(syncFooter("<main>no footer</main>"), "<main>no footer</main>");
  assert.throws(() => syncFooter('<footer class="footer"><div class="footer__links"><div>odd</div></div></footer>', "odd.html"), /odd\.html/);
});

test("the current page is marked in its own footer", () => {
  assert.match(footerLegalGroup("privacy"), /href="\.\/privacy\.html" aria-current="page"/);
  assert.equal((footerLegalGroup("privacy").match(/aria-current/g) ?? []).length, 1);
});

test("dates read the way the documents write them", () => {
  assert.equal(longDate("2026-10-12"), "October 12, 2026");
  assert.equal(longDate("2027-01-05"), "January 5, 2027");
});

test("a drafting blank shows on the page, but its private note does not", () => {
  const { out, count } = markTodos('The Foundation is a [[BEN: confirm the state, e.g. "Wisconsin"]] nonstock corporation and [[BEN: other\nnote]].');
  assert.equal(count, 2);
  assert.ok(!out.includes("BEN") && !out.includes("confirm the state") && !out.includes("other"));
  assert.equal((out.match(/data-legal-todo/g) ?? []).length, 2);
});
