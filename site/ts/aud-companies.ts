/**
 * aud-companies.ts: companies.html.
 *
 * page.ts brings the reveals (.rv), the count-ups ([data-count]) and fx (the résumé deck, tilt).
 * This adds, all off under prefers-reduced-motion (posters and end states instead):
 *   mountReel     the hero: two Lab loops crossfading, each played from data-start to data-end at its
 *                 own speed (data-rate). Phones drop the data-wide-only clip and dissolve the team clip
 *                 into a copy of itself; the reel pauses while the film dialog is open
 *   mountRun      "How a Lab runs": a progress line that draws as you scroll, each step lighting as the
 *                 line reaches it; on wide screens the steps' loops move into one sticky frame that
 *                 crossfades between them, with the time meter under it, and the active step is the one
 *                 whose text sits nearest the frame's centre (so the text beside the frame is the step it shows).
 *                 A figure that is showing gets .is-play: its loop runs, the finals photo settles, and the
 *                 hire mock's logos land round the lit résumé
 *   mountDeckLit  three tags land beside the deck once its lit sheet has pulled out of the pile
 * plus the shared hired-at marquee, silent loops ([data-loop]) and the film dialog ([data-film-open]).
 */
import "./page";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const filmOpen = () => !!document.querySelector("dialog[open]");

// Reduced motion shows every number at its value. page.ts counts [data-count] up from 0 on its own
// DOMContentLoaded; this module body runs before that event, so taking the attribute off here leaves
// the HTML's real values in place without touching the shared file.
if (REDUCED) document.querySelectorAll("[data-count]").forEach((el) => el.removeAttribute("data-count"));

/** Call `fn` whenever a <dialog> opens or closes anywhere on the page (the film player is made lazily). */
function onDialog(fn: () => void): void {
  new MutationObserver(fn).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
}

/** Run `fn` at most once a frame on scroll and resize, and once now. */
function onFrame(fn: () => void): () => void {
  let raf = 0;
  const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fn(); }); };
  addEventListener("scroll", req, { passive: true });
  addEventListener("resize", req);
  req();
  return req;
}

/* ───────────────────────────── the hero reel ───────────────────────────── */
function mountReel(root: HTMLElement): void {
  if (REDUCED) return;
  // phones: a portrait frame puts the cohort's rows of faces behind the headline, so that clip goes,
  // and the team clip hands over to a copy of itself (a dissolve, never a jump back to its first frame)
  if (matchMedia("(max-width: 600px)").matches) {
    root.querySelectorAll<HTMLVideoElement>("video[data-wide-only]").forEach((v) => v.remove());
    const left = root.querySelectorAll<HTMLVideoElement>("video[data-reel]");
    if (left.length === 1) left[0].after(left[0].cloneNode(true));
  }
  const vids = Array.from(root.querySelectorAll<HTMLVideoElement>("video[data-reel]"));
  if (!vids.length) return;
  const FADE = 0.5; // seconds on screen, matches the CSS opacity transition
  // where each clip ends: data-end (to stop short of a cut in the source), else its real end
  const end = (v: HTMLVideoElement) => { const e = parseFloat(v.dataset.end || ""); return v.duration ? (e > 0 ? Math.min(e, v.duration) : v.duration) : Infinity; };
  // a start past the clip's end (a clip re-cut shorter) falls back to its first frame
  const start = (v: HTMLVideoElement) => { const s = parseFloat(v.dataset.start || "0"); return v.duration && s >= end(v) - 0.5 ? 0 : s; };
  vids.forEach((v) => {
    v.muted = true; v.playsInline = true; v.loop = false;
    // a touch slower than life reads calmer behind a headline
    v.defaultPlaybackRate = v.playbackRate = parseFloat(v.dataset.rate || "1");
  });

  let cur = -1, busy = false, visible = true;
  const show = (i: number) => vids.forEach((v, j) => v.classList.toggle("is-on", j === i));

  /** Seek a clip to its start, play it, and only fade it in once a real frame is up. */
  const cue = (i: number) => {
    const v = vids[i];
    busy = true;
    const go = () => {
      v.playbackRate = v.defaultPlaybackRate;
      v.play().then(() => {
        const prev = cur; cur = i; show(i);
        window.setTimeout(() => { if (prev >= 0 && prev !== cur) vids[prev].pause(); busy = false; }, FADE * 1000);
      }).catch(() => { busy = false; });
    };
    const seekThenGo = () => {
      if (Math.abs(v.currentTime - start(v)) < 0.05) { go(); return; }
      v.addEventListener("seeked", go, { once: true });
      v.currentTime = start(v);
    };
    if (v.readyState >= 1) seekThenGo(); else v.addEventListener("loadedmetadata", seekThenGo, { once: true });
  };

  vids.forEach((v, i) => {
    // hand over to the next clip a fade's length (on screen, so at this clip's speed) before this one
    // ends, so there is never a black frame; and never play past data-end into the source's next shot
    v.addEventListener("timeupdate", () => {
      if (!v.duration) return;
      const left = (end(v) - v.currentTime) / (v.playbackRate || 1);
      // any clip, current or fading out, freezes at its end rather than run into the next shot
      const live = visible && !document.hidden && !filmOpen();
      if (left <= 0.02 && vids.length > 1) { v.pause(); if (i === cur && live && !busy) cue((i + 1) % vids.length); return; }
      if (i === cur && live && !busy && left <= FADE + 0.25) cue((i + 1) % vids.length);
    });
    v.addEventListener("ended", () => { if (i === cur && !busy) cue((i + 1) % vids.length); });
  });

  const resume = () => {
    if (!visible || document.hidden || filmOpen()) { vids.forEach((v) => v.pause()); return; }
    if (cur < 0) { if (!busy) cue(0); return; }
    void vids[cur].play().catch(() => {});
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; resume(); }, { threshold: 0.05 }).observe(root);
  } else resume();
  document.addEventListener("visibilitychange", resume);
  onDialog(resume);
}

/* ───────────────────────────── how a Lab runs ───────────────────────────── */
function mountRun(root: HTMLElement): void {
  const steps = Array.from(root.querySelectorAll<HTMLElement>(".co-step"));
  if (!steps.length) return;
  const figs = steps.map((s) => s.querySelector<HTMLElement>(".co-step__media")!);
  const vids = figs.map((f) => f.querySelector<HTMLVideoElement>("video")); // null for the photo and the mock
  const nodes = steps.map((s) => s.querySelector<HTMLElement>(".co-step__node")!);
  const txts = steps.map((s) => s.querySelector<HTMLElement>(".co-step__txt")!);
  const list = root.querySelector<HTMLElement>(".co-run__steps")!;
  const line = root.querySelector<HTMLElement>(".co-run__line")!;
  const frame = root.querySelector<HTMLElement>(".co-run__frame")!;
  const hud = root.querySelector<HTMLElement>(".co-run__hud")!;
  const idx = root.querySelector<HTMLElement>("[data-co-idx]");
  const when = root.querySelector<HTMLElement>("[data-co-when]");
  const meterV = root.querySelector<HTMLElement>("[data-co-meter]");
  const meter = root.querySelector<HTMLElement>(".co-meter");
  const wide = matchMedia("(min-width: 1000px)");
  const N = steps.length;

  vids.forEach((v) => { if (v) { v.muted = true; v.playsInline = true; v.loop = true; } });
  // with motion, the mock's logos wait off its frame until it shows (no JS or reduced motion: the settled end state)
  if (!REDUCED) root.classList.add("is-live");

  let cinema = false, active = -1, inView = false;
  const onScreen = new Set<Element>();

  /** Which figures are showing right now: the active one in the frame, or whichever are on screen. Their
   *  loops run (never under reduced motion, or behind the film dialog) and they get .is-play. */
  const sync = () => {
    figs.forEach((f, i) => {
      const showing = cinema ? inView && i === active : onScreen.has(f);
      f.classList.toggle("is-play", showing);
      // seen: in the frame, while it is the active step; in the column, from the first time it shows
      f.classList.toggle("is-seen", cinema ? i === active : showing || f.classList.contains("is-seen"));
      const v = vids[i];
      if (!v) return;
      const want = showing && !REDUCED && !document.hidden && !filmOpen();
      if (want && v.paused) void v.play().catch(() => {});
      else if (!want && !v.paused) v.pause();
    });
  };

  const setActive = (i: number) => {
    if (i === active) return;
    active = i;
    steps.forEach((s, j) => s.classList.toggle("is-active", j === i));
    figs.forEach((f, j) => f.classList.toggle("is-on", j === i));
    if (idx) idx.textContent = `${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
    if (when) when.textContent = steps[i].dataset.when ?? "";
    if (meterV) meterV.textContent = steps[i].dataset.meter ?? "";
    meter?.style.setProperty("--m", steps[i].dataset.m ?? String((i + 1) / N));
    sync();
  };

  /** The line spans first node to last. Narrow: a probe a little below mid-screen lights each node it passes.
   *  Wide: `pos` is k when step k's text sits level with the frame's centre; the active step is the nearest
   *  one, and the line reaches a node just as its step takes over the frame. */
  const update = () => {
    const listTop = list.getBoundingClientRect().top;
    const centres = nodes.map((n) => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; });
    const first = centres[0], last = centres[N - 1], span = Math.max(1, last - first);
    line.style.top = `${first - listTop}px`;
    line.style.height = `${Math.max(0, last - first)}px`;
    if (!cinema) {
      const probe = innerHeight * 0.62;
      line.style.setProperty("--fill", (REDUCED ? 1 : clamp((probe - first) / span)).toFixed(4));
      let a = 0;
      centres.forEach((c, i) => { steps[i].classList.toggle("is-lit", REDUCED || c <= probe + 1); if (c <= probe + 1) a = i; });
      setActive(a);
      return;
    }
    const fr = frame.getBoundingClientRect();
    const T = fr.top + fr.height / 2;
    const tc = txts.map((t) => { const r = t.getBoundingClientRect(); return r.top + r.height / 2; });
    let k = 0;
    while (k < N - 2 && T > tc[k + 1]) k++;
    const pos = k + (T - tc[k]) / Math.max(1, tc[k + 1] - tc[k]);
    const a = Math.round(clamp(pos, 0, N - 1));
    const q = pos + 0.5; // the line runs half a step ahead, so it arrives at a node as that step takes over
    const qi = Math.floor(clamp(q, 0, N - 1.0001));
    const y = q <= 0 ? first : q >= N - 1 ? last : centres[qi] + (q - qi) * (centres[qi + 1] - centres[qi]);
    line.style.setProperty("--fill", (REDUCED ? 1 : clamp((y - first) / span)).toFixed(4));
    steps.forEach((s, i) => s.classList.toggle("is-lit", REDUCED || i <= q + 0.001));
    setActive(a);
  };

  /** Wide: the figures live in the sticky frame. Narrow (and no JS): each in its own step. */
  const layout = () => {
    const want = wide.matches;
    if (want === cinema) return;
    cinema = want;
    root.classList.toggle("is-cinema", cinema);
    figs.forEach((f, i) => { if (cinema) frame.insertBefore(f, hud); else steps[i].appendChild(f); });
    active = -1;
    update();
  };

  if ("IntersectionObserver" in window) {
    const figIO = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target); }); sync(); }, { threshold: 0.5 });
    figs.forEach((f) => figIO.observe(f));
    new IntersectionObserver((es) => { inView = es[0].isIntersecting; sync(); }, { threshold: 0.15 }).observe(root);
  }
  document.addEventListener("visibilitychange", sync);
  onDialog(sync);
  wide.addEventListener("change", layout);
  layout();
  if (!cinema) update();
  onFrame(update);
}

/* ───────────────────────────── the deck's tags ───────────────────────────── */
function mountDeckLit(wrap: HTMLElement): void {
  const deck = wrap.querySelector<HTMLElement>("[data-deck]");
  if (!deck || REDUCED) { wrap.classList.add("is-lit"); return; }
  // the same progress fx.ts's deck reads: the lit sheet is fully out from about 0.9
  onFrame(() => {
    const r = deck.getBoundingClientRect();
    const p = clamp((innerHeight - r.top) / (r.height + innerHeight * 0.25));
    wrap.classList.toggle("is-lit", p > 0.9);
  });
}

/** The count-ups keep their real value in the HTML (no-JS, reduced motion); with motion they start at 0. */
function zeroCounters(): void {
  if (REDUCED || !("IntersectionObserver" in window)) return;
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
    el.textContent = (el.textContent || "").replace(/\d[\d,.]*/, "0");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  zeroCounters();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountLoops();
  mountFilmButtons();
  const reel = document.querySelector<HTMLElement>("[data-co-reel]");
  if (reel) mountReel(reel);
  const run = document.querySelector<HTMLElement>("[data-co-run]");
  if (run) mountRun(run);
  const deck = document.querySelector<HTMLElement>("[data-co-deck]");
  if (deck) mountDeckLit(deck);
});
