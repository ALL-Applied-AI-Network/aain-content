/**
 * playbook-request.ts — how an Innovation Lab or a hackathon starts now: one request.
 *
 * A chapter makes one in New Event, picks With ALL's Team, and sends a single request. This
 * shows that as a film of the real dashboard (a demo chapter, a real cursor making every click,
 * like the "Show me" clips), with a button per step that jumps the film to it.
 *
 * The film comes from the markdown: the "[Show me, 0:41](…/film/how/x.mp4)" line right after the
 * first :::steps block in chapter one. Anyone reading the markdown elsewhere gets the numbered
 * list and the link. A new film needs its step times here (KINDS[slug].at).
 *
 * It also makes each of these two playbooks one story: its chapters' photos, timelines and numbers with
 * the story's scenes between them (playbook-story.ts), then the full text in one fold, and the Labs or
 * hackathons the founding chapter has run.
 */

import { HIRED } from "./hired";
import type { PlaybookMeta } from "./playbook-metadata";
import { tellStory } from "./playbook-story";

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
  /** Sections that are only in "All of It, in Writing": the story covers them with drawings. */
  written: string[];
  /** Chapters that show their photo, timeline and numbers here, and the rest in writing. */
  chapters: string[];
  /** Of those, the ones the story tells whole: their timeline and numbers go in writing too. */
  told: string[];
  /** Real footage over a chapter's photo, by heading id: the fall 2026 Lab, and the hackathon with Discovery World. */
  clips: Record<string, string>;
  /** The heading over the founding chapter's stories, at the end of the page. */
  storiesTitle: string;
  talk: string;
}

const KINDS: Record<string, RequestKind> = {
  "innovation-labs": {
    label: "Innovation Lab",
    article: "an Innovation Lab",
    at: [0, 6.3, 9.6, 13.4, 16.4, 21, 31.3, 35],
    ownHref: "#bringing-your-own-sponsor",
    ownLink: "Bring your own sponsor",
    written: ["bringing-your-own-sponsor", "example-problem-statements"],
    chapters: ["run-the-lab", "showcase-and-handoff"],
    told: [],
    clips: { "run-the-lab": "lab-build", "showcase-and-handoff": "lab-demos" },
    storiesTitle: "Labs We've Run",
    talk: "./talk.html?topic=chapter",
  },
  hackathons: {
    label: "Hackathon",
    article: "a hackathon",
    at: [0, 6, 9.4, 13.3, 16.2, 20.8, 31.1, 34.8],
    ownHref: "#the-ten-week-countdown",
    ownLink: "The ten-week countdown",
    written: [],
    chapters: ["plan-it", "run-it", "wrap-it"],
    told: ["run-it"],
    clips: { "run-it": "atrium", "wrap-it": "students-explain" },
    storiesTitle: "Hackathons We've Run",
    talk: "./talk.html?topic=chapter",
  },
};

/** The film's steps: the button, and the line under the film while it plays. */
const STEPS: Array<[name: string, line: string]> = [
  ["Start", "Events, then New Event, then the kind you're making."],
  ["When", "A month is enough."],
  ["Where", "Your best guess is fine."],
  ["Students", "About how many."],
  ["ALL's Help", "Pick With ALL's Team. It's free."],
  ["Sponsors", "Dream big, or leave it empty. ALL's team reaches out."],
  ["Send", "That's the whole request."],
  ["Event Page", "You and ALL's team share it from here."],
];

export function requestFor(slug: string): RequestKind | undefined {
  return KINDS[slug];
}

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

interface Company { name: string; file?: string; w?: number; h?: number; size?: number; mono?: boolean; kind?: string }

/**
 * Only what's true of each name. These nine sponsor or sponsored a Lab: Brady (fall 2024), Juno (spring 2025),
 * Xorbix (fall 2025), Persistent Systems with Databricks, then Rockwell Automation, NVIDIA and OpenAI
 * (fall 2026), and NASA (spring 2027, signed: Adrian, 2026-12-20). about.html lists all but NASA.
 */
const LAB_SPONSORS = ["NASA", "Rockwell Automation", "NVIDIA", "OpenAI", "Databricks", "Persistent Systems", "Xorbix Technologies", "Brady", "Juno"];
/**
 * Who each hackathon built for: partners with the problem, not sponsors (the prize money came from
 * elsewhere). 2023, 2024, 2025, Hack 4 Health in January 2026, and 2026. Each logo is the partner's own
 * file: Next Step's from the clinic's referral form (marquette.edu/psychology), ComForce's from
 * comforcemilwaukee.com, both only trimmed. One without a file shows as its name; never draw one.
 */
const HACKATHON_PARTNERS: Company[] = [
  { name: "Discovery World", file: "./public/logos/partners/discovery-world.svg", w: 277, h: 293, size: 48, mono: true },
  { name: "Milwaukee Domes Alliance", file: "./public/logos/partners/milwaukee-domes.png", w: 500, h: 500, size: 48, kind: "tile" },
  hired("Medical College of Wisconsin"),
  { name: "Next Step Clinic", file: "./public/logos/partners/next-step-clinic.png", w: 540, h: 316, size: 48, kind: "tile" },
  { name: "ComForce MKE", file: "./public/logos/partners/comforce-mke.png", w: 920, h: 209, size: 40, mono: true },
];
/** Members were hired at these (hired.ts says where each one comes from). */
const HIRED_AT = ["NASA", "SpaceX", "Google", "Apple"];

function hired(name: string): Company {
  return HIRED.find((l) => l.name === name) ?? { name };
}

/** In the header, under the film: who has backed a Lab, who the hackathons built for, where members went. */
export function renderCompanies(slug: string): string {
  if (!requestFor(slug)) return "";
  const mark = (c: Company): string => {
    if (!c.file || !c.w || !c.h) return `<li class="rqc__name">${c.name}</li>`;
    const h = Math.round((c.size ?? 26) * 1.08);
    const cls = [c.mono && "is-mono", c.kind === "tile" && "is-tile"].filter(Boolean).join(" ");
    return `<li><img src="${c.file}" alt="${c.name}" title="${c.name}" width="${Math.round((c.w / c.h) * h)}" height="${h}"${cls ? ` class="${cls}"` : ""} loading="lazy" decoding="async" /></li>`;
  };
  const row = (title: string, list: Company[]): string => `
      <div class="rqc__g">
        <p>${title}</p>
        <ul>${list.map(mark).join("")}</ul>
      </div>`;
  const labs = row("Lab sponsors", LAB_SPONSORS.map(hired));
  const hacks = row("Hackathon partners", HACKATHON_PARTNERS);
  return `
    <div class="rqc">${slug === "hackathons" ? hacks + labs : labs + hacks}${row("Members hired at", HIRED_AT.map(hired))}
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
      <p class="rq__note">The real dashboard${runtime ? `, ${runtime}` : ""}</p>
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
    <footer class="rq__foot">
      ${goButton(NEW_EVENT_URL, "Start Your Request")}
      <p><a href="${kind.ownHref}">${kind.ownLink}</a><a href="${START_CHAPTER_URL}" rel="noopener">Start a chapter</a><a href="${kind.talk}">Talk with us</a></p>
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

  return box;
}

/* ── The rest of the page, made shorter ────────────────────────────────── */

/** Open the fold an anchor sits in, so a link into it lands on something. */
export function openFoldFor(target: Element): void {
  const fold = target.closest("details");
  if (fold) fold.open = true;
}

/** Everything the page shows as a drawing, in the playbook's own words. Headings keep their ids, so links still land. */
function writtenFold(parts: Element[]): HTMLDetailsElement {
  const fold = document.createElement("details");
  fold.className = "rqf";
  fold.innerHTML = `<summary><h3 id="in-writing">All of It, in Writing</h3><span class="rqf__mark">${CHEVRON}</span></summary><div class="rqf__body"></div>`;
  fold.querySelector(".rqf__body")!.append(...parts);
  return fold;
}

/** A heading and everything under it, up to the next one. */
function sectionOf(h3: HTMLElement): Element[] {
  const parts: Element[] = [h3];
  for (let n = h3.nextElementSibling; n && !/^H[23]$/.test(n.tagName); n = n.nextElementSibling) parts.push(n);
  return parts;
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

/** What a chapter shows at a glance. Everything else in it is in writing, at the end. */
const AT_A_GLANCE = "h3, .pbf--timeline, .pbf--numbers, .pbf--split, .pbf--steps, .pbf-photo, .rq, .rqm, .pbr-lead";

/** Each chapter: its photo carries the heading, then the drawn parts. Gives back the rest. */
function shortenChapters(root: HTMLElement, { chapters, told }: RequestKind): Element[] {
  const written: Element[] = [];
  for (const id of chapters) {
    const h2 = root.querySelector<HTMLElement>(`h2[id="${id}"]`);
    if (!h2) continue;
    const shown = told.includes(id) ? ".pbf-photo, .pbr-lead" : AT_A_GLANCE;
    const rest: Element[] = [];
    let photo: Element | null = null;
    for (let n = h2.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) {
      if (n.matches(".pbf-photo")) photo ??= n;
      if (!n.matches(shown)) rest.push(n);
    }
    if (rest.length) {
      const h3 = document.createElement("h3");
      h3.id = `${id}-details`;
      h3.textContent = h2.textContent;
      rest.forEach((n) => n.remove());
      written.push(h3, ...rest);
    }
    if (photo) {
      const lead = h2.nextElementSibling?.matches(".pbr-lead") ? h2.nextElementSibling : null;
      const top = document.createElement("div");
      top.className = "rqx pbf--wide";
      h2.before(top);
      photo.querySelector(".pbf-photo__cap")?.remove();
      top.append(photo, h2);
      if (lead) top.append(lead);
    }
  }
  return written;
}

/** "$5K", "40%", "30 min": the number climbs to itself. Text with no number, or a pair of them, stays put. */
function countUp(el: HTMLElement): void {
  const full = el.textContent ?? "";
  const parts = full.match(/^(\D*)(\d+)(\D*)$/);
  if (!parts) return;
  const to = +parts[2];
  const from = performance.now();
  const tick = (now: number): void => {
    const k = Math.min(1, (now - from) / 900);
    el.textContent = k === 1 ? full : `${parts[1]}${Math.round(to * (1 - (1 - k) ** 3))}${parts[3]}`;
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Motion: each figure plays once as it comes into view (the styles key on .is-live), and the chapter
 * photos become footage. Reduced motion gets the finished drawings and the photos.
 */
function bringToLife(root: HTMLElement, clips: Record<string, string>): void {
  if (REDUCED || typeof IntersectionObserver !== "function") return;
  root.classList.add("rq-moves");
  const once = new IntersectionObserver(
    (seen) =>
      seen.forEach((e) => {
        if (!e.isIntersecting) return;
        once.unobserve(e.target);
        e.target.classList.add("is-live");
        e.target.querySelectorAll<HTMLElement>(".pbf-num__v, .pbf-split__v").forEach(countUp);
      }),
    { threshold: 0.3 },
  );
  root.querySelectorAll(":scope > .pbf, .rqm").forEach((f) => once.observe(f));

  const playing = new IntersectionObserver((seen) =>
    seen.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) void v.play().catch(() => {});
      else v.pause();
    }),
  );
  for (const [id, clip] of Object.entries(clips)) {
    const photo = root.querySelector<HTMLElement>(`.rqx:has([id="${id}"]) .pbf-photo`);
    if (!photo) continue;
    const v = document.createElement("video");
    v.muted = v.loop = v.playsInline = true;
    v.preload = "none";
    v.setAttribute("aria-hidden", "true");
    v.src = `./public/clips/${clip}.mp4`;
    // The photo stays underneath until there's a frame to show.
    v.addEventListener("playing", () => v.classList.add("is-on"), { once: true });
    photo.append(v);
    playing.observe(v);
  }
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
  root.querySelector(".pbf-help")?.remove(); // the chapters are short enough to be their own summary
  drawMoney(root);
  const written = kind.written.flatMap((id) => {
    const h3 = root.querySelector<HTMLElement>(`h3[id="${id}"]`);
    return h3 ? sectionOf(h3) : [];
  });
  written.forEach((n) => n.remove());
  written.push(...shortenChapters(root, kind));
  tellStory(root, meta.slug, REDUCED);
  root.append(writtenFold(written));
  moveStories(root, kind.storiesTitle);
  bringToLife(root, kind.clips);
  document.addEventListener("click", (e) => {
    const href = (e.target as Element | null)?.closest?.("a[href^='#']")?.getAttribute("href");
    const target = href && href.length > 1 ? document.getElementById(decodeURIComponent(href.slice(1))) : null;
    if (target) openFoldFor(target);
  });
}
