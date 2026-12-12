/**
 * hero-words.ts: the home hero. The footage behind it (hero-home.mp4) plays the four readers ALL is for in
 * turn, and everything in the hero follows the footage:
 *
 *  - the row along the foot (index.html .hh-reel): each reader carries its stretch of the clip as "start-end"
 *    seconds (data-at). The reader on screen is lit and its line fills through its footage, the way the
 *    supporters page's hero bar does (ts/aud-support.ts).
 *  - the title: "Real AI experience ___" types the lit reader's phrase on its own line ("for students." /
 *    "at schools." / "with companies." / "on every campus."), in that reader's colour.
 *
 * Pointing at a reader (mouse) plays that reader's part and holds it there until the pointer leaves the row;
 * a click on a reader's name plays its part and the footage carries on in order from there; keyboard focus in
 * the row holds like the pointer. The line under each name is the link to that reader's page.
 *
 * The footage only plays while the hero is on screen (film-loop.ts, data-loop). The title's size is checked
 * against its first line and the longest phrase, so neither wraps and nothing moves as the phrases change.
 * Reduced motion: no footage (its poster is the students' part), no typing; a click on a reader shows a still
 * from that reader's part and swaps the phrase at once.
 */
type Key = "student" | "school" | "company" | "support";
const WORDS: Record<Key, string> = {
  student: "for students.",
  school: "at schools.",
  company: "with companies.",
  support: "on every campus.",
};
const TYPE = 58, DELETE = 26, GAP = 200;

/** Shrinks the title (never grows it past its CSS size) until its first line and the longest phrase each
 *  fit on one line. */
function fitTitle(title: HTMLElement, text: HTMLElement): void {
  title.style.removeProperty("font-size");
  const lead = title.querySelector<HTMLElement>(".hh__lead");
  const keep = text.textContent;
  let widest = 0;
  for (const w of Object.values(WORDS)) {
    text.textContent = w;
    widest = Math.max(widest, text.getBoundingClientRect().width);
  }
  text.textContent = keep;
  const cursor = (text.nextElementSibling as HTMLElement | null)?.getBoundingClientRect().width ?? 0;
  const room = title.clientWidth;
  const need = Math.max(widest + cursor + 6, (lead?.getBoundingClientRect().width ?? 0) + 2);
  if (room > 0 && need > room) {
    const size = parseFloat(getComputedStyle(title).fontSize);
    title.style.fontSize = `${Math.floor(size * (room / need) * 10) / 10}px`;
  }
}

export function mountHeroWords(): void {
  const text = document.getElementById("hero-word");
  const wrap = text?.closest<HTMLElement>(".hero__rotating-word");
  const title = text?.closest<HTMLElement>(".hero__title");
  const hero = text?.closest<HTMLElement>("[data-hh]");
  if (!text || !wrap || !title || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // keep the longest phrase on one line at every width, once the display face has loaded
  let fitRaf = 0;
  const fit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => fitTitle(title, text)); };
  fit();
  void document.fonts?.ready.then(fit);
  window.addEventListener("resize", fit, { passive: true });

  /* ── the typed phrase ── */
  let timer = 0, shown = text.textContent || "";
  /** Delete what's there, then type `word`. A phrase cut off partway that is the one wanted carries on from there. */
  const typeWord = (word: string) => {
    window.clearTimeout(timer);
    if (reduce) { shown = word; text.textContent = word; return; }
    let i = 0;
    const type = () => {
      i++; shown = word.slice(0, i); text.textContent = shown;
      if (i < word.length) timer = window.setTimeout(type, TYPE);
    };
    if (shown && word.startsWith(shown)) { i = shown.length; if (i < word.length) timer = window.setTimeout(type, TYPE); return; }
    const del = () => {
      if (shown.length && !word.startsWith(shown)) { shown = shown.slice(0, -1); text.textContent = shown; timer = window.setTimeout(del, DELETE); return; }
      i = shown.length;
      timer = window.setTimeout(type, GAP);
    };
    del();
  };

  /* ── the row along the foot ── */
  const video = hero.querySelector<HTMLVideoElement>("[data-hh-video]");
  const reel = hero.querySelector<HTMLElement>("[data-hh-reel]");
  const items = reel ? Array.from(reel.querySelectorAll<HTMLElement>(".hh-reel__i")) : [];
  if (!video || !reel || !items.length) return;
  const tabs = items.map((el) => el.querySelector<HTMLButtonElement>(".hh-reel__tab"));
  const keys = items.map((el) => (el.dataset.key || "student") as Key);
  const spans = items.map((el) => (el.dataset.at ?? "0-0").split("-").map(Number) as [number, number]);
  /** the last reader runs to the clip's real end */
  const endOf = (i: number) => (i === spans.length - 1 && video.duration > 0 ? video.duration : spans[i][1]);
  const at = (t: number) => {
    for (let i = 0; i < spans.length; i++) if (t >= spans[i][0] && t < endOf(i)) return i;
    return t >= spans[spans.length - 1][0] ? spans.length - 1 : 0;
  };

  let on = -1, hold = false;
  const open = (i: number) => {
    if (i === on) return;
    on = i;
    items.forEach((el, j) => {
      el.classList.toggle("is-on", j === i);
      tabs[j]?.setAttribute("aria-current", String(j === i));
      if (j !== i) el.style.setProperty("--hp", "0");
    });
    wrap.dataset.key = keys[i];
    typeWord(WORDS[keys[i]]);
  };
  const paint = () => {
    const t = video.currentTime;
    const i = at(t);
    // held: the footage has run past the held reader (or looped round), so play that reader's part again
    if (hold && on >= 0 && i !== on && !reduce) { try { video.currentTime = spans[on][0] + 0.02; } catch { /* not ready */ } return; }
    open(i);
    const a = spans[i][0], b = endOf(i);
    items[i].style.setProperty("--hp", reduce ? "1" : Math.max(0, Math.min(1, (t - a) / (b - a))).toFixed(4));
  };
  /** play reader i's part from its start (reduced motion: a still from a moment into it) */
  const jump = (i: number) => {
    open(i);
    if (!reduce && at(video.currentTime) === i) return;   // already in it: let it run on
    items[i].style.setProperty("--hp", reduce ? "1" : "0");
    try { video.currentTime = spans[i][0] + (reduce ? 0.8 : 0.02); } catch { /* not loaded yet */ }
  };

  open(0);
  items[0].style.setProperty("--hp", reduce ? "1" : "0");

  tabs.forEach((tab, i) => tab?.addEventListener("click", () => jump(i)));
  // hold a reader while someone is pointing at it or has tabbed into it; a click alone doesn't hold
  let pointer = false, keysIn = false;
  const sync = () => { hold = pointer || keysIn; };
  items.forEach((el, i) => {
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || reduce) return;
      pointer = true; sync(); jump(i);
    });
    el.addEventListener("focusin", (e) => {
      if (!(e.target as HTMLElement).matches(":focus-visible")) return;
      keysIn = true; sync(); jump(i);
    });
  });
  reel.addEventListener("pointerleave", () => { pointer = false; sync(); });
  reel.addEventListener("focusout", (e) => { if (!reel.contains(e.relatedTarget as Node | null)) { keysIn = false; sync(); } });

  if (reduce) { video.addEventListener("seeked", paint); return; }

  // paint on every video frame while it plays (rAF where the frame callback isn't supported)
  type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
  const v = video as FrameVideo;
  let running = false, waiting = false;
  const tick = () => {
    waiting = false;
    paint();
    if (!running) return;
    waiting = true;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
  };
  v.addEventListener("playing", () => { running = true; if (!waiting) tick(); });
  v.addEventListener("pause", () => { running = false; });
  v.addEventListener("seeked", paint);
}
