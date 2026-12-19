/**
 * playbook-request.ts — how an Innovation Lab or a hackathon starts now: one request.
 *
 * A chapter makes one in New Event, picks With ALL's Team, and sends a single request. This
 * draws that as something to try: the same questions, the request card, then the stages on
 * the event page it opens. It is a practice copy. Nothing typed here is sent or stored.
 *
 * The words are the dashboard's own (network-api src/lib/project-planning.ts PROJECT_TYPES and
 * LAB_STAGES, src/lib/event-setup.ts STEP_LABELS). When those change, change them here.
 *
 * The markdown stays the source for anyone reading it elsewhere: its first :::steps block in
 * chapter one is the same flow as a numbered list, and this takes that block's place.
 *
 * It also tidies these two playbooks: reference sections fold, the example briefs are tabs,
 * and the founding chapter's own stories close the page.
 */

import { escapeHtml } from "./main";
import type { PlaybookMeta } from "./playbook-metadata";

const NEW_EVENT_URL = "https://dashboard.all-ai-network.org/events/new";
const START_CHAPTER_URL = "https://dashboard.all-ai-network.org/sign-up?role=officer";
const TRY_ID = "try-the-request";

interface RequestKind {
  label: string;
  /** "an Innovation Lab": how a sentence names one. */
  article: string;
  /** The request card's title. */
  cardTitle: string;
  months: string[];
  lengths: string[];
  headcount: number;
  allBullets: string[];
  ownBullets: string[];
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
    cardTitle: "ALL Helps Make Your Lab Happen",
    months: ["September", "October", "January", "February"],
    lengths: ["8 Weeks", "6 Weeks", "4 Weeks"],
    headcount: 40,
    allBullets: ["Identify sponsor(s) and themed problem", "Working with you at every planning and management stage", "Negotiate prize pool and other resources with you"],
    ownBullets: ["Find your own sponsor", "Event and rubric set up on your own", "Funding negotiation on your own"],
    ownHref: "#bringing-your-own-sponsor",
    ownLink: "How to Bring Your Own Sponsor",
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
    cardTitle: "ALL Helps Make Your Hackathon Happen",
    months: ["October", "November", "February", "March"],
    lengths: ["A Weekend", "2 Days", "3 Days", "4 Days"],
    headcount: 60,
    allBullets: ["Identify sponsor(s) and themed problem", "Working with you at every planning and management stage", "Negotiate prizes and other resources with you"],
    ownBullets: ["Find your own sponsor", "Event and rubric set up on your own", "Prize negotiation on your own"],
    ownHref: "#the-ten-week-countdown",
    ownLink: "The Ten-Week Countdown",
    folds: {},
    storiesTitle: "Hackathons We've Run",
    talk: "./talk.html?topic=chapter",
  },
};

export function requestFor(slug: string): RequestKind | undefined {
  return KINDS[slug];
}

/* ── The event page's stages ───────────────────────────────────────────── */

interface Stage {
  short: string;
  label: string;
  hint: string;
  ownHint?: string;
  /** Only when ALL's team is on it. */
  withAll?: boolean;
}

const STAGES: Array<{ group: string; stages: Stage[] }> = [
  {
    group: "Planning",
    stages: [
      { short: "Request", label: "Request Sent", hint: "One request to the team at ALL. It ticks itself when it's sent.", withAll: true },
      {
        short: "Meeting",
        label: "Organizer Meeting",
        hint: "Everyone organizing the event meets once, ALL's team included, to settle the dates, sponsors, size, rooms and funding.",
        ownHint: "Your organizers meet once to settle the dates, sponsors, size, rooms and funding.",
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
const PEOPLE = svg(`<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0M10.5 19a5.5 5.5 0 0 1 11 0"/>`);
const PERSON = svg(`<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>`);
const SEND = svg(`<path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/>`);
const CHECK = svg(`<path d="m5 12.5 4.5 4.5L19 7.5"/>`, 2.6);
const CHEVRON = svg(`<path d="m6 9 6 6 6-6"/>`, 2);
const PLAY_AGAIN = svg(`<path d="M4 4v6h6"/><path d="M4.5 15a8 8 0 1 0 1.2-8.2L4 10"/>`);

const goButton = (href: string, words: string): string =>
  `<a class="al-go" href="${href}" rel="noopener"><span class="al-go__t">${words}</span><span class="al-go__arr" aria-hidden="true">${ARROW}</span></a>`;

/** Under the header's line: the request for real, and the practice one on this page. */
export function renderRequestActions(slug: string): string {
  if (!requestFor(slug)) return "";
  return `
    <div class="rqh">
      ${goButton(NEW_EVENT_URL, "Start Your Request")}
      <a class="al-more" href="#${TRY_ID}">Try It Here First${ARROW}</a>
    </div>`;
}

/* ── The practice request ──────────────────────────────────────────────── */

type StepId = "when" | "where" | "count" | "with" | "mind" | "send";
const ORDER: StepId[] = ["when", "where", "count", "with", "mind", "send"];
const RAIL: Record<StepId, string> = { when: "Roughly When", where: "Where", count: "Students", with: "ALL's Help", mind: "Sponsors in Mind", send: "Send" };
const QUESTION: Record<Exclude<StepId, "send">, string> = {
  when: "Roughly When?",
  where: "Where?",
  count: "About How Many Students?",
  with: "Would You Like ALL's Professional Help for FREE?",
  mind: "Any Sponsors in Mind?",
};
const PLACES = ["In Person", "Online", "Hybrid"];

interface State {
  step: StepId | "sent" | "own";
  month: string | null;
  length: string;
  place: string | null;
  /** undefined: not answered. null: Not Sure Yet. */
  count: number | null | undefined;
  who: "all" | "own" | null;
  /** undefined: not answered. "": nobody in mind. */
  mind: string | undefined;
}

function buildRequest(kind: RequestKind): HTMLElement {
  const fresh = (): State => ({ step: "when", month: null, length: kind.lengths[0], place: null, count: undefined, who: null, mind: undefined });
  let s = fresh();
  let draftCount = kind.headcount;

  const box = document.createElement("section");
  box.className = "rq pbf--wide";
  box.id = TRY_ID;
  box.setAttribute("aria-label", `Try the request for ${kind.article}`);
  box.innerHTML = `
    <header class="rq__bar">
      <p class="rq__name"><b>New Event</b><span>${kind.label}</span></p>
      <p class="rq__note">Practice copy. Nothing is sent.</p>
    </header>
    <div class="rq__body">
      <ol class="pbf-rq rq__rail"></ol>
      <div class="rq__stage"></div>
    </div>
    <div class="rq__after">
      <p class="rq__after-t"></p>
      <div class="rq__track"></div>
      <p class="rq__hint" aria-live="polite"></p>
    </div>
    <footer class="rq__foot">
      ${goButton(NEW_EVENT_URL, "Start Your Request")}
      <p>No chapter yet? <a href="${START_CHAPTER_URL}" rel="noopener">Start one</a>. Questions first? <a href="${kind.talk}">Talk with us</a>.</p>
    </footer>`;
  const q = <T extends HTMLElement>(sel: string): T => box.querySelector<T>(sel)!;
  // The lists are classed pbf-: the article numbers and rules every other list.
  const rail = q(".rq__rail");
  const stage = q(".rq__stage");

  const whenLine = (): string => (s.month ? `${s.month}, ${s.length.toLowerCase()}` : "");
  const countLine = (): string => (s.count === undefined ? "" : s.count === null ? "Not sure yet" : `About ${s.count}`);
  const answer = (id: StepId): string => {
    switch (id) {
      case "when": return whenLine();
      case "where": return s.place ?? "";
      case "count": return countLine();
      case "with": return s.who === "all" ? "With ALL's Team" : s.who === "own" ? "On Your Own" : "";
      case "mind": return s.mind === undefined ? "" : s.mind || "ALL's team finds them";
      case "send": return s.step === "sent" ? "Sent" : "";
    }
  };

  /** Move to a step. A person's own move takes focus to the new question. */
  const go = (step: State["step"]): void => {
    s.step = step;
    paint();
    stage.querySelector<HTMLElement>("[data-focus]")?.focus({ preventScroll: true });
  };

  function paintRail(): void {
    rail.innerHTML = "";
    const shown = s.who === "own" ? ORDER.slice(0, 4) : ORDER;
    shown.forEach((id, i) => {
      const li = document.createElement("li");
      const said = answer(id);
      const on = s.step === id || (s.step === "sent" && id === "send") || (s.step === "own" && id === "with");
      li.className = `rq__rail-i${said ? " is-done" : ""}${on ? " is-on" : ""}`;
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<span class="rq__dot" aria-hidden="true">${said ? CHECK : i + 1}</span><span class="rq__rail-w"><b>${RAIL[id]}</b><small></small></span>`;
      // A typed sponsor name lands here: text, never markup.
      b.querySelector("small")!.textContent = said;
      if (on) b.setAttribute("aria-current", "step");
      b.addEventListener("click", () => go(id));
      li.appendChild(b);
      rail.appendChild(li);
    });
  }

  const chips = (name: string, options: string[], on: string | null): string =>
    `<div class="rq__chips" role="group" aria-label="${name}">${options
      .map((o) => `<button type="button" class="rq__chip" data-${name.toLowerCase()}="${o}" aria-pressed="${o === on}">${o}</button>`)
      .join("")}</div>`;
  const next = (words: string, ready = true): string => `<button type="button" class="rq__go" data-next${ready ? "" : " disabled"}>${words}</button>`;
  const onNext = (fn: () => void): void => stage.querySelector("[data-next]")?.addEventListener("click", fn);
  const title = (text: string): string => `<h3 class="rq__q" tabindex="-1" data-focus>${escapeHtml(text)}</h3>`;
  const bullets = (list: string[]): string => `<ul>${list.map((b) => `<li>${b}</li>`).join("")}</ul>`;

  const PAINT: Record<State["step"], () => void> = {
    when() {
      stage.innerHTML = `${title(QUESTION.when)}
        <p class="rq__sub">A month is enough. The organizer meeting sets the real dates.</p>
        <span class="rq__lab">Kickoff</span>${chips("Month", kind.months, s.month)}
        <span class="rq__lab">Runs for</span>${chips("Length", kind.lengths, s.length)}
        <div class="rq__acts">${next("Continue", Boolean(s.month))}</div>`;
      const press = (attr: "month" | "length"): void =>
        stage.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`).forEach((b) =>
          b.addEventListener("click", () => {
            s[attr] = b.dataset[attr]!;
            stage.querySelectorAll(`[data-${attr}]`).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
            stage.querySelector<HTMLButtonElement>("[data-next]")!.disabled = !s.month;
            paintRail();
          }),
        );
      press("month");
      press("length");
      onNext(() => go("where"));
    },
    where() {
      stage.innerHTML = `${title(QUESTION.where)}
        <p class="rq__sub">The room can come later.</p>
        ${chips("Place", PLACES, s.place)}`;
      stage.querySelectorAll<HTMLButtonElement>("[data-place]").forEach((b) =>
        b.addEventListener("click", () => {
          s.place = b.dataset.place!;
          go("count");
        }),
      );
    },
    count() {
      stage.innerHTML = `${title(QUESTION.count)}
        <p class="rq__sub">A guess is fine.</p>
        <div class="rq__count">
          <button type="button" data-by="-10" aria-label="10 fewer">&minus;</button>
          <output aria-live="polite"><b>${draftCount}</b> students</output>
          <button type="button" data-by="10" aria-label="10 more">+</button>
        </div>
        <div class="rq__acts">${next("Continue")}<button type="button" class="rq__ghost" data-unsure>Not Sure Yet</button></div>`;
      stage.querySelectorAll<HTMLButtonElement>("[data-by]").forEach((b) =>
        b.addEventListener("click", () => {
          draftCount = Math.min(500, Math.max(10, draftCount + Number(b.dataset.by)));
          stage.querySelector("output b")!.textContent = String(draftCount);
        }),
      );
      onNext(() => {
        s.count = draftCount;
        go("with");
      });
      stage.querySelector("[data-unsure]")!.addEventListener("click", () => {
        s.count = null;
        go("with");
      });
    },
    with() {
      stage.innerHTML = `${title(QUESTION.with)}
        <div class="rq__pick">
          <button type="button" class="rq__card rq__card--all" data-who="all" aria-pressed="${s.who === "all"}">
            <span class="rq__card-top"><i>${PEOPLE}</i><em>Recommended</em></span>
            <b>With ALL's Team</b>${bullets(kind.allBullets)}
          </button>
          <button type="button" class="rq__card" data-who="own" aria-pressed="${s.who === "own"}">
            <span class="rq__card-top"><i>${PERSON}</i></span>
            <b>On Your Own</b>${bullets(kind.ownBullets)}
          </button>
        </div>`;
      stage.querySelectorAll<HTMLButtonElement>("[data-who]").forEach((b) =>
        b.addEventListener("click", () => {
          s.who = b.dataset.who as "all" | "own";
          go(s.who === "all" ? "mind" : "own");
        }),
      );
    },
    mind() {
      stage.innerHTML = `${title(QUESTION.mind)}
        <p class="rq__sub">A company, a lab, an alum's employer. ALL's team reaches out to them first. Leave it empty and ALL's team finds them.</p>
        <input class="rq__in" type="text" maxlength="80" autocomplete="off" placeholder="Type a name, or several" aria-label="Sponsors in mind" />
        <div class="rq__acts">${next("Continue Without Names")}</div>`;
      const input = stage.querySelector<HTMLInputElement>(".rq__in")!;
      const btn = stage.querySelector<HTMLButtonElement>("[data-next]")!;
      const name = (): void => { btn.textContent = input.value.trim() ? "Continue" : "Continue Without Names"; };
      input.value = s.mind ?? "";
      name();
      const save = (): void => {
        s.mind = input.value.trim();
        go("send");
      };
      input.addEventListener("input", name);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } });
      onNext(save);
    },
    send() {
      const rows: Array<[string, string, StepId]> = [
        ["When", whenLine(), "when"],
        ["Where", s.place ?? "", "where"],
        ["Students", countLine(), "count"],
        ["In Mind", answer("mind"), "mind"],
      ];
      stage.innerHTML = `
        <div class="rq__ticket">
          <div class="rq__ticket-h"><i>${PEOPLE}</i><h3 tabindex="-1" data-focus>${kind.cardTitle}</h3></div>
          <dl>${rows.map(([k]) => `<div><dt>${k}</dt><dd></dd><button type="button" class="rq__change" aria-label="Change ${k.toLowerCase()}">Change</button></div>`).join("")}</dl>
          <div class="rq__tear" aria-hidden="true"></div>
          <button type="button" class="rq__go rq__go--send" data-next>${SEND}Send to ALL's Team</button>
        </div>`;
      stage.querySelectorAll("dl > div").forEach((row, i) => {
        row.querySelector("dd")!.textContent = rows[i][1] || "Not set yet";
        row.querySelector("button")!.addEventListener("click", () => go(rows[i][2]));
      });
      onNext(() => {
        s.who = "all";
        go("sent");
      });
    },
    sent() {
      stage.innerHTML = `
        <div class="rq__done">
          <span class="rq__done-i" aria-hidden="true">${CHECK}</span>
          <h3 class="rq__q" tabindex="-1" data-focus>That's the Whole Request</h3>
          <p>In the dashboard, Send opens your event page: a draft that your chapter and ALL's team both edit. Next is one organizer meeting.</p>
          <div class="rq__acts"><button type="button" class="rq__ghost" data-again>${PLAY_AGAIN}Try It Again</button></div>
        </div>`;
      stage.querySelector("[data-again]")!.addEventListener("click", again);
    },
    own() {
      stage.innerHTML = `
        <div class="rq__done rq__done--own">
          <span class="rq__done-i" aria-hidden="true">${PERSON}</span>
          <h3 class="rq__q" tabindex="-1" data-focus>You're Running This One</h3>
          <p>You get the same event page and tools, free, and no request goes out. Change your mind any time: the event's Sponsors section has Organize This With ALL's Team.</p>
          <div class="rq__acts"><a class="rq__go" href="${kind.ownHref}">${kind.ownLink}</a><button type="button" class="rq__ghost" data-switch>Pick ALL's Team Instead</button></div>
        </div>`;
      stage.querySelector("[data-switch]")!.addEventListener("click", () => {
        s.who = "all";
        go("mind");
      });
    },
  };

  function again(): void {
    s = fresh();
    draftCount = kind.headcount;
    picked = null;
    go("when");
  }

  /* What follows: the event page's stages, each a tap from its one line. */
  let picked: string | null = null;
  function paintTrack(): void {
    const own = s.who === "own";
    q(".rq__after-t").innerHTML = own ? "Then <b>your event page</b>, one checklist to the final" : "Then <b>one shared page</b>, ticked off by you and ALL's team";
    const track = q(".rq__track");
    track.innerHTML = "";
    const groups = STAGES.map((g) => ({ ...g, stages: g.stages.filter((x) => !own || !x.withAll) }));
    const all = groups.flatMap((g) => g.stages);
    const now = all.find((x) => x.short === picked) ?? all.find((x) => x.short === (s.step === "sent" || own ? "Meeting" : "Request"))!;
    let i = 0;
    groups.forEach((g) => {
      const col = document.createElement("div");
      col.className = "rq__grp";
      col.style.setProperty("--n", String(g.stages.length));
      col.innerHTML = `<span class="rq__grp-t">${g.group}</span><ol class="pbf-rq"></ol>`;
      g.stages.forEach((x) => {
        const done = x.short === "Request" && s.step === "sent";
        const li = document.createElement("li");
        li.style.setProperty("--i", String(i++));
        const b = document.createElement("button");
        b.type = "button";
        b.className = `rq__stop${done ? " is-done" : ""}`;
        b.setAttribute("aria-pressed", String(x === now));
        b.innerHTML = `<span aria-hidden="true">${done ? CHECK : ""}</span>${x.short}`;
        b.addEventListener("click", () => {
          picked = x.short;
          paintTrack();
          track.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
        });
        li.appendChild(b);
        col.querySelector("ol")!.appendChild(li);
      });
      track.appendChild(col);
    });
    q(".rq__hint").innerHTML = `<b>${now.label}.</b> ${(own && now.ownHint) || now.hint}`;
  }

  function paint(): void {
    paintRail();
    PAINT[s.step]();
    paintTrack();
  }
  paint();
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
  steps?.replaceWith(buildRequest(kind));
  drawMoney(root);
  moveStories(root, kind.storiesTitle);
  for (const [id, line] of Object.entries(kind.folds)) {
    const h3 = root.querySelector<HTMLElement>(`h3[id="${id}"]`);
    if (h3) tabBriefs(foldSection(h3, line).querySelector<HTMLElement>(".rqf__body")!);
  }
  // Delegated: the request's own link to a fold is painted later.
  document.addEventListener("click", (e) => {
    const href = (e.target as Element | null)?.closest?.("a[href^='#']")?.getAttribute("href");
    const target = href && href.length > 1 ? document.getElementById(decodeURIComponent(href.slice(1))) : null;
    if (target) openFoldFor(target);
  });
}
