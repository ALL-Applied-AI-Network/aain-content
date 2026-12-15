/**
 * share.ts — share.html, the page for people who spread the word for ALL.
 *
 *   name    "I'm sending this to …": the name becomes "Hi <name>," at the top of every note the sender hasn't
 *           rewritten. Nothing leaves the browser.
 *   cards   each card's note grows to fit and can be edited. Its buttons:
 *             Share            on a phone, the system share sheet (Messages, WhatsApp, Mail…) with the note and link
 *             Copy note + link on a computer, the note and the link on the clipboard, ready to paste anywhere
 *             Email            the sender's own mail app, with the subject, note and link written
 *             Text             (phones) the messages app with the note and link
 *             Copy link        just the link
 *   thanks  every send lights the card, throws a few sparks in its colours and says thank you. The count of doors
 *           opened is kept in this browser (localStorage) and shown under the hero.
 *
 * Reveals and the silent loops come from page.ts and film-loop.ts. Reduced motion: no sparks, the loops stay posters.
 */
import "./page";
import { mountLoops } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PHONE = matchMedia("(pointer: coarse)").matches;
const CAN_SHARE = typeof navigator.share === "function";
const TALLY_KEY = "all-share-tally";

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

/* ─────────────── icons (the same stroke style as the rest of the site) ─────────────── */
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ICON = {
  share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
  copy: svg('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'),
  mail: svg('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
  text: svg('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
};

/* ─────────────── the thank-yous: a few, so a second send doesn't read the same ─────────────── */
const THANKS = [
  "Thank you! You just opened a door for students.",
  "Sent with thanks. Every intro helps a chapter grow.",
  "That’s one more person who’ll hear about ALL. Thank you!",
  "Thank you! Intros like this are how ALL reaches new campuses.",
];
const COPIED = "Copied. Paste it anywhere, and thank you for sharing!";

/* ─────────────── the name, and the greeting it writes ─────────────── */
const nameInput = $<HTMLInputElement>("[data-sh-name]");
const tidyName = (v: string) => v.trim().replace(/\s+/g, " ").slice(0, 40);
const greeting = () => {
  const n = tidyName(nameInput?.value ?? "");
  return n ? `Hi ${n},\n\n` : "";
};
const GREET = /^Hi [^\n,]{1,40},\n\n/;

type Card = { el: HTMLElement; note: HTMLTextAreaElement; base: string; edited: boolean; url: string; subject: string; title: string };

function fit(t: HTMLTextAreaElement): void {
  if (t.classList.contains("sh-sr")) return;
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight + 2}px`;
}

/** The note as it will be sent: the greeting (if the note doesn't already carry one), the note, then the link. */
const message = (c: Card) => `${c.note.value.trim()}\n\n${c.url}`;

/* ─────────────── sending ─────────────── */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers, or a page without clipboard permission: a hidden textarea and execCommand
    const t = document.createElement("textarea");
    t.value = text;
    t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

const mailto = (c: Card) =>
  `mailto:?subject=${encodeURIComponent(c.subject)}&body=${encodeURIComponent(message(c))}`;
// "sms:?&body=" opens the messages app with the text on both iPhone and Android
const smsto = (c: Card) => `sms:?&body=${encodeURIComponent(message(c))}`;

/* ─────────────── the thank-you ─────────────── */
const toast = $("[data-sh-toast]");
const toastT = $("[data-sh-toast-t]");
let toastTimer = 0;
let thanksAt = 0;
function thank(c: Card, words?: string): void {
  if (!toast || !toastT) return;
  toastT.textContent = words ?? THANKS[thanksAt++ % THANKS.length];
  toast.style.setProperty("--toast-rgb", getComputedStyle(c.el).getPropertyValue("--c-rgb").trim() || "34, 211, 238");
  toast.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-on"), 3600);
}

function sparks(from: HTMLElement, c: Card): void {
  if (REDUCED) return;
  const r = from.getBoundingClientRect();
  const cs = getComputedStyle(c.el);
  const colours = [cs.getPropertyValue("--c").trim(), cs.getPropertyValue("--c2").trim(), "#ffffff"];
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < 18; i++) {
    const s = document.createElement("span");
    s.className = "sh-spark";
    const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4;
    const d = 46 + Math.random() * 60;
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    s.style.background = colours[i % colours.length];
    s.style.setProperty("--dx", `${Math.cos(a) * d}px`);
    s.style.setProperty("--dy", `${Math.sin(a) * d - 18}px`);
    s.style.setProperty("--rot", `${Math.round(Math.random() * 360)}deg`);
    document.body.appendChild(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
  }
}

/* the doors-opened count, kept in this browser only */
const tally = $("[data-sh-tally]");
const tallyT = $("[data-sh-tally-t]");
function readTally(): number {
  try { return Math.max(0, parseInt(localStorage.getItem(TALLY_KEY) || "0", 10) || 0); } catch { return 0; }
}
function showTally(n: number): void {
  if (!tally || !tallyT || n < 1) return;
  tallyT.textContent = n === 1 ? "You’ve opened 1 door for students. Thank you!" : `You’ve opened ${n} doors for students. Thank you!`;
  tally.hidden = false;
}
function count(): void {
  const n = readTally() + 1;
  try { localStorage.setItem(TALLY_KEY, String(n)); } catch { /* private mode: the count just isn't kept */ }
  showTally(n);
}

/** Every send: the button says what happened, the card lights, sparks, thanks, and the count goes up. */
function celebrate(btn: HTMLElement, c: Card, words?: string): void {
  btn.classList.add("is-done");
  window.setTimeout(() => btn.classList.remove("is-done"), 2200);
  c.el.classList.add("is-sent");
  window.setTimeout(() => c.el.classList.remove("is-sent"), 1600);
  sparks(btn, c);
  thank(c, words);
  count();
}

/* ─────────────── the buttons ─────────────── */
function button(label: string, icon: string, done: string, main = false): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = main ? "sh-btn sh-btn--main" : "sh-btn";
  b.innerHTML = `<span class="sh-btn__t">${icon}<span>${label}</span></span><span class="sh-btn__done" aria-hidden="true">${ICON.check}<span>${done}</span></span>`;
  return b;
}
function link(label: string, icon: string, href: () => string): HTMLAnchorElement {
  const a = document.createElement("a");
  a.className = "sh-btn";
  a.innerHTML = `<span class="sh-btn__t">${icon}<span>${label}</span></span><span class="sh-btn__done" aria-hidden="true">${ICON.check}<span>Opened</span></span>`;
  a.href = href();
  return a;
}

function mountCard(c: Card): void {
  const acts = $("[data-sh-acts]", c.el);
  if (!acts) return;
  const mini = acts.classList.contains("sh-acts--mini");

  // the big button: the share sheet on phones that have one, otherwise copy the whole message
  const useSheet = CAN_SHARE && PHONE;
  const main = button(useSheet ? "Share" : mini ? "Copy note + link" : "Copy note + link", useSheet ? ICON.share : ICON.copy, useSheet ? "Shared" : "Copied", true);
  main.addEventListener("click", async () => {
    if (useSheet) {
      try {
        await navigator.share({ title: c.subject, text: c.note.value.trim(), url: c.url });
        celebrate(main, c);
      } catch (err) {
        // the sender closed the sheet: nothing to thank them for, and nothing went wrong
        if ((err as DOMException)?.name !== "AbortError" && (await copy(message(c)))) celebrate(main, c, COPIED);
      }
      return;
    }
    if (await copy(message(c))) celebrate(main, c, COPIED);
  });
  acts.appendChild(main);

  // email and text open the sender's own apps; their links are rebuilt on press so they carry the latest note
  const mail = link("Email", ICON.mail, () => mailto(c));
  mail.addEventListener("click", () => { mail.href = mailto(c); celebrate(mail, c); });
  acts.appendChild(mail);

  if (PHONE) {
    const sms = link("Text", ICON.text, () => smsto(c));
    sms.addEventListener("click", () => { sms.href = smsto(c); celebrate(sms, c); });
    acts.appendChild(sms);
  }

  if (!mini) {
    const only = button("Copy link", ICON.link, "Copied");
    only.addEventListener("click", async () => { if (await copy(c.url)) celebrate(only, c, "Link copied. Thank you for sharing!"); });
    acts.appendChild(only);
  }
}

/* ─────────────── wiring it up ─────────────── */
const cards: Card[] = $$("[data-sh-card]").flatMap((el) => {
  const note = $<HTMLTextAreaElement>("[data-sh-note]", el);
  const url = el.dataset.url;
  if (!note || !url) return [];
  return [{ el, note, base: note.value.trim(), edited: false, url, subject: el.dataset.subject || "ALL Applied AI Network", title: el.dataset.title || "" }];
});

cards.forEach((c) => {
  c.note.addEventListener("input", () => { c.edited = true; fit(c.note); });
  mountCard(c);
  fit(c.note);
});

/** The name fills the greeting on every note the sender hasn't rewritten, and swaps it on notes they have. */
function applyName(): void {
  const g = greeting();
  cards.forEach((c) => {
    if (!c.edited) c.note.value = g + c.base;
    else c.note.value = g + c.note.value.replace(GREET, "");
    fit(c.note);
  });
}
nameInput?.addEventListener("input", applyName);
// a name typed before the script arrived, or restored by the browser on back
if (nameInput?.value) applyName();

// notes are laid out once the fonts arrive, so their heights are right
document.fonts?.ready.then(() => cards.forEach((c) => fit(c.note)));
addEventListener("resize", () => cards.forEach((c) => fit(c.note)), { passive: true });

showTally(readTally());
mountLoops();
