/**
 * playbook-story.ts — the Innovation Labs and Hackathons playbooks, told as one story.
 *
 * The founding chapter walks a new one through it, in the order it happens: what to run, the problem,
 * the money, the teams, the judges, the prizes. Each scene is a line or two and a drawing, and scrolling
 * plays it: nothing to tap. On a wide screen the drawing stays put while the words go by; on a phone,
 * or with reduced motion, each drawing sits under its words. The film of the request and the playbook's
 * own timelines (playbook-request.ts) are part of the same story, so scenes are placed around them.
 *
 * The facts are the playbooks' own (playbooks/innovation-labs, playbooks/hackathons): when one changes
 * there, change it here. Both are public: say what a chapter gets and does, never how ALL's team lands,
 * prices or scopes a sponsor. The page keeps the full text in "All of It, in Writing".
 */

interface Scene {
  id: string;
  /** What happens next, as the story says it. */
  title: string;
  line: string;
  draw: string;
  /** For a drawing that scrolling moves: 0 as the scene comes in, 1 once it's well in view. */
  drive?: (el: HTMLElement, p: number, say: HTMLElement) => void;
  /** Where a driven drawing rests for reduced motion. 1 unless the start says more. */
  still?: number;
}

interface Part {
  /** The element on the page this part of the story goes next to. */
  by: string;
  side: "before" | "after";
  scenes: Scene[];
  /** The line that hands over to what follows on the page. */
  then?: string;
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
const flow = (items: string[]): string => `<ul class="tale-flow">${items.join("")}</ul>`;
const clamp = (n: number): number => Math.min(1, Math.max(0, n));

/** The story follows one chapter, so the same number of students turns up in every scene. */
const STUDENTS = 40;

/* ── Both playbooks ────────────────────────────────────────────────────── */

/** Eight weeks of days, with the ones it fills lit. */
const weeks = (lit: (day: number) => boolean): string =>
  `<span class="tale-cal" aria-hidden="true">${Array.from({ length: 56 }, (_, i) => `<i${lit(i) ? ` class="on" style="--i:${i}"` : ""}></i>`).join("")}</span>`;

const which = (title: string): Scene => ({
  id: "which",
  title,
  line: "So pick one. Your first time, run a hackathon or a Lab, not both.",
  draw: `<div class="tale-two">
    <figure>${weeks((i) => i >= 25 && i <= 27)}<figcaption><b>Hackathon</b>One weekend<br>A nonprofit's problem</figcaption></figure>
    <figure>${weeks(() => true)}<figcaption><b>Innovation Lab</b>4 to 8 weeks<br>A company's problem</figcaption></figure>
  </div>`,
});

const MONEY: Scene = {
  id: "money",
  title: "Somebody wins. Pay them the right way.",
  line: "Prize money never touches a chapter account, or an officer's Venmo.",
  draw: `${flow([pic(I.firm, "Sponsor"), pic(I.bank, "ALL or your school", "is-lit"), pic(I.cup, "Winners<br>W-9 first")])}
    <ul class="tale-no">${pic(I.wallet, "Chapter account")}${pic(I.send, "An officer's Venmo")}</ul>`,
};

/** Everyone walks in, then the crowd sorts itself into teams. One person in each is the guide. */
function teams(title: string, line: string, guide: string, count: number, cols: number): Scene {
  const rows = Math.ceil(count / cols);
  const dots: string[] = [];
  const homes: string[] = [];
  let n = 0;
  for (let t = 0; t < count; t++) {
    const left = ((t % cols) / cols) * 100;
    const top = (Math.floor(t / cols) / rows) * 100;
    const people = Math.floor(STUDENTS / count) + (t < STUDENTS % count ? 1 : 0);
    homes.push(`<span style="left:${left}%;top:${top}%;width:${100 / cols}%;height:${100 / rows}%"></span>`);
    for (let k = 0; k < people; k++, n++) {
      const x = left + (100 / cols) * (0.26 + (k % 3) * 0.24);
      const y = top + (100 / rows) * (0.5 + (Math.floor(k / 3) - (Math.ceil(STUDENTS / count / 3) - 1) / 2) * 0.25);
      // Where they stand before the teams are called: spread out, never quite in a grid.
      const ax = 4 + ((n * 61.8) % 92);
      const ay = 6 + ((n * 37.7) % 88);
      dots.push(`<i${k ? "" : ` class="is-guide"`} style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--ax:${ax.toFixed(1)}%;--ay:${ay.toFixed(1)}%;--i:${n}"></i>`);
    }
  }
  return {
    id: "teams",
    title,
    line,
    draw: `<p class="tale-big"><b data-n>${STUDENTS}</b> students<span>, <b>${count}</b> teams</span></p>
      <div class="tale-room" aria-hidden="true">${homes.join("")}${dots.join("")}</div>
      <p class="tale-key"><i class="is-guide"></i>${guide}<i></i>Learning</p>`,
    drive: (el, p) => {
      const here = Math.round(clamp(p / 0.45) * STUDENTS);
      el.querySelector("[data-n]")!.textContent = String(here);
      el.querySelectorAll(".tale-room i").forEach((d, i) => d.classList.toggle("is-in", i < here));
      el.classList.toggle("is-sorted", p > 0.6);
    },
  };
}

interface Brief { line: string; name: string; logo: string; mono?: boolean; pics: [string, string][] }

/** Real problems, one after another, each as three pictures: what came in, what teams built, what they handed in. */
const problem = (title: string, briefs: Brief[], checks: string[]): Scene => ({
  id: "problem",
  title,
  line: briefs.map((b) => `<span class="tale-turn">${b.line}</span>`).join(""),
  draw: `<ul class="tale-who">${briefs.map((b) => `<li><img src="${b.logo}" alt="${b.name}"${b.mono ? ` class="is-mono"` : ""}></li>`).join("")}</ul>
    <div class="tale-briefs">${briefs.map((b) => `<div class="tale-turn">${flow(b.pics.map(([icon, words], k) => pic(icon, words, k === 1 ? "is-lit" : "")))}</div>`).join("")}</div>
    ${checks.length ? `<ul class="tale-checks">${checks.map((c) => `<li>${c}</li>`).join("")}</ul>` : ""}`,
  drive: (el, p, say) => {
    const now = Math.min(briefs.length - 1, Math.floor(p * briefs.length));
    el.querySelectorAll(".tale-who li").forEach((li, i) => li.classList.toggle("is-on", i === now));
    // They share one spot, so the page keeps its height as they change and links down the page still land.
    for (const box of [el, say]) box.querySelectorAll(".tale-turn").forEach((b, i) => b.classList.toggle("is-on", i === now));
  },
  still: 0,
});

const PARTNERS = "./public/logos/partners/";
const LAB_FILES = "./public/playbooks/innovation-labs/";
const COMFORCE: Brief = {
  line: "ComForce MKE works to prevent violence in Milwaukee. Its information was scattered everywhere.",
  name: "ComForce MKE",
  logo: `${PARTNERS}comforce-mke.png`,
  mono: true,
  pics: [[I.bits, "Scattered information"], [I.net, "Coordinated action"], [I.stage, "4-minute demo"]],
};

/* ── Innovation Labs ───────────────────────────────────────────────────── */

const SEMESTER = 15;
const KICKOFF = 5;
const MIDPOINT = 9;
const SHOWCASE = 13;

const LABS: Part[] = [
  {
    by: ".rq",
    side: "before",
    scenes: [
      which("You want something bigger than a meeting."),
      problem(
        "Start with a problem a company really has.",
        [
          { line: "At our first Lab, Brady gave us a photo of a container. How much liquid is in there?", name: "Brady", logo: `${LAB_FILES}logo-brady.png`, pics: [[I.flask, "One photo"], [I.gauge, "How much liquid?"], [I.stage, "7-minute demo"]] },
          { line: "Rockwell and NVIDIA gave us a real factory line. Which vials are bad?", name: "Rockwell Automation", logo: `${LAB_FILES}logo-rockwell.svg`, pics: [[I.arm, "A real factory line"], [I.eye, "Spot the bad vial"], [I.film, "5-minute video"]] },
          COMFORCE,
        ],
        [],
      ),
      {
        id: "sponsor",
        title: "The company brings the rest.",
        line: "We work out what with them. You get the room full.",
        draw: `<ul class="tale-four">
          <li><span class="tale-podium" aria-hidden="true"><i>2nd</i><i>1st</i><i>3rd</i></span><b>Prizes</b>For the top three</li>
          <li><i>${I.food}</i><b>Food</b>Kick-off and finals</li>
          <li><i>${I.clock}</i><b>An engineer</b>With your teams every week</li>
          <li><i>${I.data}</i><b>A problem</b>And real data</li>
        </ul>`,
      },
    ],
    then: "You don't have to find them alone. Send one request, and we look with you.",
  },
  {
    by: ".rqm",
    side: "after",
    scenes: [
      {
        id: "code",
        title: "They said yes. We sort the paperwork.",
        line: "Everything is agreed before your members see the brief, and nobody signs an NDA.",
        draw: `<div class="tale-deal">
          <div class="tale-paper"><h4>Agreed up front</h4><ul><li>What data they share</li><li>Students own the code</li><li>What can go public</li></ul></div>
          <div class="tale-paper is-void"><h4>Student NDA</h4><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span><b>Skip it</b></div>
        </div>`,
      },
      {
        id: "when",
        title: "Put it on the calendar.",
        line: "Eight weeks, from week 5. Steer around your school's exams.",
        draw: `<p class="tale-big">Week <b data-w>${SHOWCASE}</b></p>
          <ul class="tale-term" aria-hidden="true">${Array.from({ length: SEMESTER }, (_, i) => `<li>${i + 1}</li>`).join("")}</ul>
          <ul class="tale-dates"><li><i class="is-a"></i><b>Kick-off</b>Week ${KICKOFF}</li><li><i class="is-b"></i><b>Check-in</b>Week ${MIDPOINT}</li><li><i class="is-c"></i><b>Showcase</b>Week ${SHOWCASE}</li></ul>`,
        drive: (el, p) => {
          const now = Math.max(1, Math.round(clamp(p / 0.8) * SHOWCASE));
          el.querySelector("[data-w]")!.textContent = String(now);
          el.querySelectorAll(".tale-term li").forEach((li, i) => {
            const w = i + 1;
            li.className = w > now ? "" : w === KICKOFF ? "is-a" : w === MIDPOINT ? "is-b" : w === SHOWCASE ? "is-c" : w > KICKOFF ? "is-on" : "is-past";
          });
          [KICKOFF, MIDPOINT, SHOWCASE].forEach((w, i) => el.querySelectorAll(".tale-dates li")[i].classList.toggle("is-due", now >= w));
        },
      },
    ],
  },
  {
    by: `.rqx:has([id="run-the-lab"])`,
    side: "after",
    scenes: [teams("Kick-off. Say 40 students walk in.", "They told you their skill when they signed up. So every team of six to nine gets someone experienced.", "Experienced", 5, 3)],
    then: "Then the weeks go fast.",
  },
  { by: `.rqx:has([id="showcase-and-handoff"])`, side: "after", scenes: [], then: "Eight weeks of work. Eight minutes to show it." },
  { by: ":scope > .pbf--steps", side: "before", scenes: [MONEY], then: "One last thing, and it's how you get the next Lab." },
];

/* ── Hackathons ────────────────────────────────────────────────────────── */

const FOOD_A_DAY = 15;

const HACKATHONS: Part[] = [
  {
    by: ".rq",
    side: "before",
    scenes: [
      which("You want one weekend people talk about."),
      problem(
        "Find someone who needs the help.",
        [
          { line: "In 2024, Discovery World wanted a guide for its visitors. 70 students built them in a weekend.", name: "Discovery World", logo: `${PARTNERS}discovery-world.svg`, mono: true, pics: [[I.crowd, "Museum visitors"], [I.talk, "A talking guide"], [I.stage, "3-minute demo"]] },
          { line: "At the first one, a clinic needed a better way to screen its patients.", name: "Next Step Clinic", logo: `${PARTNERS}next-step-clinic.png`, pics: [[I.heart, "A clinic's patients"], [I.eye, "A screening tool"], [I.stage, "A live demo"]] },
          COMFORCE,
        ],
        ["Fits in 48 hours", "Many ways to win", "Someone to explain it"],
      ),
      {
        id: "cost",
        title: "Count the food first.",
        line: "Prizes come after, and they're whatever you can raise.",
        draw: `<div class="tale-cost"><p><i>${I.food}</i><b data-f></b><span data-how></span></p><p><span class="tale-podium" aria-hidden="true"><i>$2K</i><i>$3K</i><i>$1K</i></span><b>$6,000</b><span>Our prize pool. Yours can start smaller.</span></p></div>`,
        drive: (el, p) => {
          const n = Math.round(clamp(p / 0.8) * STUDENTS);
          el.querySelector("[data-f]")!.textContent = `$${n * FOOD_A_DAY} a day`;
          el.querySelector("[data-how]")!.textContent = `${n} students, $${FOOD_A_DAY} each`;
        },
      },
    ],
    then: "You don't have to plan it alone. Send one request, and we plan it with you.",
  },
  {
    by: `.rqx:has([id="run-it"])`,
    side: "before",
    scenes: [
      {
        id: "signup",
        title: "Four weeks out, sign-up opens.",
        line: "Five quick questions. Say it loud: no experience needed.",
        draw: `<div class="tale-form"><h4>No experience needed</h4><ul>
          <li>School</li><li>Year</li><li>Skill<span class="tale-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></li><li>Food needs</li><li>Got a team?<span class="tale-yn" aria-hidden="true"><i>Yes</i><i>Not yet</i></span></li></ul></div>`,
      },
    ],
  },
  {
    by: `.rqx:has([id="run-it"])`,
    side: "after",
    scenes: [
      teams("Friday, 7pm. Strangers become teams.", "The nonprofit explains the problem. You match everyone who came alone, with an upperclassman on every team of first-timers.", "Upperclassman", 7, 4),
      {
        id: "quiet",
        title: "Saturday. One team goes quiet.",
        line: "Four hours without code? Go say hi.",
        draw: `<div class="tale-quiet"><ul aria-hidden="true">${[1, 1, 1, 1, 0, 0, 0, 0, 2, 1, 1, 1].map((k) => `<li class="${["is-off", "is-on", "is-hi"][k]}">${k === 2 ? I.talk : ""}</li>`).join("")}</ul>
          <p><span>Pushing code</span><span>4 hours</span><span>You say hi</span></p></div>
          <ul class="tale-checks"><li>Unblock their thinking</li><li class="is-no">Never write their code</li></ul>`,
      },
      {
        id: "judges",
        title: "Sunday afternoon. Show it.",
        line: "Three judges, the same rubric everyone has seen, and winners within 30 minutes of the last demo.",
        draw: `${flow([pic(I.crowd, "An officer"), pic(I.heart, "The nonprofit"), pic(I.cup, "One more")]).replace("tale-flow", "tale-flow is-and")}
          <p class="tale-bar" role="img" aria-label="Each team: 3 minutes to demo, 2 minutes of questions"><span>3 min demo</span><span>2 min questions</span></p>
          <p class="tale-bar is-score" role="img" aria-label="Scores: 40% technical, 40% applicability, 20% presentation"><span>40% technical</span><span>40% useful</span><span>20% pitch</span></p>`,
      },
    ],
  },
  { by: ":scope > .pbf--steps", side: "before", scenes: [MONEY], then: "The weekend's over. Now keep the partner." },
];

const STORIES: Record<string, Part[]> = { "innovation-labs": LABS, hackathons: HACKATHONS };

/* ── Telling it ────────────────────────────────────────────────────────── */

function buildPart(scenes: Scene[]): HTMLElement {
  const tale = document.createElement("section");
  tale.className = "tale pbf--wide";
  tale.innerHTML = scenes
    .map(
      (x, i) => `<div class="tale__say" style="--row:${i + 1}"><h3 id="story-${x.id}">${x.title}</h3><p>${x.line}</p></div>
      <div class="tale__show" style="--row:${i + 1}">${x.draw}</div>`,
    )
    .join("");
  return tale;
}

/** Put the story on the page, around the film and the timelines. Nothing for a playbook without one. */
export function tellStory(root: HTMLElement, slug: string, still: boolean): void {
  const scenes: { say: HTMLElement; show: HTMLElement; tale: HTMLElement; scene: Scene }[] = [];
  for (const part of STORIES[slug] ?? []) {
    const by = root.querySelector(part.by);
    if (!by) continue;
    const bits: HTMLElement[] = [];
    if (part.scenes.length) {
      const tale = buildPart(part.scenes);
      const shows = tale.querySelectorAll<HTMLElement>(".tale__show");
      tale.querySelectorAll<HTMLElement>(".tale__say").forEach((say, i) => scenes.push({ say, show: shows[i], tale, scene: part.scenes[i] }));
      bits.push(tale);
    }
    if (part.then) {
      const then = document.createElement("p");
      then.className = "tale-then pbf--wide";
      then.textContent = part.then;
      bits.push(then);
    }
    by[part.side](...bits);
  }
  if (still) {
    scenes.forEach(({ say, show, scene }) => scene.drive?.(show, scene.still ?? 1, say));
    return;
  }

  scenes.forEach(({ tale, say, show, scene }) => {
    tale.classList.add("is-told");
    scene.drive?.(show, 0, say);
  });
  const wide = matchMedia("(min-width: 860px)");
  const tales = Array.from(new Set(scenes.map((s) => s.tale)));
  const play = (): void => {
    const vh = window.innerHeight;
    const middle = (el: HTMLElement): number => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    for (const tale of tales) {
      const box = tale.getBoundingClientRect();
      if (box.bottom < -vh || box.top > vh * 2) continue;
      const own = scenes.filter((s) => s.tale === tale);
      // Pinned: the scene whose words have come up past the lower third. Stacked: every one that's in view.
      const at = own.map((s) => middle(wide.matches ? s.say : s.show));
      const now = Math.max(0, at.filter((y) => y < vh * 0.72).length - 1);
      own.forEach(({ say, show, scene }, i) => {
        const live = wide.matches ? i === now && box.top < vh * 0.6 : show.classList.contains("is-live") || at[i] < vh * 0.85;
        say.classList.toggle("is-now", i === now);
        show.classList.toggle("is-now", i === now);
        show.classList.toggle("is-live", live);
        scene.drive?.(show, clamp((vh * 0.78 - at[i]) / (vh * 0.6)), say);
      });
      tale.style.setProperty("--told", String(clamp((vh * 0.6 - box.top) / box.height)));
    }
  };
  let queued = 0;
  const queue = (): void => { queued ||= requestAnimationFrame(() => { queued = 0; play(); }); };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  queue();
}
