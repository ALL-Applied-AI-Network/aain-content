// What Ben asked of the public pages (his notes of Dec 15 2026, section A, plus B3 and B4 wherever the site or the
// legal pages state them). Checks on the HTML, CSS and TS sources, and the Sign Up chooser and the Talk page's topic
// order driven in a small DOM (scripts/mini-dom.mjs), so they run without a browser or a build:
//
//   node --import tsx --test scripts/test-site-pages.mjs        (npm run test:site; also part of npm run validate)
//
// R4_ROOT=<a checkout> runs the same checks against another copy of the repository (used to show each one fails
// on the code before the change). The two B4 tests are a guard, and say so: no sentence on a page states a tier's
// price (since Dec 17 the supporter tiers' picker lists them, checked exactly against the sponsor portal's prices), so
// the second can't fail on either; the first shows the check fires on wrong prices.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MiniDocument, MiniWindow, makeUser } from "./mini-dom.mjs";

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

test("A1: every header has Sign Up (the chooser) and one button, Talk with Us, and no separate Sign in or Find a Chapter", () => {
  assert.ok(navPages.length >= 25, `expected the reader and legal pages to carry the header, found ${navPages.length}`);
  for (const page of navPages) {
    const nav = navOf(read(`site/${page}`));
    const cta = /<div class="nav__cta">([\s\S]*?)<\/div>/.exec(nav)?.[1] ?? "";
    assert.equal((cta.match(/class="nav__cta-btn"/g) ?? []).length, 1, `${page}: the header should have exactly one button`);
    assert.match(cta, /<a [^>]*class="nav__cta-btn"[^>]*>Talk with Us &rarr;<\/a>/, `${page}: the button reads Talk with Us`);
    assert.match(cta, /<a href="\.\/talk\.html(\?topic=[a-z]+)?" class="nav__cta-btn"/, `${page}: the button opens the Talk page`);
    assert.match(cta, /<a [^>]*class="nav__cta-link nav__cta-link--signup"[^>]*\bdata-signup\b[^>]*>Sign Up<\/a>/, `${page}: Sign Up stays beside it and opens the chooser`);
    assert.doesNotMatch(nav, /Find a Chapter/, `${page}: Find a Chapter left the header`);
    assert.doesNotMatch(nav, />Sign in</i, `${page}: the separate Sign in link left the header`);
  }
});

test("A1: the legal page generator writes the same header", () => {
  const gen = read("scripts/build-legal-pages.mjs");
  const nav = /const NAV = `([\s\S]*?)`;/.exec(gen)?.[1] ?? "";
  assert.match(nav, /class="nav__cta-link nav__cta-link--signup" data-signup[^>]*>Sign Up<\/a>/);
  assert.match(nav, /<a href="\.\/talk\.html\?topic=general" class="nav__cta-btn">Talk with Us &rarr;<\/a>/);
  assert.doesNotMatch(nav, /Find a Chapter|>Sign in</);
});

const DOORS = [
  ["I’m a student or chapter officer", "https://dashboard.all-ai-network.org/sign-up", "https://dashboard.all-ai-network.org/sign-in"],
  ["I’m with a company or organization", "https://sponsors.all-ai-network.org/sign-up", "https://sponsors.all-ai-network.org/sign-in"],
];

test("A1: the chooser's two doors, each with its own sign-in", async () => {
  const { SIGN_UP_CHOICES } = await import(pathToFileURL(join(site, "ts/sign-up-choices.ts")).href);
  assert.deepEqual(SIGN_UP_CHOICES.map((c) => [c.who, c.signUp, c.signIn]), DOORS);
  for (const c of SIGN_UP_CHOICES) assert.ok(has(c.mark.replace(/^\.\//, "")), `${c.mark} is in the repository's public/`);
  assert.match(read("site/ts/sign-up.ts"), /mountSignUp\(document, window\)/, "the page entry mounts the chooser");
  assert.match(read("site/vite.config.ts"), /src="\.\/ts\/sign-up\.ts"/, "the build adds the chooser to every page with the header");
});

/* The chooser itself, driven in a small DOM (scripts/mini-dom.mjs): a header with About, a menu toggle and Sign Up,
   then the page. sign-up-chooser.ts takes the document and window as arguments, so this is the real module. */
async function chooserPage({ width = 1440 } = {}) {
  const { mountSignUp, HIDE_AFTER_MS } = await import(pathToFileURL(join(site, "ts/sign-up-chooser.ts")).href);
  const doc = new MiniDocument();
  const win = new MiniWindow();
  doc.documentElement.clientWidth = width;
  const nav = doc.createElement("nav");
  nav.className = "nav";
  nav._rect = { top: 0, bottom: 64, left: 0, right: width, width, height: 64 };
  const about = doc.createElement("a");
  about.href = "./about.html";
  about.textContent = "About";
  const menu = doc.createElement("button");
  menu.className = "nav__toggle";
  const cta = doc.createElement("div");
  cta.className = "nav__cta";
  const signUp = doc.createElement("a");
  signUp.className = "nav__cta-btn";
  signUp.href = "./get-started.html";
  signUp.setAttribute("data-signup", "");
  signUp.setAttribute("aria-expanded", "false");
  signUp.textContent = "Sign Up";
  signUp._rect = { top: 12, bottom: 52, left: width - 140, right: width - 24, width: 116, height: 40 };
  cta.append(signUp);
  nav.append(about, menu, cta);
  const main = doc.createElement("main");
  const students = doc.createElement("a");
  students.href = "./students.html";
  students.textContent = "Students";
  main.append(students);
  doc.body.append(nav, main);
  mountSignUp(doc, win);
  const user = makeUser(doc);
  const panel = () => doc.querySelector("#signup");
  const scrim = () => doc.querySelector(".signup-scrim");
  const isOpen = () => signUp.getAttribute("aria-expanded") === "true" && panel() !== null && !panel().hidden;
  /** let the open ease in, or the close ease out, all the way */
  const settle = () => { win.frames(); win.advance(HIDE_AFTER_MS + 50); };
  return { doc, win, user, about, menu, signUp, students, panel, scrim, isOpen, settle, HIDE_AFTER_MS };
}

test("A1: Sign Up opens the chooser, and each door's links go to its own sign-up and sign-in", async () => {
  const p = await chooserPage();
  assert.equal(p.panel(), null, "nothing is built before the first click");
  const followed = p.user.click(p.signUp);
  assert.equal(followed, false, "a plain click opens the chooser instead of following the link");
  p.settle();
  assert.ok(p.isOpen(), "the chooser is open and Sign Up says so (aria-expanded)");
  assert.ok(p.panel().classList.contains("is-open"));
  assert.equal(p.signUp.getAttribute("aria-controls"), "signup");
  assert.deepEqual(
    p.doc.body.children.map((n) => n.localName + (n.className ? `.${n.className.split(" ")[0]}` : "")),
    ["nav.nav", "div.signup-scrim", "div.signup", "main"],
    "the panel comes right after the header (the scrim just before it), so Tab runs from Sign Up into the doors",
  );
  const opts = p.panel().querySelectorAll(".signup__opt");
  assert.deepEqual(
    opts.map((li) => [li.querySelector(".signup__who").textContent, li.querySelector(".signup__go").href, li.querySelector(".signup__in a").href]),
    DOORS,
    "each door's big link goes to its sign-up, and its own Sign in to its sign-in",
  );
  for (const li of opts) assert.equal(li.querySelector(".signup__in").textContent, "Already have an account? Sign in");
  assert.ok(p.doc.activeElement === opts[0].querySelector(".signup__go"), "focus moves to the first door");
});

test("A1: a new-tab click on Sign Up still follows the link", async () => {
  const p = await chooserPage();
  for (const mod of ["metaKey", "ctrlKey", "shiftKey"]) {
    assert.equal(p.user.click(p.signUp, { [mod]: true }), true, `${mod} click is left to the browser`);
    assert.equal(p.panel(), null);
  }
});

test("A1: Shift+Tab back past Sign Up closes the chooser (and Tab on past the last door does too)", async () => {
  const p = await chooserPage();
  p.user.click(p.signUp);
  p.settle();
  // Shift+Tab from the first door: the Close button, then Sign Up, then the header's links
  p.user.tabTo(p.panel().querySelector(".signup__x"));
  assert.ok(p.isOpen(), "the Close button is part of the chooser");
  p.user.tabTo(p.signUp);
  assert.ok(p.isOpen(), "back on Sign Up, the chooser stays open");
  p.user.tabTo(p.about);
  assert.equal(p.signUp.getAttribute("aria-expanded"), "false", "focus on About closes it");
  p.settle();
  assert.ok(p.panel().hidden, "and it is hidden once it has eased shut");
  assert.ok(p.doc.activeElement === p.about, "focus stays where the visitor took it");
  // the other way: Tab past the last link in the chooser, into the page
  p.user.click(p.signUp);
  p.settle();
  p.user.tabTo(p.panel().querySelectorAll(".signup__in a")[1]);
  assert.ok(p.isOpen());
  p.user.tabTo(p.students);
  p.settle();
  assert.ok(!p.isOpen() && p.panel().hidden, "Tab on into the page closes it");
});

test("A1: Escape closes the chooser and returns focus to Sign Up only from the chooser itself", async () => {
  const p = await chooserPage();
  p.user.click(p.signUp);
  p.settle();
  p.user.key("Escape");
  p.settle();
  assert.ok(!p.isOpen() && p.panel().hidden);
  assert.ok(p.doc.activeElement === p.signUp, "Escape from a door puts focus back on Sign Up");
  // Escape when the chooser is shut does nothing to focus
  p.user.tabTo(p.about);
  p.user.key("Escape");
  assert.ok(p.doc.activeElement === p.about, "focus stays on About");
});

test("A1: closing twice in a row (focus moving out, then the click that moved it) can't hide a chooser reopened at once", async () => {
  const p = await chooserPage();
  p.user.click(p.signUp);
  p.settle();
  // a click on the header's menu toggle: its focus closes the chooser, then the click reaches the document
  p.user.click(p.menu);
  assert.equal(p.signUp.getAttribute("aria-expanded"), "false");
  p.win.advance(Math.floor(p.HIDE_AFTER_MS / 3));
  // and Sign Up again, before the first close has finished easing shut
  p.user.click(p.signUp);
  p.settle();
  p.win.advance(1000);
  assert.ok(p.isOpen(), "the reopened chooser stays open, with Sign Up saying so");
  assert.ok(p.panel().classList.contains("is-open"));
});

test("A1: on a phone the page dims behind the chooser, and a tap on it closes the chooser", async () => {
  const p = await chooserPage({ width: 390 });
  p.user.click(p.signUp);
  p.settle();
  const scrim = p.scrim();
  assert.ok(scrim && !scrim.hidden && scrim.classList.contains("is-open"), "the scrim is shown with the panel");
  assert.equal(scrim.style.getPropertyValue("--signup-scrim-top"), "64px", "it starts under the header");
  assert.equal(scrim.getAttribute("aria-hidden"), "true");
  p.user.click(scrim);
  p.settle();
  assert.ok(!p.isOpen() && p.panel().hidden && scrim.hidden, "a tap on the dimmed page closes the chooser and the scrim");
  const css = read("site/sign-up.css");
  const panelRule = /\n\.signup \{[^}]*\}/.exec(css)?.[0] ?? "";
  assert.match(panelRule, /background: linear-gradient\(180deg, #[0-9a-f]{6}, #[0-9a-f]{6} 60%\)/, "the panel is opaque, so the page can't show through it");
  const phone = /@media \(max-width: 640px\) \{[\s\S]*?\n\}/.exec(css)?.[0] ?? "";
  assert.match(phone, /\.signup-scrim:not\(\[hidden\]\) \{[^}]*background: rgba\(0, 0, 0, \.55\)/, "phones dim the page at 55%");
  assert.match(css, /\n\.signup-scrim \{ display: none; \}/, "wide screens show no scrim");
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
  // the bold label sits on its own line, so the sentence under it starts with a capital
  assert.match(gov, /<b>What collaborating looks like:<\/b> Connecting us to /, "the sentence after the bold label starts with a capital");
  assert.match(gov, /href="\.\/talk\.html\?topic=states"/, "its call to action opens the Talk page on the states topic");
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ""), /href="\.\/states\.html/, "no link on the Supporters page sends people to states.html");
  assert.ok(has("site/states.html"), "states.html itself stays live");
});

test("A3, S13: compute providers get one simple picture, the two kinds of compute pointing to the network of ALL chapters, above the states section", () => {
  const html = read("site/supporters.html");
  const cx = section(html, "compute");
  assert.ok(cx, "the Supporters page has a #compute section");
  assert.ok(html.indexOf('id="compute"') < html.indexOf('id="government"'), "compute comes before the states section");
  const text = words(cx);
  assert.match(text, /Provide Your Technology\. We Have the Infrastructure\./);
  // the picture (Ben, Dec 17): two kinds of compute on one side, the network of ALL chapters on the other
  const flow = /<figure class="su-flow" data-su-flow[\s\S]*?<\/figure>/.exec(cx)?.[0] ?? "";
  assert.ok(flow, "the flow picture");
  const cols = [...flow.matchAll(/<div class="su-flow__col su-flow__col--([a-z]+)"[^>]*>\s*<p class="su-flow__k">([^<]+)<\/p>/g)].map((m) => `${m[1]}: ${m[2]}`);
  assert.deepEqual(cols, ["you: Your technology", "net: ALL chapters"]);
  assert.deepEqual([...flow.matchAll(/data-su-from><span class="su-flow__ic">[\s\S]*?<\/span><b>([^<]+)<\/b>/g)].map((m) => m[1]), ["Cloud compute", "AI models"]);
  // the network: the ALL logo from its file in the middle (the wires end on it), chapters around it
  const net = /<div class="su-net">[\s\S]*?<\/div>/.exec(flow)?.[0] ?? "";
  assert.match(net, /<img class="su-net__logo" src="\.\/public\/all-logo-transparent\.png" alt="" width="449" height="387"[^>]*data-su-hub \/>/, "the ALL logo is the file, not a drawing");
  assert.ok(has("public/all-logo-transparent.png"));
  assert.ok((net.match(/<circle class="su-net__node/g) ?? []).length >= 8, "chapters around the logo");
  assert.match(flow, /<figure class="su-flow" data-su-flow aria-label="Your cloud compute and AI models go to the network of ALL chapters\.">/, "the picture says itself to a screen reader");
  // what Ben asked to drop: the Available Compute card, its badges, the student-team tiles, the lede and the note
  assert.doesNotMatch(cx, /Available Compute|Your GPU hours|Your model API|Listed|Reviewed|data-su-to|su-flow__team|su-flow__hub|Student teams/);
  assert.doesNotMatch(cx, /su-lede|su-cx__note|in the hands of student teams/);
  assert.doesNotMatch(cx, /su-cx__steps|su-cx__st\b/, "no numbered list of steps any more");
  // little text: the heading, the two chips, the two names, the terms and the button
  assert.ok(text.split(" ").length < 60, `the section stays short (${text.split(" ").length} words)`);
  // the student terms a listing is held to, intact, in one short line
  const terms = words(/<p class="su-cx__terms">[\s\S]*?<\/p>/.exec(cx)?.[0] ?? "");
  assert.equal(terms, "Student terms: free for students, no card, no surprise charges, no training on their prompts, no marketing without opt-in.");
  assert.match(cx, /<a class="su-cx__btn" href="\.\/talk\.html\?topic=compute">Tell Us You Want to List<span aria-hidden="true"> &rarr;<\/span><\/a>/, "its call to action opens the Talk page on the compute topic");
  // the note left the section; the Talk page it opens still says when listing opens
  assert.match(read("site/ts/talk.ts"), /compute: \{\n\s+intent: "other",\n\s+lede: "Listing opens once our provider data agreement is ready\. Tell us now and we’ll write when it is\.",/);
  // motion, calm: one light along each wire in turn, only while on screen, nothing moving under reduced motion
  const ts = read("site/ts/aud-support.ts");
  assert.match(ts, /flow\.classList\.toggle\("is-on", es\.some\(\(e\) => e\.isIntersecting\)\)/);
  assert.match(ts, /if \(REDUCED\) return;/);
  const css = read("site/aud-support.css");
  assert.match(css, /\.su-flow\.is-on \.su-flow__run, \.su-flow\.is-on \.su-flow__col \+ \.su-flow__col::before \{ animation: none; \}/);
  assert.doesNotMatch(css, /@keyframes su-(team|tag-a|tag-b)\b/, "no glowing teams or flipping badges left");
});

test("A2, A3: the Talk page has the states and compute topics those buttons open", async () => {
  const { TOPICS } = await import(pathToFileURL(join(site, "ts/talk-topic.ts")).href);
  const ts = read("site/ts/talk.ts");
  for (const t of ["states", "compute"]) {
    assert.ok(TOPICS.includes(t), `TOPICS has ${t}`);
    assert.match(read("site/talk.html"), new RegExp(`<option value="${t}" data-c="#[0-9a-f]{6}" data-title="[^"]+">`), `talk.html's dropdown has ${t}`);
    assert.match(ts, new RegExp(`\\n  ${t}: \\{\\n    intent:`), `WORDS has ${t}`);
    assert.match(ts, new RegExp(`\\n  ${t}: "all-ai-network/`), `BOOKING has ${t}`);
  }
});

test("S7: the address's ?topic= picks the Talk page's dropdown, and every Talk link on the site names a real topic", async () => {
  const { TOPICS, topicFrom } = await import(pathToFileURL(join(site, "ts/talk-topic.ts")).href);
  assert.equal(topicFrom("?topic=states"), "states");
  assert.equal(topicFrom("?topic=region&place=Ohio"), "region");
  assert.equal(topicFrom("https://all-ai-network.org/talk.html?topic=lab#time"), "lab");
  assert.equal(topicFrom("?topic=Compute"), "compute");
  for (const none of ["", "?topic=", "?topic=nope", "?place=Ohio"]) assert.equal(topicFrom(none), "general", `${none || "no query"} opens on something else`);
  // talk.ts chooses the address's topic before anything is shown, and choosing sets the dropdown
  const ts = read("site/ts/talk.ts");
  assert.match(ts, /const asked = topicFrom\(location\.search\);\s*\n\s*choose\(asked, \{ animate: false, fromUser: false \}\);/);
  assert.match(ts, /if \(pick && pick\.value !== t\) pick\.value = t;/);
  // every option is a topic and every topic an option
  const values = [...read("site/talk.html").matchAll(/<option value="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...values].sort(), [...TOPICS].sort());
  // every button on the site that opens the Talk page asks for a topic the dropdown has
  for (const page of pages) {
    for (const m of read(`site/${page}`).matchAll(/href="\.\/talk\.html\?topic=([a-z]+)/g)) assert.ok(TOPICS.includes(m[1]), `${page}: ?topic=${m[1]}`);
  }
  for (const file of readdirSync(join(site, "ts"))) {
    for (const m of read(`site/ts/${file}`).matchAll(/talk\.html\?topic=([a-z]+)/g)) assert.ok(TOPICS.includes(m[1]), `ts/${file}: ?topic=${m[1]}`);
  }
});

test("S7: the Talk page is one panel, the calendar first and the note beside it, with the topic a dropdown in the headline", () => {
  const html = read("site/talk.html");
  assert.doesNotMatch(html, /type="radio"|class="tk-topic"/, "no column of topic cards");
  const h1 = /<h1 class="tk-h1">[\s\S]*?<\/h1>/.exec(html)?.[0] ?? "";
  assert.match(h1, /<label class="tk-h1__l" for="tk-topic">Let&rsquo;s talk about<\/label>/);
  assert.match(h1, /<select class="tk-pick__sel" id="tk-topic" name="topic" data-tk-topic aria-describedby="tk-lede">/);
  assert.deepEqual([...h1.matchAll(/<optgroup label="([^"]+)">/g)].map((m) => m[1]), ["For campuses", "For companies and nonprofits", "For supporters", "Anything else"]);
  assert.equal((h1.match(/<option /g) ?? []).length, 12);
  // with a mouse the select opens the page's own list, built from its options; a phone keeps its own picker
  const menu = read("site/ts/topic-menu.ts");
  assert.match(read("site/ts/talk.ts"), /mountTopicMenu\(pick, pickBox\)/);
  assert.match(menu, /matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)/);
  for (const [, t] of h1.matchAll(/<option value="([a-z]+)"/g)) assert.ok(html.includes(`id="tk-i-${t}"`), `the list has a symbol for ${t}`);
  const panel = /<section class="tk-panel"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
  assert.ok(panel, "one panel");
  const cal = panel.indexOf("data-tk-cal"), note = panel.indexOf("data-tk-form");
  assert.ok(cal > 0 && note > 0, "the panel holds both the calendar and the note");
  assert.ok(cal < note, "the calendar comes first (and so first on a phone)");
  assert.match(panel, /<a class="tk-panel__skip" href="#note">Or send a note/, "a phone can jump from the calendar to the note");
  assert.equal((html.match(/<section class="tk-/g) ?? []).length, 1, "no second card for the time");
  const css = read("site/talk.css");
  assert.match(css, /\.tk-panel \{\n  position: relative; display: grid; grid-template-columns: minmax\(0, 1fr\) auto minmax\(280px, 312px\);/, "side by side: the calendar takes the wide column");
  const phone = css.slice(css.indexOf("@media (max-width: 900px)"));
  assert.match(phone, /\.tk-panel \{ grid-template-columns: minmax\(0, 1fr\); gap: 0; \}/, "stacked on a phone");
  // the booker loads as the page opens, not when scrolled to, and every topic keeps its own booking link
  assert.match(read("site/ts/talk.ts"), /\{ rootMargin: "600px 0px" \}/);
  assert.doesNotMatch(read("site/ts/talk.ts"), /: null,\n/, "every topic has a booking link");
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

/* ───────────────────────────── A5 · the $2,000 ───────────────────────────── */

test("A5: every $2,000 on the site says the decided words: a semester in 2027 with a Lab with ALL, paid at the start of the next while the chapter stays active (Ben, Dec 17: no 4-month wait, never per Lab; Dec 18: 2027 only)", () => {
  const decided = /\$2,000 to your chapter each semester in 2027 that it runs an Innovation Lab with ALL and stays active, paid at the start of the next/;
  assert.match(words(read("site/students.html")), decided, "students page");
  assert.match(words(section(read("site/schools.html"), "organize")), decided, "schools page, the call to action under the platform");
  assert.match(words(read("site/schools.html")), /\$2,000 for every semester in 2027 your chapter runs an Innovation Lab with ALL paid at the start of the next semester if it stays active/, "schools page, the short list");
  for (const page of pages) {
    const text = words(read(`site/${page}`));
    assert.doesNotMatch(text, /active on ALL for 4 months|4 months on ALL|hosts with ALL by 2028/, `${page}: the 4-month wait and the per-Lab wording are gone`);
    for (const m of text.matchAll(/\$2,000[^.]{0,160}/g)) {
      // a career fair's booth cost ($2,000–$10,000, companies.html) is not the chapter's Lab money
      if (!/Innovation Lab/.test(m[0])) continue;
      assert.match(m[0], /semester/, `${page}: "${m[0]}" is paid by the semester`);
      assert.match(m[0], /stays active/, `${page}: "${m[0]}" says the chapter must stay active`);
      assert.match(m[0], /in 2027/, `${page}: "${m[0]}" says 2027 only`);
      assert.doesNotMatch(m[0], /2028/, `${page}: "${m[0]}" names no later year`);
      assert.doesNotMatch(m[0], /per Lab|every Innovation Lab|each Lab|prize pool|\bfee/i, `${page}: "${m[0]}" is never per Lab, names no fee or prize pool`);
    }
  }
});

/* ───────────────────────────── A6, S1 · the supporter tiers (Dec 17: one picker, Free first) ───────────────────────────── */

const TIER_KEYS = ["free", "member", "network", "national", "title"];
const TIER_NAMES = ["Free", "Member", "Network Partner", "National Partner", "Title Partner"];
const SIDES = { free: 4, member: 6, network: 8, national: 10, title: 12 };
const PORTAL = "https://sponsors.all-ai-network.org/guest/sponsorship";
/** The picker's tier cards: [whole, checked, key, gem file's key, name, price, per, Labs] (the match's groups). */
const pickerCards = (band) => [...band.matchAll(/<button type="button" role="radio" aria-checked="(true|false)" tabindex="(?:0|-1)" class="tp-tier" data-tier="([a-z]+)"><img class="tp-tier__gem" src="\.\/public\/brand\/tier-([a-z]+)\.svg" alt="" width="120" height="120"[^>]*\/><span class="tp-tier__name">([^<]+)<\/span><span class="tp-tier__price">([^<]+)(?:<small> ([^<]+)<\/small>)?<\/span><span class="tp-tier__labs">([^<]+)<\/span><\/button>/g)];
/** The picker itself, from its first line to the band's links under it. */
const pickerOf = (band) => band.slice(band.indexOf('<div class="tp rv" data-tier-picker'), band.indexOf('<div class="hp__go rv">'));
test("S1, Dec 17: the landing page's supporter tiers are one picker after the support ask, Free first, in the five gems", () => {
  const html = read("site/index.html");
  const band = section(html, "partners");
  assert.ok(band, "the landing page has a #partners band");
  assert.ok(html.indexOf('id="next"') < html.indexOf('id="partners"'), "it follows Where it's going and its support ask");
  assert.ok(html.indexOf('id="partners"') < html.indexOf('id="start"'), "and comes before the doors and the footer");
  const cards = pickerCards(band);
  assert.deepEqual(cards.map((m) => m[2]), TIER_KEYS, "Free, then the four partnerships, lowest on the left");
  assert.deepEqual(cards.map((m) => m[3]), TIER_KEYS, "each in its own gem");
  assert.deepEqual(cards.map((m) => m[4]), TIER_NAMES);
  assert.deepEqual(cards.filter((m) => m[1] === "true").map((m) => m[2]), ["member"], "the page starts on Member");
  assert.match(band, /<div class="tp__tiers" role="radiogroup" aria-label="Tiers, lowest first">/);
  assert.equal((band.match(/class="hp-btn"/g) ?? []).length, 1, "one button: the picker's");
  assert.doesNotMatch(band, /Become a Partner/, "the band's own button is the picker's now");
  assert.match(html, /<link rel="stylesheet" href="\.\/home-partners\.css" \/>/);
  assert.match(read("site/ts/home.ts"), /mountTierPickers\(\);/, "the home page mounts the picker");
});

test("Dec 18: the tier cubes: each tier a cube with one more dimension than the one below, drawn from the portal's one source, and the picked one turns once", async () => {
  // a square, a cube, a tesseract, a 5-cube, a 6-cube: their outlines have 4, 6, 8, 10 and 12 sides, and a cube in d dimensions has d·2^(d-1) edges
  const DIMS = { free: 2, member: 3, network: 4, national: 5, title: 6 };
  const cube = await import(pathToFileURL(join(site, "ts/tier-cube.ts")).href);
  assert.deepEqual([...cube.CUBE_KEYS], TIER_KEYS, "the five tiers, Free first");
  for (const k of TIER_KEYS) {
    const svg = read(`public/brand/tier-${k}.svg`);
    assert.equal(svg, cube.cubeSvg(k), `tier-${k}.svg is what tier-cube.ts draws (the portal's scripts/build-tier-marks.cjs writes both)`);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 120 120" role="img" aria-label="[^"]+">/, `tier-${k}.svg: the shared box`);
    assert.doesNotMatch(svg, /<script|href="http|xlink:href/, `tier-${k}.svg runs nothing and fetches nothing`);
    assert.doesNotMatch(svg, /animation|<animate|<filter|stdDeviation/, `tier-${k}.svg: still in the file (the turn is the page's), with no filter glow`);
    assert.doesNotMatch(svg, /<image|data:/, `tier-${k}.svg: pure vector, crisp at any size`);
    assert.ok(svg.length < 60 * 1024, `tier-${k}.svg: under 60 KB`);
    const outline = /<polygon points="([^"]+)"/.exec(svg);
    assert.ok(outline && outline[1].trim().split(/\s+/).length === SIDES[k], `tier-${k}.svg: an outline of ${SIDES[k]} sides`);
    const d = DIMS[k];
    assert.equal((svg.match(/<line [^>]*stroke-opacity/g) ?? []).length, d * 2 ** (d - 1), `tier-${k}.svg: all ${d * 2 ** (d - 1)} edges of a ${d}-cube`);
  }
  // the turn: both pages mount it after the picker, and it holds still under reduced motion
  for (const f of ["home.ts", "aud-support.ts"]) assert.match(read(`site/ts/${f}`), /mountTierPickers\(\);\n\s*mountTierTurns\(\);/, `${f}: the turn mounts with the picker`);
  const turn = read("site/ts/tier-turn.ts");
  assert.match(turn, /prefers-reduced-motion: reduce/, "still under reduced motion");
  assert.match(turn, /from "\.\/tier-cube"/, "drawn by the same source as the files");
  // the accents match the materials
  const css = read("site/home-partners.css");
  for (const [k, hex] of [["free", "#c4cad2"], ["member", "#dcb35c"], ["network", "#a77ee0"], ["national", "#3dbb85"], ["title", "#e4ecf5"]]) {
    // --t-rgb is the same colour as --t (the washes and edges use it), so the two can't drift apart
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ");
    assert.match(css, new RegExp(`\\.tp\\[data-tier="${k}"\\], \\.tp-tier\\[data-tier="${k}"\\] \\{ --t: ${hex}; --t-rgb: ${rgb}; \\}`), `${k}: ${hex} (${rgb})`);
  }
  const tierRules = css.split("\n").filter((l) => /data-tier=|^\.tp \{/.test(l)).join("\n");
  for (const old of ["#34d399", "#22d3ee", "#a855f7", "#ec4899", "#e7e5f4"]) assert.ok(!tierRules.includes(old), `no old tier colour ${old} on a tier`);
  // the cubes are the only tier art: no page draws the round 7 crystals' box any more
  for (const page of ["index.html", "supporters.html"]) assert.doesNotMatch(read(`site/${page}`), /tier-[a-z]+\.svg" alt="" width="200" height="230"/, `${page}: no crystals`);
});

test("S1: the band's heading asks Interested in Supporting? with Pick the Tier That's Right for You in neon, and nothing else", () => {
  const band = section(read("site/index.html"), "partners");
  assert.match(band, /<h2 class="v-h2" id="hp-h">Interested in Supporting\? <span class="hp__l2 v-grad">Pick the Tier That&rsquo;s Right for&nbsp;You<\/span><\/h2>/);
  assert.doesNotMatch(band, /The Partner Program|v-eyebrow/, "no kicker");
  assert.doesNotMatch(words(band), /Every tier runs Innovation Labs/, "no line under the heading");
  assert.match(read("site/home-partners.css"), /\.hp__l2 \{ display: block;/, "the neon line sits on its own line");
});

test("Dec 17: the picker's prices are the sponsor portal's, and the page starts where the module does", async () => {
  const tp = await import(pathToFileURL(join(site, "ts/tier-picker.ts")).href);
  // the portal's src/lib/sponsorship.ts TIERS: Free $0 (pay per Lab, up to 3), Member $15,000 with one Lab (up to 3),
  // Network Partner $50,000 with 3 (up to 9), National Partner $100,000 with 4, Title Partner from $250,000 with 10
  assert.deepEqual(tp.TIERS.map((t) => [t.key, t.name, t.price, t.priceLabel, t.from, t.labs, t.maxLabs]), [
    ["free", "Free", 0, "$0", false, 0, 3],
    ["member", "Member", 15_000, "$15,000", false, 1, 3],
    ["network", "Network Partner", 50_000, "$50,000", false, 3, 9],
    ["national", "National Partner", 100_000, "$100,000", false, 4, null],
    ["title", "Title Partner", 250_000, "From $250,000", true, 10, null],
  ]);
  assert.equal(tp.LAB_PRICE, 10_000);
  assert.equal(tp.ADD_LAB_MAX, 20);
  assert.equal(tp.PORTAL, PORTAL);
  assert.equal(tp.COMBINE_LINE, "Add Labs to any tier at $10,000 each, or combine them into one bigger Lab.");
  for (const page of ["index.html", "supporters.html"]) {
    const band = pickerOf(read(`site/${page}`));
    const cards = pickerCards(band);
    assert.deepEqual(cards.map((m) => [m[2], m[5], m[6] ?? null, m[7]]), tp.TIERS.map((t) => [t.key, t.priceLabel, t.labs ? "a school year" : null, t.labs ? `${tp.labsWord(t.labs)} included` : "Pay per Lab"]), `${page}: each card's price and Labs are the module's`);
    // the starting pick, as the module draws it (so the page reads right before the script runs)
    const m = tp.tierOf(tp.START);
    assert.equal(tp.START, "member");
    assert.match(band, new RegExp(`<output class="tp__n" data-tp-labs aria-live="polite">${m.labs}</output>`), `${page}: Member's one Lab`);
    assert.ok(band.includes(`<span class="tp__note" data-tp-note>${tp.noteWords(m)}</span>`), `${page}: what each Lab more costs`);
    assert.ok(band.includes(`<output class="tp__price" data-tp-total aria-live="polite">${tp.totalWords(m, m.labs)}</output><span class="tp__per" data-tp-per>Member · ${tp.perWords(m, m.labs)}</span>`), `${page}: the total`);
    assert.ok(band.includes(`<a class="hp-btn" data-tp-go href="${tp.hrefFor(m, m.labs)}" rel="noopener"><span data-tp-action>${tp.actionWords(m, m.labs)}</span>`), `${page}: the one button opens the portal with the pick`);
    assert.ok(band.includes(`</span>${tp.COMBINE_LINE}</p>`), `${page}: Labs can be combined into one bigger Lab`);
    assert.match(band, /data-tp-less aria-label="One Lab fewer" aria-disabled="true" title="Member includes 1 Lab\."/, `${page}: the − rests at Member's own Lab and says why`);
  }
});

test("Dec 17: a tier puts the Labs back to its own; − and + move them within what it holds; the button keeps the pick", async () => {
  const tp = await import(pathToFileURL(join(site, "ts/tier-picker.ts")).href);
  const t = (k) => tp.tierOf(k);
  // the sums and the words, as the portal's own picker says them
  assert.deepEqual([0, 1, 2, 3, 9].map((n) => tp.totalWords(t("free"), n)), ["$0", "$10,000", "$20,000", "$30,000", "$30,000"], "Free: $10,000 a Lab, up to 3");
  assert.deepEqual([1, 2, 3, 4].map((n) => tp.totalWords(t("member"), n)), ["$15,000", "$25,000", "$35,000", "$35,000"], "Member: $25,000 with two Labs, up to 3");
  assert.equal(tp.totalWords(t("title"), 12), "From $270,000");
  assert.equal(tp.totalWords(t("network"), 0), "$50,000", "never below the tier's own Labs");
  assert.deepEqual([0, 1, 2].map((n) => tp.actionWords(t("free"), n)), ["Start Free", "Request a Lab", "Request 2 Labs"]);
  assert.deepEqual(TIER_KEYS.slice(1).map((k) => tp.actionWords(t(k), t(k).labs)), ["Start Member", "Start Network Partner", "Start National Partner", "Start Title Partner"]);
  assert.deepEqual([0, 2].map((n) => tp.perWords(t("free"), n)), ["Your company account", "2 Labs at $10,000 each"]);
  assert.equal(tp.perWords(t("network"), 5), "5 Labs this school year");
  assert.equal(tp.hrefFor(t("free"), 0), `${PORTAL}?tier=free#partner`);
  assert.equal(tp.hrefFor(t("free"), 2), `${PORTAL}?tier=free&add=2#run-a-lab`, "Free's Labs land on the portal's Labs number");
  assert.equal(tp.hrefFor(t("member"), 3), `${PORTAL}?tier=member&add=2#partner`, "the portal reads ?add= as the Labs on top of the tier's own");
  assert.equal(tp.hrefFor(t("title"), 12), `${PORTAL}?tier=title&add=2#partner`);
  assert.deepEqual(["free", "member", "network", "national", "title"].map((k) => tp.capWords(t(k), t(k).maxLabs ?? 99)), ["Free holds up to 3 Labs. For more, pick Network Partner.", "Member holds up to 3 Labs. For more, pick Network Partner.", "Network Partner holds up to 9 Labs. For more, pick National Partner.", null, null]);
  assert.equal(tp.capWords(t("member"), 2), null, "only at the limit");

  // the picker in a small DOM: the page's markup, driven by clicks and keys
  const doc = new MiniDocument();
  const el = (tag, attrs = {}, text = "") => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
  const root = el("div", { class: "tp", "data-tier-picker": "", "data-tier": "member" });
  const group = el("div", { class: "tp__tiers", role: "radiogroup" });
  const radios = Object.fromEntries(TIER_KEYS.map((k) => [k, el("button", { type: "button", role: "radio", "aria-checked": k === "member" ? "true" : "false", tabindex: k === "member" ? "0" : "-1", "data-tier": k })]));
  group.append(...Object.values(radios));
  const less = el("button", { "data-tp-less": "", "aria-disabled": "true" });
  const more = el("button", { "data-tp-more": "" });
  const labs = el("output", { "data-tp-labs": "" }, "1");
  const note = el("span", { "data-tp-note": "" });
  const cap = el("p", { "data-tp-cap": "", hidden: "" });
  const capText = el("span", { "data-tp-cap-text": "" });
  const up = el("button", { "data-tp-up": "" });
  cap.append(capText, up);
  const total = el("output", { "data-tp-total": "" });
  const per = el("span", { "data-tp-per": "" });
  const go = el("a", { "data-tp-go": "" });
  const action = el("span", { "data-tp-action": "" });
  go.append(action);
  root.append(group, less, labs, more, note, cap, total, per, go);
  doc.body.append(root);
  tp.mountTierPickers(doc);
  const user = makeUser(doc);
  const state = () => ({ tier: root.getAttribute("data-tier"), labs: labs.textContent, total: total.textContent, per: per.textContent, action: action.textContent, href: go.href, less: less.getAttribute("aria-disabled") === "true", more: more.getAttribute("aria-disabled") === "true", cap: cap.hidden ? null : capText.textContent });

  assert.deepEqual(state(), { tier: "member", labs: "1", total: "$15,000", per: "Member · 1 Lab this school year", action: "Start Member", href: `${PORTAL}?tier=member#partner`, less: true, more: false, cap: null });
  user.click(more); user.click(more);
  assert.deepEqual(state(), { tier: "member", labs: "3", total: "$35,000", per: "Member · 3 Labs this school year", action: "Start Member", href: `${PORTAL}?tier=member&add=2#partner`, less: false, more: true, cap: "Member holds up to 3 Labs. For more, pick Network Partner." });
  assert.equal(more.title, "Member holds up to 3 Labs. For more, pick Network Partner.", "the + says why it stops");
  user.click(more);
  assert.equal(labs.textContent, "3", "and stops");
  // See Network Partner: the next tier with the Lab the visitor was reaching for
  user.click(up);
  assert.deepEqual([state().tier, state().labs, state().total, radios.network.getAttribute("aria-checked"), radios.member.getAttribute("aria-checked")], ["network", "4", "$60,000", "true", "false"]);
  // a new tier starts from its own Labs
  user.click(radios.national);
  assert.deepEqual([state().tier, state().labs, state().total, state().less], ["national", "4", "$100,000", true]);
  user.click(radios.free);
  assert.deepEqual(state(), { tier: "free", labs: "0", total: "$0", per: "Free · Your company account", action: "Start Free", href: `${PORTAL}?tier=free#partner`, less: true, more: false, cap: null });
  assert.equal(less.title, "No Labs yet.");
  user.click(more); user.click(more);
  assert.deepEqual([state().labs, state().total, state().action, state().href], ["2", "$20,000", "Request 2 Labs", `${PORTAL}?tier=free&add=2#run-a-lab`]);
  user.click(less);
  assert.deepEqual([state().labs, state().action], ["1", "Request a Lab"]);
  // the arrow keys move the pick, and the focus with it
  user.tabTo(radios.free);
  user.key("ArrowRight");
  assert.deepEqual([state().tier, state().labs, doc.activeElement === radios.member, radios.member.getAttribute("tabindex"), radios.free.getAttribute("tabindex")], ["member", "1", true, "0", "-1"]);
  user.key("End");
  assert.equal(state().tier, "title");
  assert.equal(state().total, "From $250,000");
  user.key("ArrowRight");
  assert.equal(state().tier, "free", "and wraps round");
});

test("A6: no sponsor is named under a tier (the site has no record of who holds which tier)", () => {
  const band = section(read("site/index.html"), "partners");
  const text = words(band);
  // the band's only words: its heading, the five tiers, the Labs, the total, the button and the talk link under it
  const allowed = /^Interested in Supporting\? Pick the Tier That's Right for You Free \$0 Pay per Lab Member \$15,000 a school year 1 Lab included Network Partner \$50,000 a school year 3 Labs included National Partner \$100,000 a school year 4 Labs included Title Partner From \$250,000 a school year 10 Labs included Labs 1 1 Lab included, then \$10,000 each Add Labs to any tier at \$10,000 each, or combine them into one bigger Lab\. Total \$15,000 Member · 1 Lab this school year Start Member Questions first\? Talk with us$/;
  assert.match(text, allowed, `unexpected words in the band: "${text}"`);
  assert.doesNotMatch(band, /<img(?![^>]*public\/brand\/tier-)[^>]*>/, "no logo other than the tier gems");
});

/* ───────────────────────────── B3, B4 · terms and prices wherever the site or the legal pages state them ───────────────────────────── */

const LEGAL = ["terms", "privacy", "cookies", "partner-terms", "talent-terms", "sponsor-terms", "dpa", "subprocessors", "security", "accessibility", "event-code-of-conduct"];

test("B3: no page offers a membership longer than one school year", () => {
  const multiYear = /\b(?:two|three|2|3)[- ]years?\b(?:[^.]{0,40}\b(?:term|commitment|membership|partner))|\bmulti-?year\b|longer term|unless the tier shows/i;
  for (const page of pages) {
    const text = words(read(`site/${page}`));
    // other uses of years (record keeping, how long a club ran) are fine; a membership or tier term is not. Left for
    // Ben: the Sponsor and Donor Terms 3.10 Network Supporter gift, whose agreed annual amount "holds for three
    // years". It is a gift, not a Partner Program tier, and binds no one to give again; whether B3 covers it is his call.
    for (const m of text.matchAll(new RegExp(multiYear.source, "gi"))) {
      assert.fail(`${page}: "${text.slice(Math.max(0, m.index - 80), m.index + 120)}"`);
    }
  }
  const partner = words(read("site/partner-terms.html"));
  assert.match(partner, /17\.1 Term\.[^]*?which is one school year for every tier/, "Partner Terms 17.1: every tier is one school year");
});

test("B3: the Partner Terms that changed carry the new version and date, and the sitemap says so", () => {
  const html = read("site/partner-terms.html");
  assert.match(html, /Effective <time datetime="2026-12-17">December 17, 2026<\/time>/);
  assert.match(html, /Version 2026-12-17/);
  assert.match(read("public/sitemap.xml"), /<loc>https:\/\/all-ai-network\.org\/partner-terms<\/loc>\s*<lastmod>2026-12-17<\/lastmod>/);
});

/**
 * Problems with a tier price in some text (B4): Member is $15,000 with one Lab included, a Lab added to a tier is
 * $10,000, and Member with two Labs comes to $25,000. A sentence that names Member and a price must say $15,000 (or
 * $25,000 with two Labs), a Lab's own price must be $10,000, and Member never includes two Labs.
 */
function tierPriceProblems(text) {
  const out = [];
  const labPrice = /\$(\d[\d,]*)\s*(?:each|per Lab|a Lab|for each Lab)\b|\bLabs? at \$(\d[\d,]*)/g;
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    for (const m of sentence.matchAll(labPrice)) {
      if ((m[1] ?? m[2]) !== "10,000") out.push(`a Lab at $${m[1] ?? m[2]}, not $10,000: "${sentence}"`);
    }
    if (!/\bMembers?\b/.test(sentence)) continue;
    if (/\b(?:two|2) Labs included\b/i.test(sentence)) out.push(`Member includes one Lab, not two: "${sentence}"`);
    const tierPrices = [...sentence.replace(labPrice, " ").matchAll(/\$(\d[\d,]*)/g)].map((m) => m[1]);
    for (const price of tierPrices) {
      const ok = price === "15,000" || (price === "25,000" && /\b(?:two|2) Labs\b/.test(sentence));
      if (!ok) out.push(`a Member price of $${price}: "${sentence}"`);
    }
  }
  return out;
}

test("B4 (a guard): the price check catches a wrong Member price, a wrong Lab price and two Labs included", () => {
  // no sentence on a site or legal page states a tier's price today (the supporter tiers' picker lists them, checked
  // exactly above; the legal pages point to the sponsor portal), so the check on the pages below can only guard; these
  // lines show it fires on the old prices and passes the new ones
  for (const bad of [
    "Member: $25,000 a year, 2 Labs included.",
    "Members start at $20,000 for the school year.",
    "Add Labs at $12,000 each.",
    "Run a Lab for $8,000 per Lab.",
  ]) assert.notDeepEqual(tierPriceProblems(bad), [], `flags "${bad}"`);
  for (const good of [
    "Member starts at one Lab for $15,000.",
    "Members can add Labs at $10,000 each and reach $25,000 with two Labs.",
    "Run a Lab: $10,000 a Lab.",
    "Each side's liability is capped at the greater of $10,000 and the fees you paid ALL.",
  ]) assert.deepEqual(tierPriceProblems(good), [], `passes "${good}"`);
});

test("B4 (a guard): no page states a Member price or Labs per tier other than $15,000 with one Lab, Labs at $10,000", () => {
  // the supporter tiers' picker lists every tier's price side by side, so its words are checked exactly against the
  // sponsor portal's prices (the Dec 17 tests above); every other sentence on every page goes through the guard
  const withoutPicker = (html) => html.replace(pickerOf(html), " ");
  for (const page of pages) assert.deepEqual(tierPriceProblems(words(withoutPicker(read(`site/${page}`)))), [], page);
  assert.ok(pickerOf(read("site/index.html")) && pickerOf(read("site/supporters.html")), "the picker is found on both pages");
});

/* ───────────────────────────── S2 to S13 · Ben's round 5 notes (Dec 16 2026) ───────────────────────────── */

test("S2: the Students page says how many students tackled the Lab's problems, in the About page's numbers", () => {
  const text = words(read("site/students.html"));
  assert.match(text, /Rockwell Automation, NVIDIA, and OpenAI had over 400 students sign up to tackle their industry problems for a \$28K prize pool\./);
  assert.doesNotMatch(text, /sponsored the fall 2026 Physical AI Innovation Lab/);
  // never invent: both numbers are the ones the About page already states for that Lab
  const about = words(read("site/about.html"));
  assert.match(about, /with a \$28K prize pool\. 400\+ students signed up/);
});

test("S3: the Students page says resumes, not applications", () => {
  const html = read("site/students.html");
  // the source link's address keeps its own words; everything a reader sees says resume
  const text = words(html.replace(/href="[^"]*"/g, ""));
  assert.doesNotMatch(text, /\bapplications?\b/i, "no application(s) left in the words");
  assert.match(text, /About 11,000 resumes are sent on LinkedIn every minute\./);
  assert.match(text, /resumes sent on LinkedIn since you opened this page\./);
  assert.match(text, /your resume lands in an ever-growing pile\./);
  assert.match(text, /you are the resume that lights up\./);
});

test("S4: every Start a Chapter on the site goes straight to the dashboard's sign-up for starting a chapter", async () => {
  const { START_A_CHAPTER } = await import(pathToFileURL(join(site, "ts/start-chapter.ts")).href);
  // aain-api: /sign-up?role=officer is the self-serve Start a chapter path; a new account lands in /me/start-chapter
  assert.equal(START_A_CHAPTER, "https://dashboard.all-ai-network.org/sign-up?role=officer");
  const esc = START_A_CHAPTER.replace(/[.?]/g, "\\$&");
  const starts = /Start a Chapter|Start one|Start Onboarding|Start from Scratch|Create or Claim Your Chapter/;
  let seen = 0;
  for (const page of pages.filter((p) => p !== "toolkit.html")) {
    const html = read(`site/${page}`).replace(/<!--[\s\S]*?-->/g, "");
    for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
      if (!starts.test(words(m[2]))) continue;
      seen++;
      assert.match(m[1], new RegExp(`href="${esc}"`), `${page}: "${words(m[2])}" links to the dashboard's Start a chapter sign-up`);
    }
    assert.doesNotMatch(html, /href="\.\/start-a-chapter\.html(?:\?[^"#]*)?"/, `${page}: no link to the old page itself (its #playbooks and #workshops parts stay)`);
  }
  assert.ok(seen >= 15, `found the site's Start a Chapter links (${seen})`);
  // the links the pages write from script use the same address
  for (const ts of ["aud-students.ts", "impact-page.ts"]) {
    const src = read(`site/ts/${ts}`);
    assert.match(src, /import \{ START_A_CHAPTER \} from "\.\/start-chapter";/, `${ts} imports the address`);
    assert.doesNotMatch(src, /start-a-chapter\.html/, `${ts} no longer writes the old page's address`);
  }
  assert.match(read("scripts/build-legal-pages.mjs"), new RegExp(`<a href="${esc}" rel="noopener">Start a Chapter</a>`), "the legal pages' footer");
  // the old page keeps working at its address (redirects and old links)
  assert.ok(has("site/start-a-chapter.html"));
  assert.match(read("site/toolkit.html"), /url=\.\/start-a-chapter\.html/);
});

test("S5: the Students profile fills in on a loop, LinkedIn and GitHub connecting, and stays wired to the companies", () => {
  const html = read("site/students.html");
  assert.match(words(html), /ALL AI Network watches your progress to help you get hired\./, "the heading");
  const at = [...html.matchAll(/data-st-at="(\d+)"/g)].map((m) => Number(m[1]));
  const last = Math.max(...at);
  for (let n = 1; n <= last; n++) assert.ok(at.includes(n), `something happens at step ${n}`);
  assert.match(html, /st-link--li" data-st-at/); assert.match(html, /st-link--gh" data-st-at/);
  const ts = read("site/ts/aud-students.ts");
  assert.match(ts, /\[data-st-prof\][\s\S]*function initProfile/, "the lines to the companies start at the same card");
  assert.match(ts, /if \(!stage \|\| !card \|\| !IO \|\| REDUCED\) return;/, "reduced motion keeps the finished card");
});

test("S6: the Schools overview invites schools that already run hands-on projects to connect, on the Talk page's chapter topic", () => {
  const why = section(read("site/schools.html"), "why");
  assert.match(words(why), /If your school already does hands-on projects with companies, we'd love to connect about how ALL AI Network's platform can help run and scale those projects\./);
  assert.match(why, /<a class="sc-inline" href="\.\/talk\.html\?topic=chapter">connect<\/a>/, "connect opens the booking page on Start or run a chapter");
  assert.doesNotMatch(words(why), /consulting for companies|ALL becomes the backend/);
  // the topic exists and has a scheduler
  assert.match(read("site/ts/talk.ts"), /\n  chapter: "all-ai-network\/[a-z-]+",/);
});

test("S8: each principle has one card, and its section opens on a slim tab wired to that card, never a second copy of it", () => {
  const html = read("site/schools.html");
  assert.equal((section(html, "why").match(/<article class="sc-arm"/g) ?? []).length, 2, "the overview's two cards");
  for (const [id, n, name, other, clip] of [["organize", "01", "Organize events", "#connections", "lab-room"], ["connections", "02", "Connect students", "#organize", "lab-demos"]]) {
    const part = section(html, id);
    assert.match(part, new RegExp(`<div class="sc-tab" data-sc-tab>\\s*<div class="sc-in sc-tab__in">\\s*<span class="sc-tab__node" aria-hidden="true">${n}</span>\\s*<h2 class="sc-tab__t" id="[^"]+">${name}</h2>`), `#${id} opens on its tab`);
    assert.match(part, new RegExp(`<a class="sc-tab__to" href="${other}">`), `#${id}'s tab jumps to the other part`);
    assert.doesNotMatch(part, new RegExp(`sc-div|clips/${clip}\\.`), `#${id} repeats neither its card nor the card's footage`);
    assert.equal((part.match(new RegExp(name, "g")) ?? []).length, 1, `#${id} names its principle once`);
  }
  const css = read("site/aud-schools.css");
  assert.doesNotMatch(css, /\.sc-div/, "the repeated-card bar's styles are gone");
  assert.match(css, /\.sc-tab \{ position: sticky; top: var\(--nav-height, 56px\);/, "the tab holds under the header while its part is read");
  const ts = read("site/ts/aud-schools.ts");
  assert.match(ts, /sc-wire--feed/, "the first card's wire carries on down into its section's tab");
  assert.match(ts, /\n  mountTabs\(\);/, "the tabs' line follows the reading");
});

test("S9: Organize events is one statement (the platform with what our team does), then the $2,000 and Start a Chapter, then What's your experience?", () => {
  const org = section(read("site/schools.html"), "organize");
  const at = (needle) => { const i = org.indexOf(needle); assert.ok(i >= 0, `#organize has ${needle}`); return i; };
  // one statement: the scene's pieces each say what the platform does and what our team does with you
  const tags = [...org.matchAll(/<figcaption class="sc-piece__tag"><b>([^<]+)<\/b><span>([^<]+)<\/span><\/figcaption>/g)].map((m) => `${m[1]}: ${m[2].replace(/&nbsp;/g, " ")}`);
  assert.deepEqual(tags, [
    "Track attendance: Members scan in at the door.",
    "Your chapter site: Events and RSVPs, always up to date.",
    "Sponsored events and Labs: Find sponsors on the network for any event, free. For a Lab, our team organizes it with you.",
    "Manage funding: Gifts, reimbursements and prizes in one place. We take $0.",
  ]);
  // how easy a Lab is: the sponsored events card runs one from Organize with ALL to the day (no request menu, Dec 17)
  const steps = [...org.matchAll(/<span class="sc-lab__t">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deepEqual(steps, ["Organize with ALL", "Sponsors", "Problem statement", "Prizes", "Lab day"]);
  assert.ok(at("data-sc-track") > at('class="sc-piece sc-piece--req"') && at("data-sc-track") < at('class="sc-piece sc-piece--fund"'), "the Lab's steps are inside the sponsored events card");
  assert.doesNotMatch(org, /sc-helps|sc-onb|sc-team__k|sc-sub\b/, "no separate list of features or of what we help with");
  // then the ask, then the experience
  assert.ok(at("data-sc-desk") < at("data-sc-cash") && at("data-sc-cash") < at("sc-exp"), "statement, then the $2,000, then the experience");
  const cash = /<div class="sc-cash rv" data-sc-cash>[\s\S]*?<\/div>/.exec(org)[0];
  assert.match(cash, /href="https:\/\/dashboard\.all-ai-network\.org\/sign-up\?role=officer"[^>]*><span class="sc-go__t">Start a Chapter</);
  assert.match(words(org), /What's your experience\? Watch a Lab, read the playbooks\./);
  assert.ok(at("sc-exp") < at('class="sc-recent') && at('class="sc-recent') < at("sc-books"), "answered by the Lab film and the playbooks");
  // the Lab loops only while on screen and holds still under reduced motion
  const ts = read("site/ts/aud-schools.ts");
  assert.match(ts, /if \(REDUCED \|\| !\("IntersectionObserver" in window\)\) \{ show\(1, false\); return; \}/);
  assert.match(read("site/aud-schools.css"), /\.sc-lab__track li\.is-now \.sc-lab__dot::after, \.sc-feed__row\.is-new, \.sc-feed__row\.is-new \.sc-feed__ok \{ animation: none; \}/);
});

test("S10: the Schools map heads with the About page's chapter count and and growing, both in neon", () => {
  const html = read("site/schools.html");
  const spread = section(html, "spreading");
  const n = /<b data-live="chapters">(\d+)<\/b>/.exec(read("site/about.html"))?.[1];
  assert.ok(n, "the About page states the count");
  // three chapters are outside the US (Athens, Madrid, Edmonton), so the line doesn't put them all in it
  assert.match(spread, new RegExp(`<h2 class="sc-h2 sc-spread__h"><span class="sc-grad" data-sc-chapters>${n}</span> Chapters across the US and beyond, <em>and&nbsp;growing\\.</em></h2>`));
  assert.doesNotMatch(words(spread), /from UC Berkeley to NC State/i);
  // live: the same number the About page shows, the dashboard's chapters_active
  const ts = read("site/ts/aud-schools.ts");
  assert.match(ts, /const n = data\.stats\?\.chapters_active;/);
  assert.match(ts, /querySelectorAll<HTMLElement>\("\[data-sc-chapters\]"\)/);
  assert.match(read("site/ts/about-page.ts"), /d\.stats\?\.chapters_active/);
});

test("S12: Pick the help that fits you gains a fifth way, Back us financially, which leads into the tiers right under it", () => {
  const html = read("site/supporters.html");
  const help = section(html, "help");
  const ways = [...help.matchAll(/<h3 class="su-way__t">([^<]+)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(ways, ["Make an introduction", "Speak at an event", "Sponsor a Lab", "Bring ALL to a new region", "Back us financially"]);
  const fund = /<li class="su-step su-step--big su-step--fund">[\s\S]*?<\/li>/.exec(help)?.[0] ?? "";
  assert.match(fund, /<a class="su-way__go" href="#tiers">Pick a tier/, "it leads to the tiers");
  assert.match(fund, /The biggest step/, "the stair's end");
  assert.equal((help.match(/su-step--big/g) ?? []).length, 1, "one biggest step");
  assert.deepEqual([...fund.matchAll(/public\/brand\/tier-([a-z]+)\.svg/g)].map((m) => m[1]), TIER_KEYS, "its picture is the five tier gems, lowest first");
  assert.match(read("site/aud-support.css"), /\.su-ways__grid \{[^}]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/, "five steps across");
  // the tiers: the home page's band, right after the stair
  const tiers = section(html, "tiers");
  assert.ok(tiers, "the Supporters page has a #tiers section");
  const at = (id) => html.indexOf(`id="${id}"`);
  assert.ok(at("help") < at("tiers") && at("tiers") < at("compute"), "right under Pick the help that fits you");
  const home = section(read("site/index.html"), "partners");
  assert.ok(pickerOf(tiers).length > 1000, "the picker is there");
  assert.equal(pickerOf(tiers), pickerOf(home), "the same picker as the home page, its button opening the portal with the pick");
  assert.match(words(tiers), /^Interested in Supporting\? Pick the Tier That's Right for You Free \$0 Pay per Lab Member [^]*? Start Member Or give any amount$/);
  assert.match(read("site/ts/aud-support.ts"), /mountTierPickers\(\);/, "the Supporters page mounts the picker");
  assert.match(html, /<link rel="stylesheet" href="\.\/home-partners\.css" \/>/);
  // the stair's line reaches the fifth step on every layout (rows of any length, then a snake on tablets)
  assert.match(read("site/ts/aud-support.ts"), /const snake = !vertical && rows\.length > 1;/);
});

/* ───────────────────────────── Dec 17 2026 · one donation page, and officers host their events ───────────────────────────── */

test("Donate: every footer opens the one donation page, which posts to the dashboard and needs no account", async () => {
  for (const page of pages.filter((p) => footerOf(read(`site/${p}`)))) {
    assert.match(footerOf(read(`site/${page}`)), /<li><a href="\.\/donate\.html">Donate<\/a><\/li>/, `${page}: the footer's Donate`);
  }
  assert.match(read("scripts/build-legal-pages.mjs"), /<li><a href="\.\/donate\.html">Donate<\/a><\/li>/);
  assert.match(read("site/vite.config.ts"), /donate: resolve\(__dirname, "donate\.html"\)/, "the build includes the page");
  const html = read("site/donate.html");
  assert.match(html, /<form class="gv-form"[^>]*action="https:\/\/dashboard\.all-ai-network\.org\/api\/public\/foundation-gift" method="post"/);
  for (const name of ["amount", "custom", "method", "cover"]) assert.match(html, new RegExp(`name="${name}"`), `the field the dashboard reads: ${name}`);
  assert.match(words(html), /501\(c\)\(3\) nonprofit, EIN 42-3604980/);
  for (const m of html.matchAll(/(?:src|poster)="\.\/public\/([^"]+)"/g)) assert.ok(has(`public/${m[1]}`), `${m[1]} is in public/`);
  // every reason the dashboard can send back has words on the page
  const ts = read("site/ts/donate.ts");
  for (const reason of ["amount", "too_large", "busy", "unavailable", "failed"]) assert.match(ts, new RegExp(`\\n  ${reason}: "`), reason);
});

test("Donate: the fee sums match the dashboard's (src/lib/donation-fees.ts)", async () => {
  const f = await import(pathToFileURL(join(site, "ts/gift-fees.ts")).href);
  assert.deepEqual([f.feeCents("card", 10000), f.feeCents("bank", 10000), f.feeCents("bank", 10_000_00)], [250, 230, 650]);
  assert.deepEqual([f.coverCents("card", 10000), f.coverCents("bank", 10000)], [256, 232]);
  for (const g of [100, 137, 2500, 9999, 50000, 62500, 500000, 4_000_000]) for (const m of ["card", "bank"]) {
    const add = f.coverCents(m, g), left = (x) => g + x - f.feeCents(m, g + x);
    assert.ok(left(add) >= g && left(add - 1) < g, `${m} ${g}: ${add} is the least that leaves the whole gift`);
  }
  assert.deepEqual(["250", "$1,000.50", "0.5"].map(f.parseCents), [25000, 100050, 50]);
  assert.ok(["-5", "1e5", "12.345", ""].every((v) => Number.isNaN(f.parseCents(v))));
});

test("Officers host their events and ALL helps organize: no page says ALL runs a Lab or the day (Ben, Dec 17)", () => {
  for (const page of pages) {
    const said = words(read(`site/${page}`));
    assert.doesNotMatch(said, /(our|ALL's) team (runs|running) (?!for Partner)|we run (sponsored|the rest)|running the day|runs (each|the) Lab with/i, page);
  }
  assert.match(words(read("site/terms.html")), /The Chapter remains the host\. ALL does not staff or supervise in-person events/);
});

/* ───────────────────────────── Dec 17 · one sponsor section on every event, and $2,000 ───────────────────────────── */

test("Sponsors on every event (Ben, Dec 17): no page or playbook names the retired request menus, and the $2,000 replaces the $4,000 everywhere", () => {
  const books = readdirSync(join(root, "playbooks"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `playbooks/${d.name}/index.md`).filter(has);
  assert.ok(books.length >= 6, "the six playbooks");
  const retired = /Request From the ALL Network|Sponsors → Requests|File a request|You request it|Ask the network|request to ALL|request with ALL|works your requests|helps you find speakers|asking ALL for a sponsor/;
  for (const f of [...pages.map((p) => `site/${p}`), ...books, "playbooks/PLAYBOOK-STYLE.md", "site/ts/talk.ts"]) {
    const text = f.endsWith(".html") ? words(read(f)) : read(f);
    assert.doesNotMatch(text, retired, `${f}: no retired request menu`);
    assert.doesNotMatch(text, /\$4,000|\$4K\b/, `${f}: the Lab money is $2,000 now`);
  }
  // the count-ups read the attribute, so it moves with the words
  const schools = read("site/schools.html");
  assert.equal((schools.match(/data-sc-n="2000">\$2,000</g) ?? []).length, 2, "both of the schools page's figures count up to 2,000");
  assert.doesNotMatch(schools, /data-sc-n="4000"/);
  // where a playbook names the money, it says the decided rule too: a semester with a Lab with ALL's team, paid at the
  // start of the next while the chapter stays active, one a semester, in 2027 only; never per Lab, no 4-month wait
  for (const f of books) {
    const text = read(f).replace(/\s+/g, " ");
    // the old rule's wording only: a playbook may still say "four months" or "per Lab" about something else
    assert.doesNotMatch(text, /active (on ALL )?for (4|four) months|(4|four) months on ALL|once it has been active/i, `${f}: no 4-month wait`);
    for (const m of text.matchAll(/\$2,000[^.]{0,160}/g)) assert.doesNotMatch(m[0], /per Lab|every Innovation Lab|each Lab|\bfee/i, `${f}: "${m[0]}" is never per Lab`);
  }
  assert.match(read("playbooks/innovation-labs/index.md").replace(/\s+/g, " "), /\*\*Your chapter's \$2,000\.\*\* Each semester in 2027 that your chapter organizes an Innovation Lab with ALL's team and stays active, it gets \$2,000 at the start of the next one\. That's one \$2,000 a semester, however many Labs\. Active means 10 members who took part in an event this school year and an upcoming event on the calendar, even a draft\. When the next semester starts, your members carry over, so in its first four weeks the chapter only needs an upcoming event on the calendar\./, "the start check: members carry over, and an upcoming event in the new semester's first four weeks is enough");
  assert.match(read("playbooks/innovation-labs/index.md"), /\*\*Organize This With ALL's Team\*\* has ALL's team find the sponsor, write the problem statements with you and work out the funding\./);
  assert.match(read("playbooks/speaker-series/index.md"), /\*\*Add a Sponsor\*\* in the event's \*\*Sponsors\*\* section searches the companies on ALL/, "a speaker comes from the network's companies, with no request to ALL");
  // start a chapter: the kit's third tab is the event's Sponsors section, and the network card says so
  const start = read("site/start-a-chapter.html");
  assert.match(start, /<span class="kit__n">03<\/span><span class="kit__t">Sponsors<\/span>/);
  assert.match(words(start), /A sponsor section on every event\. Pick a company on ALL and our team introduces you, or add a contact of your own\. It's free on every event\./);
  assert.match(words(section(start, "sponsors")), /Sponsors on every event Each event has a Sponsors section\./);
  // the narrative: the tools and finding sponsors are free; our team organizes sponsored Labs with the chapter
  assert.match(words(read("site/students.html")), /Find speakers and sponsors among the companies on ALL, free\./);
  assert.match(read("site/ts/talk.ts"), /lede: "Every tool to run your events is free, and so is finding sponsors on the network\. Our team organizes sponsored Labs with your chapter, at no cost to it\."/);
});

test("Terms 5.1 and 6.1 follow the event's Sponsors section (built from collateral/legal, Dec 17)", () => {
  const terms = words(read("site/terms.html"));
  assert.match(terms, /publishing its first event, checking in its first members and adding a sponsor to an event\. When those steps are done/);
  assert.match(terms, /On any of its events, a Chapter can add the companies it would like as sponsors: a company on the Platform, which ALL's team may then introduce to the Chapter, or a company the Chapter contacts itself\. Adding a company does not by itself make it an Event Sponsor\./);
  assert.match(terms, /For a project event the Chapter chooses to organize with ALL's team, such as an Innovation Lab, ALL's team also helps the Chapter organize it/);
  assert.doesNotMatch(terms, /asking ALL for a sponsor|judges, speakers and mentors/);
  assert.match(terms, /Version 2026-12-17/, "the version line stays");
});

test("Find your chapter (Ben, Dec 17): each row shows the chapter's own logo and brand colour from the feed, and today's look without them", async () => {
  const { brandColour, brandStyle, markHtml, logoOf, contrast, parseHex, dropLogo, GROUND, MIN_CONTRAST, SETTINGS_DEFAULTS } = await import(pathToFileURL(join(site, "ts/chapter-brand.ts")).href);
  // the feed before the dashboard deploys has no logo_url or theme colours; null means the same: initials, the cyan
  for (const bare of [{ name: "MSOE AI Club" }, { name: "MSOE AI Club", logo_url: null, theme_primary: null, theme_accent: null }]) {
    assert.equal(brandStyle(bare), "");
    assert.equal(markHtml(bare, "MSOE"), '<span class="st-ch__mk" aria-hidden="true">MSOE</span>');
  }
  // a logo: a fixed box, lazy, named for the chapter; the tile keeps the initials for a logo that fails to load
  const tile = markHtml({ name: "ROAR & Co", logo_url: " https://abc.supabase.co/storage/v1/object/public/hub-assets/roar.png " }, "ROAR");
  assert.equal(tile, '<span class="st-ch__mk st-ch__mk--logo" aria-hidden="true" data-mk="ROAR"><img class="st-ch__logo" src="https://abc.supabase.co/storage/v1/object/public/hub-assets/roar.png" alt="ROAR &amp; Co" width="44" height="44" loading="lazy" decoding="async" /></span>');
  // only a well-formed https address is drawn
  for (const bad of ["http://example.org/a.png", "javascript:alert(1)", "/hub/logo.png", "data:image/png;base64,AAAA", "   ", 42]) assert.equal(logoOf({ name: "x", logo_url: bad }), null, String(bad));
  assert.doesNotMatch(markHtml({ name: "x", logo_url: 'https://a.org/x.png" onerror="alert(1)' }, "X"), /" onerror=/, "a quote in the address can't leave the attribute");
  // colours: a brand colour that already stands off the dark ground is kept as it is (alpha dropped)
  const ground = parseHex(GROUND);
  assert.equal(brandColour("#ffc72c", null).hex, "#ffc72c");
  assert.equal(brandColour("#ffc72c80", null).hex, "#ffc72c");
  assert.equal(brandStyle({ name: "x", theme_primary: "#ffc72c" }), "--ch:#ffc72c;--ch-rgb:255, 199, 44;--ch-ink:#0b0b0d");
  // a dark one (a school navy, a maroon) is lifted, same hue, until it stands 4.5:1 off the ground
  for (const [dark, channel] of [["#002855", 2], ["#7a0019", 0], ["#0000ff", 2], ["#c5050c", 0]]) {
    const b = brandColour(dark, null);
    assert.notEqual(b.hex, dark, `${dark} is lifted`);
    assert.ok(contrast(parseHex(b.hex), ground) >= MIN_CONTRAST, `${dark} → ${b.hex} stands ${MIN_CONTRAST}:1 off the ground`);
    const rgb = parseHex(b.hex);
    assert.equal(rgb.indexOf(Math.max(...rgb)), channel, `${dark} → ${b.hex} keeps its hue`);
  }
  // a colour already visible wins over one that has to be lifted; a grey, black or white is skipped for the other one
  assert.equal(brandColour("#002855", "#ffc72c").hex, "#ffc72c");
  assert.equal(brandColour("#000000", "#ffc72c").hex, "#ffc72c");
  assert.equal(brandColour("#000000", "#ffffff"), null, "no colour left: the row keeps the cyan");
  assert.equal(brandColour("navy", "#12345"), null);
  // a near-black slate is a black, not a blue to lift (HSL alone calls #111827 a colour)
  for (const slate of ["#111827", "#1f2937", "#0b1220", "#0a0000", "#fefce8"]) assert.equal(brandColour(slate, null), null, slate);
  assert.equal(brandColour("#111827", "#ffc72c").hex, "#ffc72c");
  // a chapter that never picked its colours still holds the dashboard's two defaults: that is no colour, so the cyan
  assert.deepEqual(SETTINGS_DEFAULTS, { primary: "#4f8fea", accent: "#a855f7" });
  assert.equal(brandStyle({ name: "x", theme_primary: "#4f8fea", theme_accent: "#a855f7" }), "");
  assert.equal(brandStyle({ name: "x", theme_primary: "#4F8FEA", theme_accent: "#a855f7ff" }), "", "in any case, with or without alpha");
  assert.equal(brandColour("#4f8fea", "#ffc72c").hex, "#ffc72c", "a chapter that only changed its accent gets its accent");
  assert.equal(brandColour("#ffc72c", "#a855f7").hex, "#ffc72c");
  assert.equal(brandColour("#333333", "#a855f7"), null, "a grey primary and the default accent: no colour of its own");
  // whatever sits on a fill of the colour (the initials, lit) reads on it
  for (const c of ["#002855", "#ffc72c", "#c5050c", "#7a0019", "#22d3ee", "#ec4899"]) {
    const b = brandColour(c, null);
    assert.ok(contrast(parseHex(b.ink), parseHex(b.hex)) >= 4.5, `${b.ink} on ${b.hex}`);
  }
  // a logo that fails to load gives its tile back to the initials
  const doc = new MiniDocument();
  const mk = doc.createElement("span");
  mk.className = "st-ch__mk st-ch__mk--logo";
  mk.dataset.mk = "ROAR";
  const img = doc.createElement("img");
  img.className = "st-ch__logo";
  mk.append(img);
  dropLogo(img);
  assert.equal(mk.textContent, "ROAR");
  assert.ok(!mk.classList.contains("st-ch__mk--logo") && !mk.contains(img));
  // the list draws each row through them and catches a logo's error on the way down
  const ts = read("site/ts/aud-students.ts");
  assert.match(ts, /import \{ brandStyle, dropLogo, markHtml \} from "\.\/chapter-brand";/);
  assert.match(ts, /logo_url\?: string \| null; theme_primary\?: string \| null; theme_accent\?: string \| null;/);
  assert.match(ts, /<li class="st-ch\$\{brand \? " st-ch--brand" : ""\}" data-slug="\$\{esc\(c\.slug\)\}" data-q="\$\{esc\(q\)\}"\$\{brand \? ` style="\$\{brand\}"` : ""\}>/);
  assert.match(ts, /\$\{markHtml\(c, markOf\(c\.name\)\)\}/);
  assert.match(ts, /list\.addEventListener\("error", [^\n]*dropLogo\(t\); \}, true\);/);
  // the CSS: the network's cyan by default, the brand colour through --ch, and no glow off the tile
  const css = read("site/aud-students.css");
  assert.match(css, /\.st-ch \{ --ch: #22d3ee; --ch-rgb: 34,211,238; --ch-ink: #04161b;/);
  const rows = css.split("\n").filter((l) => /^\.st-ch[\s.:-]/.test(l) && !/st-ch__(join|acct|none|facts|more|name|sub|n\b|txt|pick)/.test(l)).join("\n");
  assert.doesNotMatch(rows, /rgba\(34,211,238/, "the row's edge, tint and tile follow --ch");
  assert.doesNotMatch(rows, /\.st-ch__mk[^{]*\{[^}]*0 0 18px/, "no glow bleeding off the tile");
  assert.match(css, /\.st-ch\.is-sel \{ [^}]*box-shadow: inset 0 0 0 1px rgba\(var\(--ch-rgb\),\.6\); \}/, "the open row's edge is crisp, no glow onto the row under it");
  // nothing on the page stops an image from another host loading (the site sets no Content-Security-Policy; if one
  // is ever added, its img-src must let the logos in)
  for (const page of ["students.html"]) {
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/i.exec(read(`site/${page}`))?.[1];
    if (csp) assert.match(csp, /img-src[^;]*(https:|dashboard\.all-ai-network\.org)/, `${page}: img-src lets chapter logos in`);
  }
});
