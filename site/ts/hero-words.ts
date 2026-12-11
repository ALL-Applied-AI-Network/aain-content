/**
 * hero-words.ts: the home hero's typed title and the four video doors under it.
 *
 * "Real AI work ___" types for students. / at schools. / with companies. / on every campus. in turn,
 * on its own line under "Real AI work". Each phrase lights its own door (the clip plays, the colour bar
 * runs the width); "on every campus." is what support pays for, so it lights the Supporters door.
 * Pointing at or focusing a door types that door's phrase instead, and the cycle picks up again a moment
 * after the pointer leaves. The cycle and the clips stop while the hero is off screen or the tab is hidden.
 *
 * The title's size is checked against the longest phrase, so no phrase ever wraps to a third line and the
 * layout never moves as the phrases change length. Reduced motion: no typing, no clips; the title rests on
 * "on every campus." with the Supporters door lit.
 */
type Key = "student" | "school" | "company" | "support";
const CYCLE: { word: string; key: Key }[] = [
  { word: "for students.", key: "student" },
  { word: "at schools.", key: "school" },
  { word: "with companies.", key: "company" },
  { word: "on every campus.", key: "support" },
];
const REST = CYCLE[CYCLE.length - 1];
const TYPE = 62, DELETE = 30, HOLD = 2300, GAP = 240, RESUME = 1400;

/** Shrinks the title (never grows it past its CSS size) until the longest phrase fits on one line. */
function fitTitle(title: HTMLElement, text: HTMLElement): void {
  title.style.removeProperty("font-size");
  const keep = text.textContent;
  let widest = 0;
  for (const c of CYCLE) {
    text.textContent = c.word;
    widest = Math.max(widest, text.getBoundingClientRect().width);
  }
  text.textContent = keep;
  const cursor = (text.nextElementSibling as HTMLElement | null)?.getBoundingClientRect().width ?? 0;
  const room = title.clientWidth;
  const need = widest + cursor + 6;
  if (room > 0 && need > room) {
    const size = parseFloat(getComputedStyle(title).fontSize);
    title.style.fontSize = `${Math.floor(size * (room / need) * 10) / 10}px`;
  }
}

export function mountHeroWords(): void {
  const text = document.getElementById("hero-word");
  const wrap = text?.closest<HTMLElement>(".hero__rotating-word");
  const title = text?.closest<HTMLElement>(".hero__title");
  const hero = text?.closest<HTMLElement>(".hero");
  const doors = Array.from(document.querySelectorAll<HTMLAnchorElement>(".hero [data-door]"));
  const allDoors = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-door]"));
  if (!text || !wrap || !title || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // keep the longest phrase on one line at every width, once the display face has loaded
  let fitRaf = 0;
  const fit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => fitTitle(title, text)); };
  fit();
  void document.fonts?.ready.then(fit);
  window.addEventListener("resize", fit, { passive: true });

  let running = false;
  const light = (key: Key) => {
    wrap.dataset.key = key;
    doors.forEach((d) => {
      const on = d.dataset.door === key;
      d.classList.toggle("is-live", on);
      const v = d.querySelector("video");
      if (!v || reduce) return;
      if (on && running) void v.play().catch(() => {});
      else v.pause();
    });
  };

  if (reduce) { text.textContent = REST.word; light(REST.key); return; }

  let idx = 1, timer = 0, held: Key | null = null, shown = text.textContent || "";
  const clear = () => { window.clearTimeout(timer); timer = 0; };
  /** Delete what's there, then type `word`, then call `done` after the hold. */
  const swap = (word: string, key: Key, done: () => void) => {
    clear();
    let i = 0;
    const type = () => {
      i++; shown = word.slice(0, i); text.textContent = shown;
      if (i < word.length) timer = window.setTimeout(type, TYPE);
      else timer = window.setTimeout(done, HOLD);
    };
    // the same phrase, stopped partway (typing it or deleting it): carry on typing from where it is
    if (shown && word.startsWith(shown) && wrap.dataset.key === key) {
      light(key); i = shown.length; timer = window.setTimeout(type, TYPE); return;
    }
    const del = () => {
      if (shown.length) { shown = shown.slice(0, -1); text.textContent = shown; timer = window.setTimeout(del, DELETE); return; }
      light(key);
      timer = window.setTimeout(type, GAP);
    };
    del();
  };
  const next = () => {
    if (!running || held) return;
    const w = CYCLE[idx % CYCLE.length]; idx++;
    swap(w.word, w.key, next);
  };
  /** The phrase that should be on screen now: the door being pointed at, else the one the cycle is on. */
  const due = () => (held ? CYCLE.find((c) => c.key === held) : undefined) ?? CYCLE[(idx - 1 + CYCLE.length) % CYCLE.length];
  /** Pick the cycle back up. A swap cut off halfway (the hero scrolled away mid-word, or the pointer left
   *  mid-word) is finished first, so the words on screen and the lit door always agree and no phrase is skipped. */
  const resume = (wait: number) => {
    clear();
    const w = due();
    if (shown === w.word) { light(w.key); if (!held) timer = window.setTimeout(next, wait); }
    else swap(w.word, w.key, held ? () => {} : next);
  };
  const start = () => {
    if (running) return;
    running = true;
    resume(HOLD);
  };
  const stop = () => { running = false; clear(); doors.forEach((d) => d.querySelector("video")?.pause()); };

  // a door the reader points at types its own phrase and holds it
  allDoors.forEach((d) => {
    const v = d.querySelector("video");
    const inHero = !!d.closest(".hero");
    const enter = () => {
      if (!inHero) { if (v) void v.play().catch(() => {}); return; }
      const key = d.dataset.door as Key;
      const w = CYCLE.find((c) => c.key === key);
      if (!w) return;
      held = key;
      idx = CYCLE.indexOf(w) + 1;
      if (shown !== w.word) swap(w.word, key, () => {}); else light(key);
    };
    const leave = () => {
      if (!inHero) { v?.pause(); return; }
      held = null;
      if (running) resume(RESUME); else clear();
    };
    d.addEventListener("mouseenter", enter); d.addEventListener("focus", enter);
    d.addEventListener("mouseleave", leave); d.addEventListener("blur", leave);
  });

  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.15 });
  io.observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : (hero.getBoundingClientRect().bottom > 0 ? start() : null)));
}
