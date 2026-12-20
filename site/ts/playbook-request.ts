/**
 * playbook-request.ts — how an Innovation Lab or a hackathon starts now: one request.
 *
 * A chapter makes one in New Event, picks With ALL's Team, and sends a single request. This
 * shows that as a film of the real dashboard (a demo chapter, a real cursor making every click,
 * like the "Show me" clips), with a button per step that jumps the film to it. Under it, the
 * stages on the event page the request opens.
 *
 * The film comes from the markdown: the "[Show me, 0:41](…/film/how/x.mp4)" line right after the
 * first :::steps block in chapter one. Anyone reading the markdown elsewhere gets the numbered
 * list and the link. A new film needs its step times here (KINDS[slug].at).
 *
 * The stages' words are the dashboard's own (network-api src/lib/project-planning.ts LAB_STAGES).
 *
 * It also tidies these two playbooks: reference sections fold, the example briefs are tabs,
 * and the founding chapter's own stories close the page.
 */

import { HIRED } from "./hired";
import type { PlaybookMeta } from "./playbook-metadata";

const NEW_EVENT_URL = "https://dashboard.all-ai-network.org/events/new";
const START_CHAPTER_URL = "https://dashboard.all-ai-network.org/sign-up?role=officer";
const FILM_ID = "see-the-request";

interface RequestKind {
  label: string;
  /** "an Innovation Lab": how a sentence names one. */
  article: string;
  /** When each of STEPS starts in the film, in seconds. */
  at: number[];
  /** Where a reader running it alone goes next, on this page. */
  ownHref: string;
  ownLink: string;
  /** Heading ids that wait behind a tap, with the line that says what's inside. */
  folds: Record<string, string>;
  /** The heading over the founding chapter's stories, at the end of the page. */
  storiesTitle: string;
  talk: string;
}

const KINDS: Record<string, RequestKind> = {
  "innovation-labs": {
    label: "Innovation Lab",
    article: "an Innovation Lab",
    at: [0, 6.3, 9.6, 13.4, 16.4, 20.9, 29.1, 32.8],
    ownHref: "#bringing-your-own-sponsor",
    ownLink: "How to bring your own sponsor",
    folds: {
      "bringing-your-own-sponsor": "Three meetings, the NDA talk, and where to find companies",
      "example-problem-statements": "What a good brief has, and three real ones",
    },
    storiesTitle: "Labs We've Run",
    talk: "./talk.html?topic=chapter",
  },
  hackathons: {
    label: "Hackathon",
    article: "a hackathon",
    at: [0, 6, 9.4, 13.3, 16.2, 20.8, 28.8, 32.5],
    ownHref: "#the-ten-week-countdown",
    ownLink: "The ten-week countdown",
    folds: {},
    storiesTitle: "Hackathons We've Run",
    talk: "./talk.html?topic=chapter",
  },
};

/** The film's steps: the button, and the line under the film while it plays. */
const STEPS: Array<[name: string, line: string]> = [
  ["Start", "Events, then New Event, then the kind you're making."],
  ["When", "A month is enough. The organizer meeting sets the real dates."],
  ["Where", "In person, virtual or hybrid. Your best guess at the room is fine."],
  ["Students", "About how many. Not Sure Yet works too."],
  ["ALL's Help", "Pick With ALL's Team. It's free, and they work with you at every stage."],
  ["Sponsors", "Name one and ALL's team reaches out to them first. Leave it empty and they find them."],
  ["Send", "Check the card and send. That's the whole request."],
  ["Event Page", "A draft your chapter and ALL's team both edit. Next is one organizer meeting."],
];

export function requestFor(slug: string): RequestKind | undefined {
  return KINDS[slug];
}

/* ── The event page's stages ───────────────────────────────────────────── */

interface Stage {
  short: string;
  label: string;
  hint: string;
}

const STAGES: Array<{ group: string; stages: Stage[] }> = [
  {
    group: "Planning",
    stages: [
      { short: "Request", label: "Request Sent", hint: "One request to the team at ALL. It ticks itself when it's sent." },
      {
        short: "Meeting",
        label: "Organizer Meeting",
        hint: "Everyone organizing the event meets once, ALL's team included, to settle the dates, sponsors, size, rooms and funding.",
      },
      { short: "Sponsors", label: "Outreach to Sponsors", hint: "Reaching out to sponsors who want this event." },
    ],
  },
  {
    group: "Getting Ready",
    stages: [
      { short: "Tracks", label: "Problem Definition", hint: "The problem statements teams pick from, and the rubric they're judged by." },
      { short: "Sign-Ups", label: "Event Sign-Ups", hint: "Mentors and students sign up at the event link. Tell students the kind of problem, the prize pool, and that they'll be put on a team." },
    ],
  },
  {
    group: "During the Event",
    stages: [
      { short: "Kickoff", label: "Kickoff Event", hint: "Show the problem statements and share the teams." },
      { short: "Midpoint", label: "Midpoint Checkpoint", hint: "See how each team is doing and follow up with any that are stuck." },
      { short: "Hand-In", label: "Submission Deadline", hint: "Teams hand in their repository and presentation, as the rubric asks." },
      { short: "Final", label: "Final Event", hint: "Top teams present to everyone. The rest show their work in a poster session first." },
    ],
  },
];

/* ── Icons ─────────────────────────────────────────────────────────────── */

const svg = (d: string, w = 1.9): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ARROW = svg(`<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>`, 2);
const CHECK = svg(`<path d="m5 12.5 4.5 4.5L19 7.5"/>`, 2.6);
const PLAY = svg(`<path d="M8 5v14l11-7z" fill="currentColor"/>`);
const PAUSE = svg(`<path d="M8 5v14M16 5v14"/>`, 3);
const WIDE = svg(`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`);
const CHEVRON = svg(`<path d="m6 9 6 6 6-6"/>`, 2);

const goButton = (href: string, words: string): string =>
  `<a class="al-go" href="${href}" rel="noopener"><span class="al-go__t">${words}</span><span class="al-go__arr" aria-hidden="true">${ARROW}</span></a>`;

/** Under the header's line: the request for real, and the film of it on this page. */
export function renderRequestActions(slug: string): string {
  if (!requestFor(slug)) return "";
  return `
    <div class="rqh">
      ${goButton(NEW_EVENT_URL, "Start Your Request")}
      <a class="al-more" href="#${FILM_ID}">Watch It First${ARROW}</a>
    </div>`;
}

/* ── The companies ─────────────────────────────────────────────────────── */

/** Only what's true of each name: these sponsored a Lab (the Labs playbook names all five)... */
const LAB_SPONSORS = ["Rockwell Automation", "NVIDIA", "OpenAI", "Brady", "Juno"];
/** ...and members were hired at these (hired.ts says where each one comes from). Neither list is the other. */
const HIRED_AT = ["NASA", "SpaceX", "Google", "Apple"];

/** In the header, under the film: who has backed a Lab, and where members went. */
export function renderCompanies(slug: string): string {
  if (!requestFor(slug)) return "";
  const row = (title: string, names: string[]): string => `
      <div class="rqc__g">
        <p>${title}</p>
        <ul>${names
          .map((n) => HIRED.find((l) => l.name === n))
          .map((l) => {
            if (!l) return "";
            const h = Math.round((l.size ?? 26) * 0.92);
            return `<li><img src="${l.file}" alt="${l.name}" width="${Math.round((l.w / l.h) * h)}" height="${h}"${l.mono ? ' class="is-mono"' : ""} loading="lazy" decoding="async" /></li>`;
          })
          .join("")}</ul>
      </div>`;
  return `
    <div class="rqc">${row("They've sponsored our Innovation Labs", LAB_SPONSORS)}${row("Our members have been hired at", HIRED_AT)}
    </div>`;
}

/* ── The film of a request ─────────────────────────────────────────────── */

const REDUCED = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function buildRequest(kind: RequestKind, src: string, runtime: string): HTMLElement {
  const box = document.createElement("section");
  box.className = "rq pbf--wide";
  box.id = FILM_ID;
  box.setAttribute("aria-label", `How to request ${kind.article}, step by step`);
  box.innerHTML = `
    <header class="rq__bar">
      <p class="rq__name"><b>New Event</b><span>${kind.label}</span></p>
      <p class="rq__note">The real dashboard, start to finish${runtime ? ` in ${runtime}` : ""}. Silent.</p>
    </header>
    <div class="rq__film">
      <video muted playsinline loop preload="none" poster="${src.replace(/\.mp4$/i, ".jpg")}" src="${src}"
        aria-label="A silent film of the dashboard: a cursor fills in New Event for ${kind.article}, picks With ALL's Team, sends the request, and lands on the event page"></video>
      <div class="rq__ctl">
        <button type="button" data-play></button>
        <button type="button" data-wide aria-label="Full screen">${WIDE}</button>
      </div>
    </div>
    <ol class="pbf-rq rq__steps">${STEPS.map(([name], i) => `<li><button type="button"><i aria-hidden="true"></i><span aria-hidden="true">${i + 1}</span>${name}</button></li>`).join("")}</ol>
    <p class="rq__line"></p>
    <div class="rq__after">
      <p class="rq__after-t">Then <b>one shared page</b>, ticked off by you and ALL's team</p>
      <div class="rq__track"></div>
      <p class="rq__hint" aria-live="polite"></p>
    </div>
    <footer class="rq__foot">
      ${goButton(NEW_EVENT_URL, "Start Your Request")}
      <p>Running it yourself? Pick <b>On Your Own</b>: the same event page, free, and no request goes out. <a href="${kind.ownHref}">${kind.ownLink}</a>.<br />No chapter yet? <a href="${START_CHAPTER_URL}" rel="noopener">Start one</a>. Questions first? <a href="${kind.talk}">Talk with us</a>.</p>
    </footer>`;
  const q = <T extends HTMLElement>(sel: string): T => box.querySelector<T>(sel)!;
  const video = q<HTMLVideoElement>("video");
  const playBtn = q<HTMLButtonElement>("[data-play]");
  const steps = Array.from(box.querySelectorAll<HTMLButtonElement>(".rq__steps button"));

  /* Plays while it's on screen, until someone pauses it. Reduced motion: only when asked. */
  let wanted = !REDUCED;
  let onScreen = false;
  const sync = (): void => {
    if (wanted && onScreen && !document.hidden) void video.play().catch(() => {});
    else video.pause();
  };
  const face = (): void => {
    playBtn.innerHTML = video.paused ? PLAY : PAUSE;
    playBtn.setAttribute("aria-label", video.paused ? "Play" : "Pause");
  };
  const toggle = (): void => {
    wanted = video.paused;
    onScreen = true;
    sync();
  };
  playBtn.addEventListener("click", toggle);
  video.addEventListener("click", toggle);
  video.addEventListener("play", face);
  video.addEventListener("pause", face);
  q("[data-wide]").addEventListener("click", () => {
    // iPhones only take a video full screen through their own call.
    const v = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (v.requestFullscreen) void v.requestFullscreen().catch(() => {});
    else v.webkitEnterFullscreen?.();
  });
  // Full screen gets the browser's own controls; on the page, the two buttons do.
  document.addEventListener("fullscreenchange", () => { video.controls = document.fullscreenElement === video; });
  video.addEventListener("error", () => { q(".rq__note").innerHTML = `The film didn't load. <a href="${src}" target="_blank" rel="noopener">Open it in a new tab</a>`; });
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(video);
    document.addEventListener("visibilitychange", sync);
  }

  let shown = -1;
  const mark = (t: number): void => {
    const now = Math.max(0, kind.at.filter((x) => x <= t + 0.05).length - 1);
    const end = kind.at[now + 1] ?? (video.duration || kind.at[now] + 9);
    steps[now].style.setProperty("--p", String(Math.min(1, Math.max(0, (t - kind.at[now]) / (end - kind.at[now])))));
    if (now === shown) return;
    shown = now;
    steps.forEach((b, i) => {
      b.classList.toggle("is-done", i < now);
      if (i === now) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    q(".rq__line").textContent = STEPS[now][1];
  };
  video.addEventListener("timeupdate", () => { if (!video.seeking) mark(video.currentTime); });
  steps.forEach((b, i) =>
    b.addEventListener("click", () => {
      const to = kind.at[i];
      const jump = (): void => { video.currentTime = to; };
      if (video.readyState) jump();
      else {
        video.addEventListener("loadedmetadata", jump, { once: true });
        video.preload = "auto";
      }
      mark(to);
      wanted = true;
      onScreen = true;
      sync();
    }),
  );
  face();
  mark(0);

  /* What follows: the event page's stages, each a tap from its one line. */
  const track = q(".rq__track");
  let i = 0;
  STAGES.forEach((g) => {
    const col = document.createElement("div");
    col.className = "rq__grp";
    col.style.setProperty("--n", String(g.stages.length));
    col.innerHTML = `<span class="rq__grp-t">${g.group}</span><ol class="pbf-rq"></ol>`;
    g.stages.forEach((x) => {
      const li = document.createElement("li");
      li.style.setProperty("--i", String(i++));
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rq__stop";
      b.innerHTML = `<span aria-hidden="true"></span>${x.short}`;
      b.addEventListener("click", () => pick(b, x));
      li.appendChild(b);
      col.querySelector("ol")!.appendChild(li);
    });
    track.appendChild(col);
  });
  const pick = (b: Element, x: Stage): void => {
    track.querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    q(".rq__hint").innerHTML = `<b>${x.label}.</b> ${x.hint}`;
  };
  pick(track.querySelector("button")!, STAGES[0].stages[0]);
  return box;
}

/* ── The rest of the page, made shorter ────────────────────────────────── */

/** Open the fold an anchor sits in, so a link into it lands on something. */
export function openFoldFor(target: Element): void {
  const fold = target.closest("details");
  if (fold) fold.open = true;
}

/** A section behind its own heading. The heading keeps its id, so links still land. */
function foldSection(h3: HTMLElement, line: string): HTMLDetailsElement {
  const fold = document.createElement("details");
  fold.className = "rqf";
  const sum = document.createElement("summary");
  const body = document.createElement("div");
  body.className = "rqf__body";
  h3.before(fold);
  let n = fold.nextElementSibling;
  while (n && !(n !== h3 && /^H[23]$/.test(n.tagName))) {
    const after = n.nextElementSibling;
    if (n !== h3) body.appendChild(n);
    n = after;
  }
  const words = document.createElement("span");
  words.className = "rqf__w";
  const small = document.createElement("small");
  small.textContent = line;
  words.append(h3, small);
  const mark = document.createElement("span");
  mark.className = "rqf__mark";
  mark.innerHTML = CHEVRON;
  sum.append(words, mark);
  fold.append(sum, body);
  return fold;
}

/** Cards that each carry their own title, in a row: one at a time, as tabs. */
function tabBriefs(body: HTMLElement): void {
  const heads = Array.from(body.children).filter((c) => c.matches(".pbf--cards") && c.querySelector(".pbf__cap"));
  if (heads.length < 2) return;
  const wrap = document.createElement("div");
  wrap.className = "rqt";
  const list = document.createElement("div");
  list.className = "rqt__tabs";
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Example briefs");
  heads[0].before(wrap);
  wrap.appendChild(list);
  const tabs: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];
  const pick = (i: number): void =>
    tabs.forEach((t, k) => {
      t.setAttribute("aria-selected", String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
  heads.forEach((head, i) => {
    const panel = document.createElement("div");
    panel.id = `brief-${i + 1}`;
    panel.setAttribute("role", "tabpanel");
    const tab = document.createElement("button");
    tab.type = "button";
    tab.id = `brief-tab-${i + 1}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("aria-labelledby", tab.id);
    tab.textContent = (head.querySelector(".pbf__cap")?.textContent ?? "").split(",")[0];
    let n: Element | null = head;
    while (n && n !== heads[i + 1]) {
      const after: Element | null = n.nextElementSibling;
      panel.appendChild(n);
      n = after;
    }
    tab.addEventListener("click", () => pick(i));
    tab.addEventListener("keydown", (e) => {
      const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (to === null) return;
      e.preventDefault();
      const k = (to + tabs.length) % tabs.length;
      pick(k);
      tabs[k].focus();
    });
    tabs.push(tab);
    panels.push(panel);
    list.appendChild(tab);
    wrap.appendChild(panel);
  });
  pick(0);
}

/** "Your chapter's $2,000": the amount large, its first sentence, and the rule a tap away. */
function drawMoney(root: HTMLElement): void {
  const card = Array.from(root.querySelectorAll<HTMLElement>(".pbf-rules.is-one")).find((c) => /^Your chapter's \$[\d,]+$/.test(c.querySelector(".pbf-rule__t")?.textContent ?? ""));
  const text = card?.querySelector("p")?.textContent?.trim() ?? "";
  const cut = text.indexOf(". ");
  if (!card || cut === -1) return;
  const box = document.createElement("aside");
  box.className = "rqm";
  box.innerHTML = `<b class="rqm__v"></b><div><p></p><details><summary>The full rule</summary><p></p></details></div>`;
  box.querySelector("b")!.textContent = card.querySelector(".pbf-rule__t")!.textContent!.match(/\$[\d,]+/)![0];
  const [first, rest] = Array.from(box.querySelectorAll("p"));
  first.textContent = text.slice(0, cut + 1);
  rest.textContent = text.slice(cut + 2);
  card.replaceWith(box);
}

/** The text and photos before chapter one move to the end, under their own heading. */
function moveStories(root: HTMLElement, title: string): void {
  const before: Element[] = [];
  for (const c of Array.from(root.children)) {
    if (c.matches("h2")) break;
    if (!c.matches("h1, .pbr-lede")) before.push(c);
  }
  if (!before.length) return;
  const h2 = document.createElement("h2");
  h2.className = "rq-stories";
  h2.id = "stories";
  h2.textContent = title;
  root.append(h2, ...before);
}

export function dressRequest(root: HTMLElement, meta: PlaybookMeta): void {
  const kind = requestFor(meta.slug);
  if (!kind) return;
  const steps = root.querySelector<HTMLElement>("h2.pbr-chapter ~ .pbf--steps");
  // The film's link right after the steps; without one, the steps stay as they are.
  const line = steps?.nextElementSibling;
  const link = line?.matches("p") ? line.querySelector<HTMLAnchorElement>("a[href$='.mp4']") : null;
  if (steps && line && link) {
    // The site is all-ai-network.org, so its own files load from here (and from a dev server).
    const src = link.getAttribute("href")!.replace(/^https:\/\/all-ai-network\.org\//, "./");
    steps.replaceWith(buildRequest(kind, src, link.textContent?.match(/\d+:\d{2}/)?.[0] ?? ""));
    line.remove();
  }
  drawMoney(root);
  moveStories(root, kind.storiesTitle);
  for (const [id, line] of Object.entries(kind.folds)) {
    const h3 = root.querySelector<HTMLElement>(`h3[id="${id}"]`);
    if (h3) tabBriefs(foldSection(h3, line).querySelector<HTMLElement>(".rqf__body")!);
  }
  document.addEventListener("click", (e) => {
    const href = (e.target as Element | null)?.closest?.("a[href^='#']")?.getAttribute("href");
    const target = href && href.length > 1 ? document.getElementById(decodeURIComponent(href.slice(1))) : null;
    if (target) openFoldFor(target);
  });
}
