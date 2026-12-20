/**
 * playbook-ask.ts — "Chapters Always Ask", on the Innovation Labs and Hackathons playbooks.
 *
 * The questions chapters bring to calls with ALL's team, each answered with a drawing instead of a
 * paragraph: tap one and it opens, a few of them with a slider. Beside the list on a wide screen,
 * under its own question on a phone.
 *
 * The facts are the playbooks' own (playbooks/innovation-labs, playbooks/hackathons): when one changes
 * there, change it here. The page keeps the full text under the board, in "All of It, in Writing".
 */

interface Ask {
  id: string;
  q: string;
  /** The answer, in one line. */
  a: string;
  draw: string;
  /** For a drawing that moves. */
  wire?: (el: HTMLElement) => void;
}

const ico = (d: string): string =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const I = {
  flask: ico(`<path d="M19 6h10M21 6v13L10 38a3 3 0 0 0 3 4h22a3 3 0 0 0 3-4L27 19V6"/><path d="M15 30h18" stroke-dasharray="3 4"/>`),
  gauge: ico(`<rect x="14" y="5" width="20" height="38" rx="4"/><path d="M14 14h7M14 22h10M14 30h7M14 37h10"/>`),
  stage: ico(`<rect x="6" y="7" width="36" height="23" rx="3"/><path d="M24 30v6M15 42l9-6 9 6M15 22l6-6 5 5 7-8"/>`),
  arm: ico(`<path d="M10 42h16M18 42V29l-7-11L25 9l11 8"/><circle cx="18" cy="29" r="3"/><circle cx="11" cy="18" r="3"/><circle cx="25" cy="9" r="3"/><path d="M36 17v6M31 27l5-4 5 4"/>`),
  eye: ico(`<path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24Z"/><circle cx="24" cy="24" r="5.5"/>`),
  film: ico(`<rect x="5" y="10" width="38" height="28" rx="4"/><path d="m20 18 10 6-10 6Z"/>`),
  bits: ico(`<circle cx="10" cy="12" r="4"/><circle cx="37" cy="9" r="4"/><circle cx="24" cy="25" r="4"/><circle cx="9" cy="37" r="4"/><circle cx="38" cy="37" r="4"/>`),
  net: ico(`<circle cx="10" cy="12" r="4"/><circle cx="37" cy="9" r="4"/><circle cx="24" cy="25" r="4"/><circle cx="9" cy="37" r="4"/><circle cx="38" cy="37" r="4"/><path d="m13 15 8 7M34 12l-7 10M12 34l9-6M35 34l-8-6"/>`),
  crowd: ico(`<circle cx="24" cy="16" r="6"/><path d="M13 39c0-8 4-13 11-13s11 5 11 13"/><circle cx="9" cy="21" r="4"/><circle cx="39" cy="21" r="4"/><path d="M3 37c0-5 2-8 6-8M45 37c0-5-2-8-6-8"/>`),
  talk: ico(`<path d="M6 9h36v24H24l-9 8v-8H6Z"/><path d="M14 18h20M14 25h12"/>`),
  heart: ico(`<path d="M24 41S6 30 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 23-18 23Z"/><path d="M14 24h6l3-6 4 11 3-5h5"/>`),
  food: ico(`<path d="M6 13c10-7 26-7 36 0L24 43Z"/><circle cx="19" cy="18" r="2"/><circle cx="28" cy="20" r="2"/><circle cx="23" cy="28" r="2"/>`),
  clock: ico(`<circle cx="24" cy="24" r="18"/><path d="M24 13v11l7 5"/>`),
  data: ico(`<ellipse cx="24" cy="11" rx="15" ry="5"/><path d="M9 11v26c0 3 7 5 15 5s15-2 15-5V11M9 24c0 3 7 5 15 5s15-2 15-5"/>`),
  firm: ico(`<path d="M8 42V8h20v34M28 20h12v22M4 42h40M14 16h2M20 16h2M14 24h2M20 24h2M14 32h2M20 32h2M34 28h1M34 35h1"/>`),
  bank: ico(`<path d="M5 18 24 6l19 12ZM10 18v17M19 18v17M29 18v17M38 18v17M5 41h38"/>`),
  cup: ico(`<path d="M14 6h20v12a10 10 0 0 1-20 0ZM14 10H6c0 8 3 11 8 11M34 10h8c0 8-3 11-8 11M24 28v8M15 42h18M18 42c0-4 2-6 6-6s6 2 6 6"/>`),
  wallet: ico(`<rect x="5" y="12" width="38" height="28" rx="5"/><path d="M43 21H32a5 5 0 0 0 0 10h11M9 12l22-7 3 7"/>`),
  send: ico(`<path d="M43 5 5 21l14 6 6 14Z"/><path d="m19 27 11-10"/>`),
  flag: ico(`<path d="M12 43V6M12 8h25l-6 8 6 8H12"/>`),
};

const pic = (icon: string, words: string, cls = ""): string => `<li${cls ? ` class="${cls}"` : ""}><i>${icon}</i><b>${words}</b></li>`;
/** Pictures in a row, an arrow between them. */
const flow = (items: string[]): string => `<ul class="ask-flow">${items.join("")}</ul>`;
const slider = (label: string, min: number, max: number, step: number, at: number): string =>
  `<label class="ask-slide"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${at}"></label>`;

/** Run a slider's drawing now and on every move. */
const onSlide = (el: HTMLElement, show: (n: number) => void): void => {
  const range = el.querySelector<HTMLInputElement>("input[type=range]")!;
  const run = (): void => {
    range.style.setProperty("--at", `${((+range.value - +range.min) / (+range.max - +range.min)) * 100}%`);
    show(+range.value);
  };
  range.addEventListener("input", run);
  run();
};

/* ── Both playbooks ────────────────────────────────────────────────────── */

/** Eight weeks of days, with the ones it fills lit. */
const weeks = (lit: (day: number) => boolean): string =>
  `<span class="ask-cal" aria-hidden="true">${Array.from({ length: 56 }, (_, i) => `<i${lit(i) ? ` class="on" style="--i:${i}"` : ""}></i>`).join("")}</span>`;

const WHICH: Ask = {
  id: "which",
  q: "Hackathon or Lab?",
  a: "New chapter? Pick one, not both.",
  draw: `<div class="ask-two">
    <figure>${weeks((i) => i >= 25 && i <= 27)}<figcaption><b>Hackathon</b>One weekend<br>A nonprofit's problem</figcaption></figure>
    <figure>${weeks(() => true)}<figcaption><b>Innovation Lab</b>4 to 8 weeks<br>A company's problem</figcaption></figure>
  </div>`,
};

const MONEY: Ask = {
  id: "money",
  q: "Who pays the winners?",
  a: "Never a chapter account.",
  draw: `${flow([pic(I.firm, "Sponsor"), pic(I.bank, "ALL or your school", "is-lit"), pic(I.cup, "Winners<br>W-9 first")])}
    <ul class="ask-no">${pic(I.wallet, "Chapter account")}${pic(I.send, "An officer's Venmo")}</ul>`,
};

/** Sign-ups in, teams out. One person in each is the guide. */
const teams = (a: string, guide: string, size: string, max: number, per: number): Ask => ({
  id: "teams",
  q: "How do we make teams?",
  a,
  draw: `${slider("Students", 12, 120, 1, 40)}
    <p class="ask-big" aria-live="polite"><b data-s></b> students, <b data-t></b> teams</p>
    <div class="ask-teams" aria-hidden="true"></div>
    <p class="ask-key"><i class="is-guide"></i>${guide}<i></i>Learning<span>${size}</span></p>`,
  wire: (el) =>
    onSlide(el, (n) => {
      const count = Math.max(Math.ceil(n / max), Math.round(n / per));
      el.querySelector("[data-s]")!.textContent = String(n);
      el.querySelector("[data-t]")!.textContent = String(count);
      el.querySelector(".ask-teams")!.innerHTML = Array.from({ length: count }, (_, t) => {
        const people = Math.floor(n / count) + (t < n % count ? 1 : 0);
        return `<span>${`<i class="is-guide"></i>${"<i></i>".repeat(people - 1)}`}</span>`;
      }).join("");
    }),
});

interface Brief { name: string; logo?: string; mono?: boolean; pics: [string, string][] }

/** Real problems, each as three pictures: what came in, what teams built, what they handed in. */
const problem = (a: string, briefs: Brief[], checks: string[]): Ask => ({
  id: "problem",
  q: "What's a good problem?",
  a,
  draw: `<div class="ask-tabs" role="group" aria-label="Real problems">${briefs
    .map((b, i) => `<button type="button" aria-pressed="${i === 0}"${b.logo ? ` aria-label="${b.name}"` : ""}>${b.logo ? `<img src="${b.logo}" alt=""${b.mono ? ` class="is-mono"` : ""}>` : b.name}</button>`)
    .join("")}</div>
    ${briefs.map((b, i) => `<div class="ask-brief"${i ? " hidden" : ""}>${flow(b.pics.map(([icon, words], k) => pic(icon, words, k === 1 ? "is-lit" : "")))}</div>`).join("")}
    <ul class="ask-checks">${checks.map((c) => `<li>${c}</li>`).join("")}</ul>`,
  wire: (el) => {
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>(".ask-tabs button"));
    const shown = Array.from(el.querySelectorAll<HTMLElement>(".ask-brief"));
    tabs.forEach((t, i) =>
      t.addEventListener("click", () =>
        tabs.forEach((o, k) => {
          o.setAttribute("aria-pressed", String(k === i));
          shown[k].hidden = k !== i;
        }),
      ),
    );
  },
});

const PARTNERS = "./public/logos/partners/";
const LAB_FILES = "./public/playbooks/innovation-labs/";
const COMFORCE: Brief = {
  name: "ComForce MKE",
  logo: `${PARTNERS}comforce-mke.png`,
  mono: true,
  pics: [[I.bits, "Scattered information"], [I.net, "Coordinated action"], [I.stage, "4-minute demo"]],
};

/* ── Innovation Labs ───────────────────────────────────────────────────── */

const SEMESTER = 15;
const KICKOFF = 5;

const LABS: Ask[] = [
  WHICH,
  problem(
    "A real one, with data on day one.",
    [
      { name: "Brady", logo: `${LAB_FILES}logo-brady.png`, pics: [[I.flask, "One photo"], [I.gauge, "How much liquid?"], [I.stage, "7-minute demo"]] },
      { name: "Rockwell Automation", logo: `${LAB_FILES}logo-rockwell.svg`, pics: [[I.arm, "A real factory line"], [I.eye, "Spot the bad vial"], [I.film, "5-minute video"]] },
      COMFORCE,
    ],
    ["Plain English", "Clear deliverable", "Data or a baseline", "Rubric at kick-off", "Room to surprise", "No one identifiable"],
  ),
  {
    id: "sponsor",
    q: "What do we ask a sponsor for?",
    a: "Four things.",
    draw: `<ul class="ask-four">
      <li><span class="ask-podium" aria-hidden="true"><i>2nd</i><i>1st</i><i>3rd</i></span><b>$5K in prizes</b>Split 50, 30, 20</li>
      <li><i>${I.food}</i><b>Food</b>Kick-off and finals</li>
      <li><i>${I.clock}</i><b>An engineer</b>1 to 2 hours a week</li>
      <li><i>${I.data}</i><b>A problem</b>With data they can share</li>
    </ul>`,
  },
  {
    id: "own",
    q: "Who finds the sponsor?",
    a: "ALL's team does, for free. Or you do.",
    draw: `<div class="ask-lane is-all"><h4>With ALL's Team</h4>${flow([pic(I.send, "One request"), pic(I.crowd, "One meeting"), pic(I.flag, "Kick-off")])}</div>
      <div class="ask-lane"><h4>On Your Own</h4>${flow([pic(I.talk, "Meet<br>30–45 min"), pic(I.wallet, "Agree<br>30 min"), pic(I.gauge, "Write the brief<br>45 min"), pic(I.flag, "Kick-off")])}</div>`,
  },
  {
    id: "when",
    q: "When do we run it?",
    a: "Kick off in week 5. Steer around exams.",
    draw: `${slider("How long", 4, 8, 1, 8)}
      <p class="ask-big" aria-live="polite"><b data-n></b> weeks</p>
      <ul class="ask-term" aria-hidden="true">${Array.from({ length: SEMESTER }, (_, i) => `<li>${i + 1}</li>`).join("")}</ul>
      <ul class="ask-dates"><li><i class="is-a"></i><b>Kick-off</b>Week ${KICKOFF}</li><li><i class="is-b"></i><b>Check-in</b><span data-mid></span></li><li><i class="is-c"></i><b>Showcase</b><span data-end></span></li></ul>`,
    wire: (el) =>
      onSlide(el, (n) => {
        const mid = KICKOFF + Math.round(n / 2);
        const end = KICKOFF + n;
        el.querySelector("[data-n]")!.textContent = String(n);
        el.querySelector("[data-mid]")!.textContent = `Week ${mid}`;
        el.querySelector("[data-end]")!.textContent = `Week ${end}`;
        el.querySelectorAll(".ask-term li").forEach((li, i) => {
          const w = i + 1;
          li.className = w === KICKOFF ? "is-a" : w === mid ? "is-b" : w === end ? "is-c" : w > KICKOFF && w < end ? "is-on" : "";
        });
      }),
  },
  teams("Ask skill at sign-up. Put a guide on every team.", "Experienced", "6 to 9 a team", 9, 7.5),
  {
    id: "code",
    q: "Who owns the code?",
    a: "Settle it before students see the brief.",
    draw: `<div class="ask-deal">
      <div class="ask-paper"><h4>Agree with the sponsor</h4><ul><li>What data they share</li><li>Who owns what</li><li>If code can go public</li></ul></div>
      <div class="ask-paper is-void"><h4>Student NDA</h4><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span><b>Skip it</b></div>
    </div>
    <p class="ask-real"><img src="${LAB_FILES}logo-brady.png" alt="Brady">Students could co-own their code.</p>`,
  },
  MONEY,
];

/* ── Hackathons ────────────────────────────────────────────────────────── */

const FOOD_A_DAY = 15;
const dollars = (n: number): string => `$${n.toLocaleString("en-US")}`;

const HACKATHONS: Ask[] = [
  WHICH,
  problem(
    "Small enough for 48 hours.",
    [
      { name: "Discovery World", logo: `${PARTNERS}discovery-world.svg`, mono: true, pics: [[I.crowd, "Museum visitors"], [I.talk, "A talking guide"], [I.stage, "3-minute demo"]] },
      { name: "Next Step Clinic", logo: `${PARTNERS}next-step-clinic.png`, pics: [[I.heart, "A clinic's patients"], [I.eye, "A screening tool"], [I.stage, "A live demo"]] },
      COMFORCE,
    ],
    ["Fits in 48 hours", "Many ways to win", "Someone to explain it"],
  ),
  {
    id: "cost",
    q: "What does it cost?",
    a: "Food, then whatever prizes you can raise.",
    draw: `${slider("Students", 10, 120, 5, 50)}
      <div class="ask-cost"><p><i>${I.food}</i><b data-f aria-live="polite"></b><span data-how></span></p><p><span class="ask-podium" aria-hidden="true"><i>$2K</i><i>$3K</i><i>$1K</i></span><b>$6,000</b><span>The founding chapter's pool. Yours can be smaller.</span></p></div>`,
    wire: (el) =>
      onSlide(el, (n) => {
        el.querySelector("[data-f]")!.textContent = `${dollars(n * FOOD_A_DAY)} a day`;
        el.querySelector("[data-how]")!.textContent = `${n} students, $${FOOD_A_DAY} each`;
      }),
  },
  teams("Match solo sign-ups at kickoff.", "Upperclassman", "2 to 7 a team", 7, 5.5),
  {
    id: "signup",
    q: "What goes on the sign-up?",
    a: "Five questions, open four weeks out.",
    draw: `<div class="ask-form"><h4>No experience needed</h4><ul>
      <li>School</li><li>Year</li><li>Skill<span class="ask-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></li><li>Food needs</li><li>Got a team?<span class="ask-yn" aria-hidden="true"><i>Yes</i><i>Not yet</i></span></li></ul></div>`,
  },
  {
    id: "quiet",
    q: "What if a team goes quiet?",
    a: "Four hours without code? Go say hi.",
    draw: `<div class="ask-quiet"><ul aria-hidden="true">${[1, 1, 1, 1, 0, 0, 0, 0, 2, 1, 1, 1].map((k) => `<li class="${["is-off", "is-on", "is-hi"][k]}">${k === 2 ? I.talk : ""}</li>`).join("")}</ul>
      <p><span>Pushing code</span><span>4 hours</span><span>Check in</span></p></div>
      <ul class="ask-checks"><li>Unblock their thinking</li><li class="is-no">Never write their code</li></ul>`,
  },
  {
    id: "judges",
    q: "How does judging work?",
    a: "Three judges. Winners within 30 minutes.",
    draw: `${flow([pic(I.crowd, "An officer"), pic(I.heart, "The nonprofit"), pic(I.cup, "One more")]).replace("ask-flow", "ask-flow is-and")}
      <p class="ask-bar" role="img" aria-label="Each team: 3 minutes to demo, 2 minutes of questions"><span>3 min demo</span><span>2 min questions</span></p>
      <p class="ask-bar is-score" role="img" aria-label="Scores: 40% technical, 40% applicability, 20% presentation"><span>40% technical</span><span>40% useful</span><span>20% pitch</span></p>`,
  },
  MONEY,
];

const ASKS: Record<string, Ask[]> = { "innovation-labs": LABS, hackathons: HACKATHONS };

/* ── The board ─────────────────────────────────────────────────────────── */

const PLUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>`;

/** The heading and the board. Empty for a playbook without questions. */
export function buildAsks(slug: string): HTMLElement[] {
  const asks = ASKS[slug];
  if (!asks) return [];
  const h2 = document.createElement("h2");
  h2.id = "chapters-ask";
  h2.className = "ask-title";
  h2.textContent = "Chapters Always Ask";
  const board = document.createElement("div");
  board.className = "ask pbf--wide";
  board.style.setProperty("--n", String(asks.length));
  board.innerHTML = asks
    .map(
      (x) => `<button type="button" class="ask__q" id="ask-${x.id}" aria-expanded="false" aria-controls="answer-${x.id}">${x.q}${PLUS}</button>
      <section class="ask__a" id="answer-${x.id}" aria-labelledby="ask-${x.id}" hidden><h3>${x.a}</h3>${x.draw}</section>`,
    )
    .join("");
  const buttons = Array.from(board.querySelectorAll<HTMLButtonElement>(".ask__q"));
  const answers = Array.from(board.querySelectorAll<HTMLElement>(".ask__a"));
  const open = (i: number): void =>
    buttons.forEach((b, k) => {
      b.setAttribute("aria-expanded", String(k === i));
      answers[k].hidden = k !== i;
    });
  buttons.forEach((b, i) =>
    b.addEventListener("click", () => {
      const was = b.getBoundingClientRect().top;
      open(i);
      // On a phone the answer above it just closed: keep the tapped question where the finger is.
      window.scrollBy({ top: b.getBoundingClientRect().top - was, behavior: "instant" });
    }),
  );
  asks.forEach((x, i) => x.wire?.(answers[i]));
  open(0);
  return [h2, board];
}
