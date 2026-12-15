/**
 * hero-words.ts: the home hero. The footage behind it (hero-home.mp4) plays the five readers ALL is for in
 * turn, and everything in the hero follows the footage:
 *
 *  - the row along the foot (index.html .hh-reel): each reader carries its stretch of the clip as "start-end"
 *    seconds (data-at, on the clip's cuts). The reader on screen is lit, and its line and its hatching fill
 *    through its footage (--hp), the way the supporters page's hero bar does (ts/aud-support.ts).
 *  - the title: "Real AI experience ___" types the lit reader's phrase on its own line ("for students." /
 *    "at schools." / "with companies." / "on every campus." / "in every state."), in that reader's colour. The colour only ever
 *    changes on an empty line: just before each cut the phrase deletes in its own colour, its last letter going
 *    as the footage cuts, and on the cut the next reader's phrase types in the next colour.
 *
 * Pointing at a reader (mouse) plays that reader's part and holds it there until the pointer leaves the row;
 * a click on a reader's name plays its part and the footage carries on in order from there; keyboard focus in
 * the row holds like the pointer. The line under each name is the link to that reader's page. A reader picked
 * by hand cuts the footage at once; the phrase deletes quickly in the old colour, then types in the new.
 *
 * The footage only plays while the hero is on screen (film-loop.ts, data-loop). The title's size is checked
 * against its first line and the longest phrase, so neither wraps and nothing moves as the phrases change.
 * Reduced motion: no footage (its poster is the students' part), no typing; a click on a reader shows a still
 * from that reader's part and swaps the phrase at once.
 */
type Key = "student" | "school" | "company" | "support" | "state";
const WORDS: Record<Key, string> = {
  student: "for students.",
  school: "at schools.",
  company: "with companies.",
  support: "on every campus.",
  state: "in every state.",
};
/** ms a letter: typing; deleting when someone picks another reader; the rest before typing after that;
 *  deleting ahead of a cut (at most, so the longest phrase starts clearing about half a second before it) */
const TYPE = 52, DELETE = 20, GAP = 90, CLEAR = 30;
/** the last letter goes a couple of frames before the cut, so the cut lands on an empty line */
const EARLY = 75;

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

  /* ── the typed phrase. Its colour is the reader's (wrap[data-key]) and changes only while the line is empty;
     the caret holds still while letters come and go (.is-typing) and blinks at rest. ── */
  let timer = 0, clearing = false;
  let shown = text.textContent || "";
  let key = (wrap.dataset.key || "student") as Key;
  const put = (s: string) => { shown = s; text.textContent = s; };
  const busy = (b: boolean) => wrap.classList.toggle("is-typing", b);
  const colour = (k: Key) => { key = k; wrap.dataset.key = k; };
  const stop = () => { window.clearTimeout(timer); timer = 0; clearing = false; };

  /** Show reader k's phrase. Another reader's phrase is deleted first, in its own colour; on the empty line the
   *  colour changes and k's phrase types. k's own phrase cut short (cleared ahead of a cut that a hold then
   *  stopped) carries on from where it is. */
  const show = (k: Key) => {
    stop();
    const word = WORDS[k];
    if (reduce) { colour(k); put(word); return; }
    const type = () => {
      put(word.slice(0, shown.length + 1));
      if (shown.length < word.length) timer = window.setTimeout(type, TYPE); else busy(false);
    };
    if (k === key && word.startsWith(shown)) {
      if (shown.length < word.length) { busy(true); timer = window.setTimeout(type, shown ? TYPE : 30); } else busy(false);
      return;
    }
    busy(true);
    if (!shown) { colour(k); type(); return; }   // already empty (cleared ahead of the cut): the new colour types on it
    const del = () => {
      if (shown) { put(shown.slice(0, -1)); timer = window.setTimeout(del, DELETE); return; }
      colour(k);
      timer = window.setTimeout(type, GAP);
    };
    del();
  };

  /** Delete the phrase, in its own colour, so its last letter goes just before the cut `ms` from now. */
  const clearBy = (ms: number) => {
    if (clearing || !shown) return;
    stop(); clearing = true; busy(true);
    const n = shown.length, t0 = performance.now(), span = ms - EARLY;
    // no time left before the cut (the footage ran on from a hold a moment before it): the line empties at once
    if (span < 16) { put(""); return; }
    // letters left track the time left, so a late timer never leaves letters on the line at the cut
    const step = () => {
      const keep = Math.max(0, Math.ceil(n * (1 - (performance.now() - t0) / span)));
      if (keep < shown.length) put(shown.slice(0, keep));
      if (shown) timer = window.setTimeout(step, span / n);
    };
    timer = window.setTimeout(step, span / n);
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
  /** the reader whose part frame time t is in. A few ms of slack, so the first frame of a part (12.6 s, say)
   *  counts as that part even when its time is rounded a hair under the cut; a frame lasts 33 ms, so the last
   *  frame before a cut never does. */
  const at = (t: number) => {
    const s = t + 0.008;
    for (let i = 0; i < spans.length; i++) if (s >= spans[i][0] && s < endOf(i)) return i;
    return s >= spans[spans.length - 1][0] ? spans.length - 1 : 0;
  };

  let on = -1, hold = false, running = false;
  /** Light reader i. `again` puts its phrase back even when it is already lit (a click, or a hold starting while
   *  the phrase was clearing ahead of a cut). The reader it leaves keeps its line and hatching as they fade. */
  const open = (i: number, again = false) => {
    if (i === on) { if (again) show(keys[i]); return; }
    on = i;
    items[i].style.setProperty("--hp", reduce ? "1" : "0");
    items.forEach((el, j) => {
      el.classList.toggle("is-on", j === i);
      tabs[j]?.setAttribute("aria-current", String(j === i));
    });
    show(keys[i]);
  };
  const paint = (t = video.currentTime) => {
    const i = at(t);
    // held: the footage has run past the held reader (or looped round), so play that reader's part again
    if (hold && on >= 0 && i !== on && !reduce) { try { video.currentTime = spans[on][0] + 0.02; } catch { /* not ready */ } return; }
    open(i);
    const a = spans[i][0], b = endOf(i);
    items[i].style.setProperty("--hp", reduce ? "1" : Math.max(0, Math.min(1, (t - a) / (b - a))).toFixed(4));
    if (reduce) return;
    // ahead of the cut to the next reader, the phrase clears in this reader's colour
    const left = ((b - t) * 1000) / (video.playbackRate || 1);
    if (!hold && running && !clearing && shown && key === keys[i] && left <= shown.length * CLEAR + EARLY) clearBy(left);
    // a seek took the footage back from the cut: the phrase comes back
    else if (clearing && (hold || left > 1000)) show(keys[i]);
  };
  /** play reader i's part from its start (reduced motion: a still from a moment into it) */
  const jump = (i: number) => {
    const here = at(video.currentTime) === i;
    open(i, true);
    if (!reduce && here) return;   // already in it: let it run on
    items[i].style.setProperty("--hp", reduce ? "1" : "0");
    try { video.currentTime = spans[i][0] + (reduce ? 0.8 : 0.02); } catch { /* not loaded yet */ }
  };

  open(0);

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

  if (reduce) { video.addEventListener("seeked", () => paint()); return; }

  // paint on every frame the video shows, at that frame's own time (rAF and currentTime where the frame
  // callback isn't supported)
  type FrameMeta = { mediaTime: number };
  type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: FrameMeta) => void) => number };
  const v = video as FrameVideo;
  let waiting = false;
  const tick = (_now?: number, meta?: FrameMeta) => {
    waiting = false;
    paint(meta?.mediaTime ?? video.currentTime);
    if (!running) return;
    waiting = true;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(() => tick());
  };
  v.addEventListener("playing", () => { running = true; if (!waiting) tick(); });
  // paused (scrolled away, tab hidden) part-way through clearing: the clearing finishes, so the line is already
  // empty when the footage runs on to its cut (under half a second later) and the next phrase types on the cut.
  // Bringing the phrase back here would leave it on screen past the cut, in the old colour over the new footage.
  v.addEventListener("pause", () => { running = false; });
  v.addEventListener("seeked", () => paint());
}
