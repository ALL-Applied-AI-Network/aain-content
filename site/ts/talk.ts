/**
 * talk.ts — talk.html, "Talk with us". Every contact button on the site lands here as ./talk.html?topic=<topic>.
 *
 *   topic   "Let's talk about ___": a dropdown in the headline, grouped by reader: a select that opens our own list where
 *           there is a mouse and the phone's own picker on a phone (topic-menu.ts). The address's
 *           ?topic= picks it (talk-topic.ts). Choosing one sets the page's colour, the symbol beside the dropdown,
 *           the line under it, the document title, the URL, the note's organisation label and the message's starter
 *           (only while the visitor hasn't written their own words), and the calendar.
 *   panel   one panel, the calendar and the note together (Ben, Dec 16):
 *     time  a Cal.com scheduler for the topic when BOOKING below has a link for it (Cal.com's own inline embed),
 *           leading the panel on the first screen; otherwise it says we'll email times within two business days.
 *     note  name, email, organisation (optional), message. It posts JSON to the dashboard's network inbox, which
 *           saves it in ALL's inbox, emails ALL's team and confirms to the sender. A designed success state replaces
 *           the form; 400s land on their field, 429s and network failures say what to do.
 *   doors   the readers' pages, as the reader pages close on.
 *
 * Reduced motion: the line under the dropdown changes without moving, nothing draws.
 */
import "./page";
import { mountLoops } from "./film-loop";
import { TOPICS, isTopic, topicFrom, type Topic } from "./talk-topic";
import { mountTopicMenu } from "./topic-menu";

/* ═══════════════════════════════ BOOKING: one scheduler per topic ═══════════════════════════════
   A Cal.com event link for each topic, written as Cal.com shows it after cal.com/: "<username>/<event-slug>"
   (or "team/<team-slug>/<event-slug>" for a team event). null = no scheduler for that topic yet: the Pick a time
   panel says we'll email times instead. Example: lab: "all-ai-network/innovation-lab". */
const BOOKING: Record<Topic, string | null> = {
  chapter: "all-ai-network/start-or-grow-a-chapter",
  lab: "all-ai-network/plan-an-innovation-lab",
  // a client project or a research group: no meeting type of its own yet, so it starts with an Introduction
  project: "all-ai-network/introduction",
  nonprofit: "all-ai-network/plan-an-innovation-lab",
  support: "all-ai-network/support-all",
  region: "all-ai-network/support-all",
  // a state leader or a tech hub: the same conversation as bringing ALL to a region
  states: "all-ai-network/support-all",
  // a compute provider who wants to list: an Introduction until the provider data agreement is ready
  compute: "all-ai-network/introduction",
  // Four meeting types: hiring, speaking and anything else start with an Introduction.
  hire: "all-ai-network/introduction",
  intro: "all-ai-network/introduction",
  speak: "all-ai-network/introduction",
  general: "all-ai-network/introduction",
};
/** Cal.com's hosted app: where its embed script lives and the origin the booker runs on. */
const CAL_ORIGIN = "https://app.cal.com";
const CAL_EMBED = `${CAL_ORIGIN}/embed/embed.js`;

/** ALL's network inbox: saves the note, emails ALL's team (reply-to the sender), confirms to the sender. */
const INBOX = "https://dashboard.all-ai-network.org/api/public/network-inquiry";
type Intent = "problem" | "talk" | "judge_mentor" | "goods" | "hire" | "give" | "other";

type Words = {
  /** what the note is filed as in ALL's inbox (the API's allowed values) */
  intent: Intent;
  /** the line under "Let's talk about ___" */
  lede: string;
  /** the label on the optional organisation field */
  org: string;
  /** the message starts with this, so the visitor carries on from it */
  starter: string;
};

const WORDS: Record<Topic, Words> = {
  chapter: {
    intent: "other",
    lede: "Every tool to run your events is free, and so is finding sponsors on the network. Our team organizes sponsored Labs with your chapter, at no cost to it.",
    org: "School or university",
    starter: "I’d like to start a chapter at ",
  },
  lab: {
    intent: "problem",
    lede: "Bring a real problem. Student teams build on it for four to eight weeks. A Lab costs about $10K on average, and sponsors usually hire 5 to 10 students after one.",
    org: "Company",
    starter: "We’d like students to work on ",
  },
  project: {
    intent: "problem",
    lede: "Bring a problem: one student team can take it on as a client project for a semester, or a research group can spend about six months on one question.",
    org: "Company or organization",
    starter: "We’d like a student team to take on ",
  },
  hire: {
    intent: "hire",
    lede: "Members have been hired at NASA, NVIDIA, SpaceX and more. Tell us the roles and where they’re based.",
    org: "Company",
    starter: "We’re hiring for ",
  },
  nonprofit: {
    intent: "problem",
    lede: "At Hacksgiving, students in our founding chapter have built for three local nonprofits. Tell us what you need.",
    org: "Nonprofit",
    starter: "Our nonprofit could use help with ",
  },
  intro: {
    intent: "other",
    lede: "A foundation, a university leader or a company that hires. Tell us who, and why you think we should meet.",
    org: "Organization",
    starter: "I’d like to introduce you to ",
  },
  speak: {
    intent: "talk",
    lede: "Chapters host speaker nights on their campuses. A talk takes about an hour.",
    org: "Organization",
    starter: "I’d like to give a talk about ",
  },
  support: {
    intent: "give",
    lede: "Tell us how you’d like to help, whether that’s a gift, your time or your network.",
    org: "Organization",
    starter: "I’d like to support ALL by ",
  },
  region: {
    intent: "other",
    lede: "Back its first chapters and Innovation Labs. We’ll walk you through the plan.",
    org: "Organization",
    starter: "I’d like to bring ALL to ",
  },
  // the Supporters page's state section (Ben, Dec 15): collaborating means connecting us to the groups in a state
  // that already connect technologists to companies
  states: {
    intent: "other",
    lede: "Bring real AI experiences to your state at no extra cost. Connect us to the groups there that already connect technologists to companies, like MKE Tech Hub.",
    org: "Agency or organization",
    starter: "I’d like to bring real AI experiences to students in ",
  },
  // the Supporters page's compute section: listing opens once the provider data agreement is ready
  compute: {
    intent: "other",
    lede: "Listing opens once our provider data agreement is ready. Tell us now and we’ll write when it is.",
    org: "Company",
    starter: "We’d like to list ",
  },
  general: {
    intent: "other",
    lede: "Pick a time to talk with our team, or send us a note.",
    org: "Organization",
    starter: "",
  },
};

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);

/* ─────────────── the page's pieces ─────────────── */
const body = document.body;
const copy = $("[data-tk-copy]");
const lede = $("[data-tk-lede]");
const pick = $<HTMLSelectElement>("[data-tk-topic]");
const pickBox = $("[data-tk-pick]");
const icon = $<SVGUseElement>("[data-tk-icon]");
const steps = $("[data-tk-steps]");
const bodyGrid = $(".tk-body");
const form = $<HTMLFormElement>("[data-tk-form]");
const done = $("[data-tk-done]");
const send = $<HTMLButtonElement>("[data-tk-send]");
const sendT = $("[data-tk-send-t]");
const alertBox = $("[data-tk-alert]");
const orgLabel = $("[data-tk-org-label]");
const field = {
  name: $<HTMLInputElement>("#tk-name"),
  email: $<HTMLInputElement>("#tk-email"),
  company: $<HTMLInputElement>("#tk-company"),
  message: $<HTMLTextAreaElement>("#tk-message"),
  website: $<HTMLInputElement>("#tk-website"),
};
const timeCard = $("[data-tk-time]");
const later = $("[data-tk-later]");
const laterD = $("[data-tk-later-d]");
const week = $("[data-tk-week]");
const calBox = $("[data-tk-cal]");
const calFrame = $("[data-tk-cal-frame]");
const calFail = $("[data-tk-cal-fail]");

let topic: Topic = "general";
let sent: { name: string; email: string } | null = null;

const optionOf = (t: Topic) => Array.from(pick?.options ?? []).find((o) => o.value === t) ?? null;
const titleOf = (t: Topic) => optionOf(t)?.dataset.title ?? "Talk with us";
const colorOf = (t: Topic) => optionOf(t)?.dataset.c || "#22d3ee";

/* ─────────────── the line under the dropdown ─────────────── */
let swap = 0;
function showCopy(t: Topic, animate: boolean): void {
  if (!lede) return;
  const run = ++swap;
  const put = () => { if (run === swap) { lede.textContent = WORDS[t].lede; lede.classList.remove("is-out"); } };
  if (!animate || REDUCED) { put(); return; }
  lede.classList.add("is-out");
  window.setTimeout(put, 170);
}

/** The line keeps the height of its longest topic at this width, so a choice never moves the panel under it. */
function holdCopyHeight(): void {
  if (!copy || !lede || !copy.parentElement) return;
  const probe = lede.cloneNode(true) as HTMLElement;
  probe.removeAttribute("id");
  probe.removeAttribute("data-tk-lede");
  probe.setAttribute("aria-hidden", "true");
  probe.classList.remove("is-out");
  Object.assign(probe.style, { position: "absolute", left: "0", top: "0", visibility: "hidden", pointerEvents: "none", width: `${lede.getBoundingClientRect().width}px` });
  copy.append(probe);
  let max = 0;
  for (const t of TOPICS) { probe.textContent = WORDS[t].lede; max = Math.max(max, probe.getBoundingClientRect().height); }
  probe.remove();
  copy.style.minHeight = `${Math.ceil(max)}px`;
}

/** A select is as wide as its longest option; this one is as wide as the chosen words, so the sentence reads on. */
function fitPick(): void {
  if (!pick || !pickBox) return;
  const o = optionOf(topic);
  if (!o) return;
  const m = document.createElement("span");
  const cs = getComputedStyle(pick);
  Object.assign(m.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre", font: cs.font, letterSpacing: cs.letterSpacing });
  m.textContent = o.text;
  pickBox.append(m);
  const w = m.getBoundingClientRect().width;
  m.remove();
  pick.style.width = `${Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2)}px`;
}

/* ─────────────── the message starter ───────────────
   The message opens with the topic's starter. Changing topic swaps it only while the visitor hasn't written their
   own words (the box is empty or still holds a starter), so nothing typed is ever lost. */
const starters = new Set(TOPICS.map((t) => WORDS[t].starter.trim()));
const untouched = () => !field.message || starters.has(field.message.value.trim());
function setStarter(t: Topic): void {
  const m = field.message;
  if (!m) return;
  m.placeholder = t === "general" ? "What’s on your mind?" : "";
  if (untouched()) m.value = WORDS[t].starter;
}

/* ─────────────── choosing a topic ─────────────── */
function choose(t: Topic, opts: { animate: boolean; fromUser: boolean }): void {
  const changed = t !== topic || !opts.fromUser;
  topic = t;
  body.dataset.topic = t;
  body.style.setProperty("--tk-c", colorOf(t));
  if (pick && pick.value !== t) pick.value = t;
  icon?.setAttribute("href", `#tk-i-${t}`);
  fitPick();
  document.title = t === "general" ? "Talk with us · ALL Applied AI Network" : `${titleOf(t)} · Talk with us · ALL Applied AI Network`;
  if (orgLabel) orgLabel.textContent = WORDS[t].org;
  setStarter(t);
  if (changed) showCopy(t, opts.animate);
  // the URL says the topic, so the page can be shared or bookmarked as it is
  const url = new URL(location.href);
  if (url.searchParams.get("topic") !== t) { url.searchParams.set("topic", t); history.replaceState(history.state, "", url); }
  showTime(t);
}

/* ─────────────── step 1: the note ─────────────── */
type FieldKey = "name" | "email" | "message";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldError(key: FieldKey, msg: string): void {
  const input = field[key];
  const err = document.getElementById(`tk-${key}-err`);
  if (!input || !err) return;
  input.setAttribute("aria-invalid", msg ? "true" : "false");
  err.textContent = msg;
}
function clearErrors(): void {
  (["name", "email", "message"] as FieldKey[]).forEach((k) => fieldError(k, ""));
  if (alertBox) { alertBox.hidden = true; alertBox.textContent = ""; }
}
function sayAlert(msg: string): void {
  if (!alertBox) return;
  alertBox.textContent = msg;
  alertBox.hidden = false;
}

function validate(v: { name: string; email: string; message: string }): FieldKey | null {
  let first: FieldKey | null = null;
  const fail = (k: FieldKey, msg: string) => { fieldError(k, msg); first ??= k; };
  if (!v.name) fail("name", "Add your name.");
  if (!v.email) fail("email", "Add your email, so we can reply.");
  else if (!EMAIL_RE.test(v.email)) fail("email", "That email doesn’t look right.");
  const starter = WORDS[topic].starter.trim();
  if (!v.message || (starter && v.message === starter)) fail("message", starter ? "Add a few words after the start we wrote for you." : "Write us a short note.");
  else if (v.message.length < 10) fail("message", "Add a bit more detail, 10 characters at least.");
  return first;
}

function busy(on: boolean): void {
  if (!send || !sendT) return;
  send.disabled = on;
  send.setAttribute("aria-busy", String(on));
  sendT.textContent = on ? "Sending" : "Send note";
}

async function submit(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  if (!form || send?.disabled) return;
  clearErrors();
  const v = {
    name: field.name?.value.trim() ?? "",
    email: field.email?.value.trim() ?? "",
    company: field.company?.value.trim() ?? "",
    message: field.message?.value.trim() ?? "",
  };
  const bad = validate(v);
  if (bad) { field[bad]?.focus(); return; }

  busy(true);
  const payload = {
    name: v.name,
    email: v.email,
    ...(v.company ? { company: v.company } : {}),
    message: v.message,
    // the honeypot: people never see it, so it is empty unless a bot filled it in
    website: field.website?.value ?? "",
    inquiry: { intent: WORDS[topic].intent, source: `site-talk:${topic}` },
  };
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(INBOX, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: ctl.signal,
    });
    if (res.ok) { finish(v); return; }
    let data: { error?: string; field?: string } = {};
    try { data = await res.json() as typeof data; } catch { /* no body */ }
    if (res.status === 400 && (data.field === "name" || data.field === "email" || data.field === "message")) {
      fieldError(data.field, data.error || "Check this field.");
      field[data.field]?.focus();
    } else if (res.status === 400) {
      sayAlert("Something in the form didn’t go through. Check it and try again, or email hello@all-ai-network.org.");
    } else if (res.status === 429) {
      sayAlert("We’ve had several notes from your network in the last hour. Try again later, or email hello@all-ai-network.org.");
    } else {
      sayAlert("We couldn’t save your note just now. Try again in a minute, or email hello@all-ai-network.org.");
    }
  } catch {
    sayAlert("Your note didn’t reach us. Check your connection and try again, or email hello@all-ai-network.org.");
  } finally {
    window.clearTimeout(timer);
    busy(false);
  }
}

/** The inbox has the note: the form gives way to a thank-you, step 1 ticks and the rail lights to step 2. */
function finish(v: { name: string; email: string; message: string }): void {
  sent = { name: v.name, email: v.email };
  const first = v.name.split(/\s+/)[0] ?? "";
  const t = $("[data-tk-done-t]"), d = $("[data-tk-done-d]");
  if (t) t.textContent = first ? `Thanks, ${first}. Your note is in.` : "Thanks. Your note is in.";
  if (d) d.textContent = BOOKING[topic] ? `We’ll reply to ${v.email}. Want to talk sooner? Pick a time below.` : `We’ll reply to ${v.email}.`;
  if (form) form.hidden = true;
  if (done) { done.hidden = false; done.focus({ preventScroll: true }); }
  steps?.classList.add("is-sent");
  showTime(topic);
  // a scheduler that opened before the note was written opens again with the visitor's name and email
  if (BOOKING[topic] && cal.get(topic) && !cal.get(topic)!.prefilled) { cal.get(topic)!.el.remove(); cal.delete(topic); showTime(topic); }
}

function again(): void {
  sent = null;
  if (field.message) field.message.value = WORDS[topic].starter;
  steps?.classList.remove("is-sent");
  if (done) done.hidden = true;
  if (form) form.hidden = false;
  showTime(topic);
  field.message?.focus();
}

/* ─────────────── step 2: a time to talk ─────────────── */
type CalApi = ((...args: unknown[]) => void) & { ns: Record<string, (...args: unknown[]) => void>; loaded?: boolean; q?: unknown[] };
type CalWindow = Window & { Cal?: CalApi };

/** Cal.com's official embed snippet: queues calls on window.Cal and loads embed.js on the first one. */
function calApi(): CalApi {
  /* eslint-disable */
  (function (C: any, A: string, L: string) { let p = function (a: any, ar: any) { a.q.push(ar); }; let d = C.document; C.Cal = C.Cal || function () { let cal = C.Cal; let ar = arguments; if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement("script")).src = A; cal.loaded = true; } if (ar[0] === L) { const api: any = function () { p(api, arguments); }; const namespace = ar[1]; api.q = api.q || []; if (typeof namespace === "string") { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ["initNamespace", namespace]); } else p(cal, ar); return; } p(cal, ar); }; })(window, CAL_EMBED, "init");
  /* eslint-enable */
  return (window as CalWindow).Cal!;
}

const cal = new Map<Topic, { el: HTMLElement; prefilled: boolean }>();
let calSeq = 0;
let timeNear = false;

/** Embed the topic's scheduler (once per topic; later visits show the same one). */
function mountCal(t: Topic, link: string): void {
  if (!calFrame) return;
  cal.forEach((c, k) => { c.el.hidden = k !== t; });
  if (cal.has(t)) return;
  const ns = `tk-${t}-${++calSeq}`;
  const el = document.createElement("div");
  el.className = "tk-cal__embed";
  el.id = `tk-cal-${ns}`;
  calFrame.append(el);
  calFrame.classList.remove("is-ready");
  if (calFail) calFail.hidden = true;
  // the scheduler gets the visitor's name and email only, never the note they typed
  const who = sent ?? { name: field.name?.value.trim() ?? "", email: field.email?.value.trim() ?? "" };
  const prefill: Record<string, string> = {};
  if (who.name) prefill.name = who.name;
  if (who.email && EMAIL_RE.test(who.email)) prefill.email = who.email;
  cal.set(t, { el, prefilled: Boolean(prefill.email) });

  const Cal = calApi();
  Cal("init", ns, { origin: CAL_ORIGIN });
  const api = Cal.ns[ns];
  api("inline", { elementOrSelector: `#${el.id}`, calLink: link, config: { layout: "month_view", theme: "dark", ...prefill } });
  const brand = colorOf(t);
  // the booker keeps its event details (hiding them squeezes Cal.com's layout into a sliver)
  api("ui", { theme: "dark", layout: "month_view", cssVarsPerTheme: { light: { "cal-brand": brand }, dark: { "cal-brand": brand } } });
  let ready = false;
  api("on", { action: "linkReady", callback: () => { ready = true; calFrame.classList.add("is-ready"); } });
  api("on", { action: "linkFailed", callback: () => { if (calFail) calFail.hidden = false; calFrame.classList.add("is-ready"); } });
  // no answer at all (blocked by an extension, offline): say what to do instead
  window.setTimeout(() => { if (!ready && cal.get(t)?.el === el && calFail) calFail.hidden = false; }, 15000);
}

function showTime(t: Topic): void {
  const link = BOOKING[t];
  if (later) later.hidden = Boolean(link);
  if (calBox) calBox.hidden = !link;
  bodyGrid?.classList.toggle("tk-body--cal", Boolean(link));
  if (laterD) laterD.textContent = sent ? "We’ll email you a few times to talk within two business days." : "Send your note and we’ll email you a few times to talk within two business days.";
  if (link && timeNear) mountCal(t, link);
  else if (!link) cal.forEach((c) => { c.el.hidden = true; });
}

/* ─────────────── wiring ─────────────── */
function start(): void {
  // the topic the address names is the one the dropdown opens on (talk-topic.ts)
  const asked = topicFrom(location.search);
  choose(asked, { animate: false, fromUser: false });
  // a page that knows the place (states.html sends ?place=Ohio) finishes the region starter for the visitor
  const place = new URL(location.href).searchParams.get("place")?.trim().slice(0, 60);
  if (asked === "region" && place && field.message && untouched()) field.message.value = `${WORDS.region.starter}${place}. `;
  // colours ease between topics only after the first paint, so the page never fades in from amber
  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add("tk-ready")));

  pick?.addEventListener("change", () => { if (isTopic(pick.value)) choose(pick.value, { animate: true, fromUser: true }); });
  if (pick && pickBox) mountTopicMenu(pick, pickBox);

  // the caret waits at the end of the starter, ready to carry on
  field.message?.addEventListener("focus", () => {
    const m = field.message!;
    if (untouched() && m.value) requestAnimationFrame(() => m.setSelectionRange(m.value.length, m.value.length));
  });
  // an error clears as soon as its field is edited
  (["name", "email", "message"] as FieldKey[]).forEach((k) => field[k]?.addEventListener("input", () => { if (field[k]?.getAttribute("aria-invalid") === "true") fieldError(k, ""); }));
  form?.addEventListener("submit", (e) => { void submit(e as SubmitEvent); });
  $("[data-tk-again]")?.addEventListener("click", again);

  holdCopyHeight();
  void document.fonts?.ready.then(() => { holdCopyHeight(); fitPick(); });
  if (copy && "ResizeObserver" in window) {
    let w = copy.getBoundingClientRect().width;
    new ResizeObserver(() => { const nw = copy.getBoundingClientRect().width; if (Math.abs(nw - w) > 1) { w = nw; holdCopyHeight(); fitPick(); } }).observe(copy);
  }

  // the calendar is on the first screen, so it loads as the page opens (the observer answers at once); a window
  // scrolled away from it still loads it before it comes into view
  if (timeCard && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        timeNear = true;
        week?.classList.add("is-in");
        showTime(topic);
        io.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    io.observe(timeCard);
  } else { timeNear = true; week?.classList.add("is-in"); showTime(topic); }

  mountLoops();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
