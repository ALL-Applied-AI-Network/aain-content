/**
 * hero-words.ts: the home hero's typed title and the four video doors under it.
 *
 * "Real AI work for ___" types students. / schools. / companies. / ALL. in turn.
 * Each word lights its door (the clip plays, the colour bar runs the width); ALL.
 * lights all four. Pointing at or focusing a door types that door's word instead,
 * and the cycle picks up again a moment after the pointer leaves. The cycle and the
 * clips stop while the hero is off screen or the tab is hidden. Reduced motion: no
 * typing, no clips; the title rests on "ALL." and the doors show their posters.
 */
type Key = "student" | "school" | "company" | "support";
const CYCLE: { word: string; key: Key }[] = [
  { word: "students.", key: "student" },
  { word: "schools.", key: "school" },
  { word: "companies.", key: "company" },
  { word: "ALL.", key: "support" },
];
const TYPE = 70, DELETE = 38, HOLD = 2300, GAP = 260, RESUME = 1400;

export function mountHeroWords(): void {
  const text = document.getElementById("hero-word");
  const wrap = text?.closest<HTMLElement>(".hero__rotating-word");
  const hero = text?.closest<HTMLElement>(".hero");
  const doors = Array.from(document.querySelectorAll<HTMLAnchorElement>(".hero [data-door]"));
  const allDoors = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-door]"));
  if (!text || !wrap || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const light = (key: Key) => {
    wrap.dataset.key = key;
    doors.forEach((d) => {
      const on = key === "support" ? true : d.dataset.door === key;
      d.classList.toggle("is-live", on);
      const v = d.querySelector("video");
      if (!v || reduce) return;
      if (on && running) void v.play().catch(() => {});
      else v.pause();
    });
  };

  if (reduce) { text.textContent = "ALL."; wrap.dataset.key = "support"; return; }

  let running = false, idx = 0, timer = 0, held: Key | null = null, shown = text.textContent || "";
  const clear = () => { window.clearTimeout(timer); timer = 0; };
  /** Delete what's there, then type `word`, then call `done` after the hold. */
  const swap = (word: string, key: Key, done: () => void) => {
    clear();
    const del = () => {
      if (shown.length) { shown = shown.slice(0, -1); text.textContent = shown; timer = window.setTimeout(del, DELETE); return; }
      light(key);
      let i = 0;
      const type = () => {
        i++; shown = word.slice(0, i); text.textContent = shown;
        if (i < word.length) timer = window.setTimeout(type, TYPE);
        else timer = window.setTimeout(done, HOLD);
      };
      timer = window.setTimeout(type, GAP);
    };
    del();
  };
  const next = () => {
    if (!running || held) return;
    const w = CYCLE[idx % CYCLE.length]; idx++;
    swap(w.word, w.key, next);
  };
  const start = () => { if (running) return; running = true; light(CYCLE[Math.max(0, idx - 1) % CYCLE.length].key); timer = window.setTimeout(next, 900); };
  const stop = () => { running = false; clear(); doors.forEach((d) => d.querySelector("video")?.pause()); };

  // a door the reader points at types its own word and holds it
  allDoors.forEach((d) => {
    const v = d.querySelector("video");
    const enter = () => {
      if (v && !d.closest(".hero")) void v.play().catch(() => {});
      if (!d.closest(".hero")) return;
      const key = d.dataset.door as Key;
      held = key;
      const w = CYCLE.find((c) => c.key === key)!;
      idx = CYCLE.indexOf(w) + 1;
      if (shown !== w.word) swap(w.word, key, () => {}); else light(key);
    };
    const leave = () => {
      if (v && !d.closest(".hero")) { v.pause(); return; }
      if (!d.closest(".hero")) return;
      held = null; clear(); timer = window.setTimeout(next, RESUME);
    };
    d.addEventListener("mouseenter", enter); d.addEventListener("focus", enter);
    d.addEventListener("mouseleave", leave); d.addEventListener("blur", leave);
  });

  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.15 });
  io.observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : (hero.getBoundingClientRect().bottom > 0 ? start() : null)));
}
