// What Ben asked of the public pages (his notes of Dec 15 2026, section A, plus B3 and B4 wherever the site or the
// legal pages state them). Checks on the HTML, CSS and TS sources, and the Sign Up chooser and the Talk page's topic
// order driven in a small DOM (scripts/mini-dom.mjs), so they run without a browser or a build:
//
//   node --import tsx --test scripts/test-site-pages.mjs        (npm run test:site; also part of npm run validate)
//
// R4_ROOT=<a checkout> runs the same checks against another copy of the repository (used to show each one fails
// on the code before the change). The two B4 tests are a guard, and say so: no page states a tier's price (since
// Dec 21 not even the supporter tiers' band, which names the tiers with Free's $0 only; the sponsor site has the
// prices), so the second can't fail on either; the first shows the check fires on wrong prices.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MiniDocument, MiniWindow, MiniEvent, makeUser } from "./mini-dom.mjs";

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

/* ───────────────────────────── A6, S1 · the supporter tiers (Dec 17: Free first; Dec 21: no prices, START HERE under Free) ───────────────────────────── */

const TIER_KEYS = ["free", "member", "network", "national", "title"];
const TIER_NAMES = ["Free", "Member", "Network Partner", "National Partner", "Title Partner"];
const SIDES = { free: 4, member: 6, network: 8, national: 10, title: 12 };
/** The sponsor site's front door: GUEST (browse as a guest) or JOIN US (start a free account). */
const SPONSOR_SITE = "https://sponsors.all-ai-network.org/";
/** The band's tier cards: [whole, key, gem file's key, name, price] (the match's groups). */
const tierCards = (band) => [...band.matchAll(/<div class="tp-tier" data-tier="([a-z]+)"><img class="tp-tier__gem" src="\.\/public\/brand\/tier-([a-z]+)\.svg" alt="" width="120" height="120"[^>]*\/><span class="tp-tier__name">([^<]+)<\/span>(?:<span class="tp-tier__price">([^<]+)<\/span>)?<\/div>/g)];
/** The tiers themselves (the cards and START HERE), from their row to the band's links under it. */
const tiersOf = (html) => {
  const at = html.indexOf('<div class="tp rv" data-tier-band>');
  return at < 0 ? "" : html.slice(at, html.indexOf('<div class="hp__go rv">', at));
};
const BANDS = [["index.html", "partners"], ["supporters.html", "tiers"]];

test("S1, Dec 17 and Dec 21: the landing page's supporter tiers follow the support ask, Free first, each in its cube, plain cards with nothing to pick", () => {
  const html = read("site/index.html");
  const band = section(html, "partners");
  assert.ok(band, "the landing page has a #partners band");
  assert.ok(html.indexOf('id="next"') < html.indexOf('id="partners"'), "it follows Where it's going and its support ask");
  assert.ok(html.indexOf('id="partners"') < html.indexOf('id="start"'), "and comes before the doors and the footer");
  for (const [page, id] of BANDS) {
    const b = section(read(`site/${page}`), id);
    const cards = tierCards(b);
    assert.deepEqual(cards.map((m) => m[1]), TIER_KEYS, `${page}: Free, then the four partnerships, lowest on the left`);
    assert.deepEqual(cards.map((m) => m[2]), TIER_KEYS, `${page}: each in its own cube`);
    assert.deepEqual(cards.map((m) => m[3]), TIER_NAMES, `${page}: the names`);
    assert.deepEqual(cards.map((m) => m[4] ?? null), ["$0", null, null, null, null], `${page}: Free keeps its $0, and no other tier shows a price`);
    // nothing is picked: no radios, no focus stops, no picked state, no buttons in the cards
    assert.doesNotMatch(b, /role="radio(?:group)?"|aria-checked|tabindex|<button\b|data-tier-picker|data-tp-/, `${page}: the cards are plain, not a radio group`);
    assert.match(read(`site/${page}`), /<link rel="stylesheet" href="\.\/home-partners\.css" \/>/);
  }
  const css = read("site/home-partners.css");
  assert.doesNotMatch(css, /aria-checked|cursor: pointer|\.tp-tier:hover|\.tp-tier:focus/, "no picked, hover or focus look on a card");
  // the picker's script and its price data went with it
  assert.ok(!has("site/ts/tier-picker.ts"), "ts/tier-picker.ts is gone");
  for (const f of readdirSync(join(site, "ts")).filter((f) => f.endsWith(".ts"))) {
    assert.doesNotMatch(read(`site/ts/${f}`), /mountTierPickers|from "\.\/tier-picker"/, `${f}: no picker left to mount`);
  }
});

test("Dec 21: no tier's price in either band, only the heading, the five names, Free's $0, START HERE and the link under it", () => {
  const index = words(section(read("site/index.html"), "partners"));
  assert.equal(index, "Interested in Supporting? Pick the Tier That's Right for You Free $0 START HERE Member Network Partner National Partner Title Partner Questions first? Talk with us");
  const supporters = words(section(read("site/supporters.html"), "tiers"));
  assert.equal(supporters, "Interested in Supporting? Pick the Tier That's Right for You Free $0 START HERE Member Network Partner National Partner Title Partner Or give any amount");
  for (const [page, id] of BANDS) {
    const band = section(read(`site/${page}`), id);
    const text = words(band);
    assert.deepEqual(text.match(/\$[\d,]+/g), ["$0"], `${page}: the one figure is Free's $0`);
    assert.doesNotMatch(text, /school year|\bLabs?\b|Total|\bFrom\b|included/, `${page}: no term, no Labs, no total`);
    assert.doesNotMatch(band, /<img(?![^>]*public\/brand\/tier-)[^>]*>/, `${page}: no logo other than the tier cubes (the site has no record of who holds which tier)`);
  }
});

test("Dec 21: the band's one button is START HERE, right under Free, opening the sponsor site (browse as a guest, or start a free account)", () => {
  const start = `<a class="hp-btn tp__start" href="${SPONSOR_SITE}" rel="noopener"><span>START HERE</span>`;
  for (const [page, id] of BANDS) {
    const band = section(read(`site/${page}`), id);
    assert.equal((band.match(/class="hp-btn\b/g) ?? []).length, 1, `${page}: one button`);
    assert.ok(band.includes(start), `${page}: START HERE opens ${SPONSOR_SITE}`);
    // in the page it comes right after Free, so where the cards stack (phones) it sits right under Free
    const tiers = tiersOf(read(`site/${page}`));
    assert.match(tiers, /<div class="tp-tier" data-tier="free">[^\n]*?<\/div>\s*<a class="hp-btn tp__start" [^>]*>[\s\S]*?<\/a>\s*<div class="tp-tier" data-tier="member">/, `${page}: START HERE follows Free, before Member`);
  }
  assert.match(section(read("site/index.html"), "partners"), /<a class="talk-link" href="\.\/talk\.html\?topic=support">[\s\S]*?<small>Questions first\?<\/small><b>Talk with us/, "the home band keeps Questions first? Talk with us");
  assert.match(section(read("site/supporters.html"), "tiers"), /<a class="su-give" href="\.\/donate\.html">Or give any amount<\/a>/, "the Supporters band keeps Or give any amount");
  // side by side: the row under the cards, in Free's column; stacked: back in the page's order, as wide as the list
  const css = read("site/home-partners.css");
  assert.match(css, /\n\.tp \{ display: grid; grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/, "five columns");
  assert.match(css, /\n\.tp__start \{ grid-column: 1; grid-row: 2; justify-self: center;/, "START HERE centred under Free");
  const phone = /@media \(max-width: 760px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  assert.match(phone, /\.tp \{ grid-template-columns: minmax\(0, 1fr\);/, "phones: one card a row");
  assert.match(phone, /\.tp__start \{ grid-column: auto; grid-row: auto; justify-self: stretch;/, "phones: START HERE in the page's order, right under Free");
});

test("Dec 18: the tier cubes: each tier a cube with one more dimension than the one below, drawn from the portal's one source", async () => {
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
  // the accents match the materials
  const css = read("site/home-partners.css");
  for (const [k, hex] of [["free", "#c4cad2"], ["member", "#dcb35c"], ["network", "#a77ee0"], ["national", "#3dbb85"], ["title", "#e4ecf5"]]) {
    // --t-rgb is the same colour as --t (the washes and edges use it), so the two can't drift apart
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ");
    assert.match(css, new RegExp(`\\n\\.tp-tier\\[data-tier="${k}"\\] \\{ --t: ${hex}; --t-rgb: ${rgb}; \\}`), `${k}: ${hex} (${rgb})`);
  }
  const tierRules = css.split("\n").filter((l) => /data-tier=/.test(l)).join("\n");
  for (const old of ["#34d399", "#22d3ee", "#a855f7", "#ec4899", "#e7e5f4"]) assert.ok(!tierRules.includes(old), `no old tier colour ${old} on a tier`);
  // the cubes are the only tier art: no page draws the round 7 crystals' box any more
  for (const page of ["index.html", "supporters.html"]) assert.doesNotMatch(read(`site/${page}`), /tier-[a-z]+\.svg" alt="" width="200" height="230"/, `${page}: no crystals`);
});

test("Dec 21: the turn is mounted on both pages, drawn by the cubes' own source, and holds still under reduced motion", () => {
  for (const f of ["home.ts", "aud-support.ts"]) {
    const src = read(`site/ts/${f}`);
    assert.match(src, /import \{ mountTierTurns \} from "\.\/tier-turn";/, `${f}: imports the turn`);
    assert.match(src, /\n  mountTierTurns\(\);\n/, `${f}: mounts it`);
  }
  const turn = read("site/ts/tier-turn.ts");
  const code = turn.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
  assert.match(code, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return;/, "still under reduced motion");
  assert.match(code, /from "\.\/tier-cube"/, "drawn by the same source as the files");
  assert.match(code, /addEventListener\("pointermove"/, "a pointer's real movement turns a card");
  assert.doesNotMatch(code, /pointerenter|mouseenter|mouseover|pointerover|setInterval|\binfinite\b/, "never an enter event (a layout shift fires those), and nothing loops");
});

test("Dec 21: the cubes turn once each, left to right, 250 ms apart, the first time the band comes into view; a card turns when a pointer moves onto it, never on a layout shift and never mid-turn", async () => {
  const { mountTierTurns, STAGGER_MS } = await import(pathToFileURL(join(site, "ts/tier-turn.ts")).href);
  assert.equal(STAGGER_MS, 250);
  const band = ({ reducedMotion = false } = {}) => {
    const doc = new MiniDocument();
    doc.createElementNS = (_ns, tag) => doc.createElement(tag);
    const win = new MiniWindow({ reducedMotion });
    const ios = [];
    win.IntersectionObserver = class {
      constructor(cb, init) { Object.assign(this, { cb, init, watched: [], off: false }); ios.push(this); }
      observe(el) { this.watched.push(el); }
      disconnect() { this.off = true; }
    };
    const root = doc.createElement("div");
    root.className = "tp rv";
    root.setAttribute("data-tier-band", "");
    const cards = {};
    for (const k of TIER_KEYS) {
      const card = doc.createElement("div");
      card.className = "tp-tier";
      card.setAttribute("data-tier", k);
      const img = doc.createElement("img");
      img.className = "tp-tier__gem";
      card.append(img);
      root.append(card);
      cards[k] = card;
    }
    const start = doc.createElement("a");
    start.className = "hp-btn tp__start";
    cards.free.after(start);
    doc.body.append(root);
    // the player: holds each turn until the test ends it, as a real turn runs for 1.5 s
    const turns = [];
    mountTierTurns(doc, win, (svg, key, done) => { turns.push({ key, at: win.now, svg, done }); });
    const fire = (k, type, onImg = false, how = {}) => doc.dispatch(onImg ? cards[k].querySelector("img") : cards[k], new MiniEvent(type, { bubbles: type !== "pointerleave", pointerType: "mouse", movementX: 3, movementY: 1, ...how }));
    const end = () => { for (const t of turns) t.done(); };
    return { doc, win, ios, root, cards, turns, fire, end };
  };

  // reduced motion: nothing turns, and nothing is watched
  const still = band({ reducedMotion: true });
  assert.equal(still.ios.length, 0);
  still.fire("member", "pointermove");
  still.win.advance(5000);
  assert.equal(still.turns.length, 0, "still under reduced motion");

  const b = band();
  assert.equal(b.ios.length, 1);
  assert.deepEqual(b.ios[0].watched, [b.root], "it watches the band");
  assert.equal(b.ios[0].init.threshold, 0.5);
  b.win.advance(5000);
  b.ios[0].cb([{ isIntersecting: false, intersectionRatio: 0 }]);
  b.ios[0].cb([{ isIntersecting: true, intersectionRatio: 0.02 }]);
  b.win.advance(5000);
  assert.equal(b.turns.length, 0, "nothing turns before half the band is on screen (a browser calls in as its first pixel arrives)");
  // the first arrival: left to right, STAGGER_MS apart, once
  b.ios[0].cb([{ isIntersecting: true, intersectionRatio: 0.6 }]);
  assert.ok(b.ios[0].off, "it stops watching");
  const t0 = b.win.now;
  b.win.advance(4 * STAGGER_MS);
  assert.deepEqual(b.turns.map((t) => [t.key, t.at - t0]), TIER_KEYS.map((k, i) => [k, i * STAGGER_MS]), "Free, then Member, ... Title Partner, 250 ms apart");
  for (const k of TIER_KEYS) {
    const img = b.cards[k].querySelector("img");
    const svg = b.cards[k].querySelector("svg");
    assert.ok(svg && img.style.display === "none", `${k}: the inline copy turns in the file's place`);
    assert.deepEqual(["class", "viewBox", "aria-hidden"].map((a) => svg.getAttribute(a)), ["tp-tier__gem", "0 0 120 120", "true"], `${k}: in the same box`);
  }
  // never while it is already turning
  b.fire("member", "pointermove");
  assert.equal(b.turns.length, 5, "a cube already turning is left to finish");
  b.end();
  for (const k of TIER_KEYS) assert.ok(!b.cards[k].querySelector("svg") && b.cards[k].querySelector("img").style.display === "", `${k}: the file comes back`);
  b.ios[0].cb([{ isIntersecting: true, intersectionRatio: 1 }]);
  b.win.advance(5000);
  assert.equal(b.turns.length, 5, "once a page load");

  // a pointer moving onto a card turns it once; moving about inside it doesn't turn it again
  const n = () => b.turns.length;
  b.fire("network", "pointerleave"); // (the earlier move rested on Member; start clean)
  b.fire("member", "pointerleave");
  b.fire("network", "pointermove");
  assert.equal(b.turns.at(-1).key, "network");
  assert.equal(n(), 6);
  b.end();
  b.fire("network", "pointermove");
  b.fire("network", "pointermove", true);
  assert.equal(n(), 6, "moving about on the same card turns it once");
  b.fire("network", "pointerleave");
  b.fire("network", "pointermove");
  assert.equal(n(), 7, "after the pointer leaves, coming back turns it again");
  b.end();
  b.fire("national", "pointermove");
  assert.deepEqual([n(), b.turns.at(-1).key], [8, "national"], "moving card to card turns each");
  b.end();
  // a card sliding under a still pointer (a layout shift) fires enter and over events, never a move
  for (const type of ["pointerenter", "pointerover", "mouseenter", "mouseover"]) b.fire("title", type);
  assert.equal(n(), 8, "a layout shift turns nothing");
  b.fire("title", "pointermove", false, { movementX: 0, movementY: 0 });
  assert.equal(n(), 8, "nor the move with no movement some browsers send when the page scrolls under a still cursor");
  b.fire("title", "pointermove", false, { pointerType: "touch" });
  assert.equal(n(), 8, "a finger scrolling the list turns nothing");
  b.fire("title", "pointermove", false, { pointerType: "pen" });
  assert.equal(n(), 9, "a pen moving onto it does");
  b.end();
});

/* ───────────────────────────── Dec 21 · the impact card: 5–10 HIGH-QUALITY HIRES ───────────────────────────── */

test("Dec 21: the impact card's 5–10 carries HIGH-QUALITY HIRES right under the number, and its line says the sponsor already worked with them through a whole Lab, the same on every page", () => {
  const HIRES = '<div class="ist__cell ist__cell--hires"> <div class="ist__art" data-ist-art="handshake" aria-hidden="true"></div> <div class="ist__n" data-ist-range="5,10">5&ndash;10</div> <p class="ist__tag">High-quality hires</p> <p class="ist__l">students a sponsor usually hires after working with them through a whole&nbsp;Lab</p> </div>';
  // Ben, Dec 21: the 38% matches it, HIGHER STARTING SALARY in its own neon, then who it compares (the About page's
  // source: Spring 2025 MSOE computing graduates, active members against non-members of the same majors)
  const PAY = '<div class="ist__n" data-ist-count="38">+38%</div> <p class="ist__tag">Higher starting salary</p> <p class="ist__l">average for active members, compared with non-members from the same university and&nbsp;majors<sup><a href="./about.html#numbers" aria-label="Where this number comes from">1</a></sup></p>';
  const carry = pages.filter((p) => read(`site/${p}`).includes('class="ist__cell ist__cell--hires"'));
  for (const p of ["index.html", "schools.html", "students.html", "supporters.html"]) assert.ok(carry.includes(p), `${p} carries the card`);
  for (const page of carry) {
    const html = read(`site/${page}`);
    const cell = /<div class="ist__cell ist__cell--hires">[\s\S]*?<\/p>\s*<\/div>/.exec(html)?.[0].replace(/\s+/g, " ");
    assert.equal(cell, HIRES, `${page}: the hires cell, word for word`);
    assert.ok(html.replace(/\s+/g, " ").includes(PAY), `${page}: the 38% cell says HIGHER STARTING SALARY and who it compares, with its footnote`);
    assert.doesNotMatch(words(html), /after one Innovation Lab/, `${page}: the old line is gone`);
  }
  const line = words(/<p class="ist__l">(students a sponsor[^<]*)<\/p>/.exec(HIRES)[1]);
  assert.ok(line.split(" ").length <= 13, `the line stays short: "${line}"`);
  // the count-up rewrites the number's own text, so the label sits beside it, never inside it
  assert.match(read("site/ts/impact-stats.ts"), /if \(el\.dataset\.istRange\) \{/, "5–10 still counts up from data-ist-range");
  const css = read("site/impact-stats.css");
  const tag = /\n\.ist__tag \{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(tag, /text-transform: uppercase;/, "uppercase: HIGH-QUALITY HIRES");
  const cyan = /\.ist__cell--hires \.ist__n \{ background-image: (linear-gradient\([^;]+\)); \}/.exec(css)?.[1];
  assert.ok(cyan && tag.includes(`background-image: ${cyan};`), "in the number's own cyan");
  assert.match(tag, /background-clip: text;/);
  assert.doesNotMatch(tag, /shadow|filter|blur/, "no glow of its own");
});

/* ───────────────────────────── B3, B4 · terms and prices wherever the site or the legal pages state them ───────────────────────────── */

const LEGAL = ["terms", "privacy", "cookies", "partner-terms", "talent-terms", "sponsor-terms", "dpa", "subprocessors", "security", "accessibility", "event-code-of-conduct"];

test("B3: no page offers a membership longer than 12 months", () => {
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
  assert.match(partner, /17\.1 Term\.[^]*?A Partner Program membership, on every tier, lasts 12 months from its start date/, "Partner Terms 17.1: every tier is 12 months");
});

test("B3: the Partner Terms that changed carry the new version and date, and the sitemap says so", () => {
  const html = read("site/partner-terms.html");
  assert.match(html, /Effective <time datetime="2026-12-24">December 24, 2026<\/time>/);
  assert.match(html, /Version 2026-12-24/);
  assert.match(read("public/sitemap.xml"), /<loc>https:\/\/all-ai-network\.org\/partner-terms<\/loc>\s*<lastmod>2026-12-24<\/lastmod>/);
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
  // no sentence on a site or legal page states a tier's price today (the supporter tiers' band shows Free's $0 only,
  // checked exactly above; the legal pages point to the sponsor site), so the check on the pages below can only guard;
  // these lines show it fires on the old prices and passes the new ones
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
  // the supporter tiers' cards name the tiers side by side with Free's $0, in no sentence, so their words are checked
  // exactly above (no price but $0); every sentence on every page goes through the guard
  const withoutTiers = (html) => html.replace(tiersOf(html), " ");
  for (const page of pages) assert.deepEqual(tierPriceProblems(words(withoutTiers(read(`site/${page}`)))), [], page);
  assert.ok(tiersOf(read("site/index.html")) && tiersOf(read("site/supporters.html")), "the tiers are found on both pages");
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
  assert.ok(tiersOf(tiers).length > 1000, "the tiers are there");
  assert.equal(tiersOf(tiers), tiersOf(home), "the same tiers as the home page, START HERE under Free");
  assert.match(words(tiers), /^Interested in Supporting\? Pick the Tier That's Right for You Free \$0 START HERE Member [^]*? Title Partner Or give any amount$/);
  assert.match(read("site/ts/aud-support.ts"), /\n  mountTierTurns\(\);/, "the Supporters page mounts the turn");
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
  assert.match(terms, /Version 2026-12-24/, "the version line stays");
});

/* ───────────────────────────── Dec 24 · companies search students, pay online, and judges read hand-ins ───────────────────────────── */

test("Legal pages, Dec 24: talent search is open to companies on a membership, and nothing still says it isn't", () => {
  const CHANGED = ["terms", "privacy", "partner-terms", "talent-terms", "security", "dpa", "sponsor-terms", "subprocessors", "cookies"];
  for (const page of CHANGED) {
    const text = words(read(`site/${page}.html`));
    assert.match(text, /[Vv]ersion 2026-12-24/, `${page}: the new version`);
    assert.match(read("public/sitemap.xml"), new RegExp(`/${page}</loc>\\s*<lastmod>2026-12-24</lastmod>`), `${page}: the sitemap's date`);
    assert.doesNotMatch(text, /Coming Soon|not (yet )?open to compan|isn't open to company|only (to )?ALL's own staff (today|use)|(once|if|before|until) (it|talent search) opens|until they open(?! student)|does not take payment for them|Nothing is charged on the Sponsor Site/i, `${page}: search is open and a company can pay online`);
    assert.doesNotMatch(text, /on the rosters? of/i, `${page}: people without an account are listed only if they came to or signed up for an event`);
  }
  const terms = words(read("site/terms.html")), privacy = words(read("site/privacy.html")), partner = words(read("site/partner-terms.html"));
  // how sharing is put to students, and how to turn it off
  for (const text of [terms, privacy]) {
    assert.match(text, /on by default, to help you get recruited/);
    assert.match(text, /make an account and switch it off in Settings/);
    assert.match(text, /those judges can read the teams' final submissions and code but can't change them, and their access ends within 30 days after the event/);
  }
  // who can write first, and how many times: the sponsor site's src/lib/sponsorship.ts numbers (25, and 100 from National Partner up)
  assert.match(terms, /Network Partner membership can send 25 first messages a school year, and one on a National Partner or Title Partner membership 100/);
  assert.match(partner, /up to 25 first messages a school year on a Network Partner membership, and up to 100 on a National Partner or Title Partner membership/);
  // paying: 9.3 and 9.6 stay as they were
  assert.match(partner, /may pay for a Member membership and for Labs online on the Sponsor Site, by card or US bank account through Stripe/);
  assert.match(partner, /9\.3 Purchases and gifts\. The price of a Lab and a Partner Program membership fee pay for the benefits that come with them, so ALL issues an invoice for them, not a donation receipt[^]*?only what Partner pays above that value is the Gift\. A Gift never buys talent access/);
  assert.match(partner, /9\.6 Refunds\. If Partner ends a membership or a Lab before its term ends \(Section 17\.2\), ALL does not refund fees already paid for that term\./);
  assert.match(words(read("site/cookies.html")), /Gift, sponsorship, event-funding, membership and Lab checkouts and bank-account verification open on Stripe's own pages/);
});

test("Legal pages, Dec 24: a membership is 12 months from its start date, ends by itself and never charges again by itself", () => {
  const page = (name) => words(read(`site/${name}.html`));
  const partner = page("partner-terms");
  const term = /17\.1 Term\.([^]*?)17\.2 Termination by Partner\./.exec(partner)?.[1] ?? "";
  assert.match(term, /lasts 12 months from its start date, unless a signed order form sets a different term/);
  assert.match(term, /a membership that starts on January 1, 2027 runs through December 31, 2027/);
  // the start: the day the money arrives, or the later date picked, and never earlier than the money
  assert.match(term, /starts on the day the payment arrives or, if Partner picks one of the later start dates the Sponsor Site offers at checkout, on that date/);
  assert.match(term, /If a payment arrives after the date Partner picked, the membership starts on the day it arrives/);
  assert.match(term, /Invoiced\. The membership starts on the start date on the invoice or in the signed order form/);
  // the end, and a renewal the company chooses
  assert.match(term, /ends by itself after its last day, and ALL's team turns off one that ALL invoiced\. It does not renew by itself, and ALL does not charge Partner for another 12 months unless Partner chooses to buy them/);
  assert.match(term, /starting 90 days before its last day\. The new 12 months start on the day after that last day\. If the payment arrives later than that, they start on the day it arrives, and the membership is off in between\./);
  // the Labs are the one thing that doesn't wait for the start date: the sponsor site offers to plan them once they're paid for
  assert.match(term, /begins on its start date\. Its Labs can be planned and run sooner, once the payment has arrived \(Section 9\.2\)\./);
  // section 9: the summary, the Labs, and what the money is
  assert.match(partner, /9\. Fees \(Partner Program\) In short [^]*?A membership lasts 12 months from its start date, ends by itself, and never renews or charges you again by itself\.[^]*?9\.1 Free\./);
  assert.match(partner, /Partner may plan and run the Labs it bought with a membership from the day the payment arrives or the membership's start date, whichever comes first, through the membership's last day\. Any it has not run by then carry over once, for the next 12 months\./);
  // a Lab bought on its own is planned within 12 months, whoever buys it: a Member's added Lab doesn't carry over
  assert.match(partner, /Partner will plan a Lab it buys on its own, including one it adds while on a membership, within 12 months from the day the payment arrives, and that Lab does not carry over\./);
  assert.match(partner, /9\.3 Purchases and gifts\.[^]*?ALL does not give tax advice[^]*?make a donation can do so at all-ai-network\.org\/donate[^]*?9\.4 Invoices/);
  assert.match(read("site/partner-terms.html"), /<a href="https:\/\/all-ai-network\.org\/donate">/);
  assert.match(partner, /one whose membership has not started yet or has ended, reaches only the Students in \(c\)/);
  // students read the same term where the pages say when a company stops seeing them
  // (when it is off, not when its term ends: an invoiced one stays on until ALL's team turns it off)
  for (const name of ["terms", "privacy"]) assert.match(page(name), /lasts 12 months from its start date, or the term in a signed order form\. One paid for online then ends by itself, and ALL's team turns off one that ALL invoiced\. Once it is off, the company (no longer sees the profiles the membership added|keeps the students from its own events)/, name);
  // the only school year left on a legal page is the outreach allowance
  for (const name of LEGAL) {
    const text = page(name);
    assert.doesNotMatch(text, /June 30/i, `${name}: no membership ends on June 30`);
    for (const m of text.matchAll(/school[- ]year/gi)) assert.match(text.slice(Math.max(0, m.index - 60), m.index), /first messages a $|write first to a student you find, 25 a $/, `${name}: "${text.slice(Math.max(0, m.index - 60), m.index + 40)}"`);
  }
  const supporters = words(read("site/supporters.html"));
  assert.match(supporters, /Become a partner for a year, or give any amount/);
  assert.doesNotMatch(supporters, /school year/i);
});

test("Legal pages, Dec 24: the pages that promise notice still promise it, and say the version before was a pilot's", () => {
  const page = (name) => words(read(`site/${name}.html`));
  const promises = {
    "partner-terms": /ALL will give at least 30 days' notice by email to Partner's Company Admins or on the Sponsor Site before the change takes effect/,
    "talent-terms": /ALL will give Partner at least 30 days' notice of a material change/,
    terms: /If we make a material change, we will notify you by email or in the Services before it takes effect/,
    privacy: /If we make a material change, we will notify you by email or in the Services before it takes effect/,
    subprocessors: /We post any new provider that will handle personal information from the Services on this page at least 30 days before it starts doing so/,
  };
  // each page speaks only for itself: a gift, and security research, keep the version they began under
  const pilot = /ALL ran as a pilot before the December 24, 2026 version of (these Partner Terms|this Agreement|these Terms|this policy|this page)\. That version replaced every version of \1 posted during the pilot and took effect when it was posted\./g;
  for (const name of LEGAL) {
    const text = page(name);
    const said = text.match(pilot) ?? [];
    assert.equal(said.length, promises[name] ? 1 : 0, `${name}: the pilot line, once, only beside a promise of notice`);
    if (promises[name]) assert.match(text, promises[name], `${name}: the promise about future changes stays`);
    assert.doesNotMatch(text, /replaced everything/i, `${name}: no page replaces another page's earlier versions`);
    // nobody was told of the change, so no page says they were
    assert.doesNotMatch(text, /we (notified|told|emailed) (you|everyone|partners|members)|(never|not) (posted|published) (before|earlier)/i, name);
  }
  assert.match(page("sponsor-terms"), /The version in effect when your gift is made governs that gift\./);
  assert.match(page("security"), /Research you began under an earlier version stays covered by that version's safe harbor\./);
  // and how what we already hold may be used is still the reader's to agree to, measured from the first version after the pilot
  assert.match(page("privacy"), /We will not use personal information we already hold in a materially different way than the version of this policy in effect when we collected it, unless you agree\. For information collected during the pilot described below, that version is the December 24, 2026 version\./);
});

test("Legal pages, Dec 24: who is listed without an account, and what a judge sees and gives", () => {
  const page = (name) => words(read(`site/${name}.html`));
  // it is the person's own chapter that has to be in the directory, not the event's
  for (const name of ["terms", "privacy", "partner-terms", "talent-terms", "security", "dpa"]) {
    assert.match(page(name), /checked in to or signed up for an event and (whose|their) chapter is listed in (the network|our) directory/i, name);
    assert.doesNotMatch(page(name), /signed up for an event at a (listed chapter|chapter listed)/i, name);
  }
  for (const name of ["terms", "privacy", "partner-terms", "security", "dpa"]) assert.match(page(name), /(leaves|leaving) out anyone recorded on an event only as a judge, mentor, organizer, speaker or sponsor contact/, `${name}: not listed in search`);
  const privacy = page("privacy");
  assert.match(privacy, /A Chapter administrator can also name an event's judges, by entering each judge's name and email address/);
  assert.match(privacy, /With the switch off, your entry is numbered instead, such as (?:"|&quot;)Entry 3,(?:"|&quot;) and without an Account it shows your first name and last initial/);
  for (const text of [privacy, page("terms")]) assert.match(text, /a judge's personal link to an event's entries/);
  assert.doesNotMatch(privacy, /Join pages rely on each Chapter's/, "a chapter's join page is public");
});

test("Start a Chapter doesn't call the dashboard open source: its code is private", () => {
  const start = words(read("site/start-a-chapter.html"));
  assert.doesNotMatch(start, /open-source, end to end|Dashboard, chapter site, playbooks/i);
  assert.match(start, /The chapter site, playbooks and learning tree are public on GitHub ?\./);
});

test("Playbooks follow the Terms, Dec 24: students own their work, and a sponsor gets the code only if the team agrees", () => {
  const lab = read("playbooks/innovation-labs/index.md").replace(/\s+/g, " ");
  assert.doesNotMatch(lab, /the sponsor gets the code|code to the sponsor within two weeks and/);
  assert.match(lab, /students own what they built/);
  assert.match(lab, /The sponsor gets it only if the team agrees in writing/);
  assert.match(lab, /The judges you name can read teams' final hand-ins and code once hand-ins close, but can't change them\./);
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
