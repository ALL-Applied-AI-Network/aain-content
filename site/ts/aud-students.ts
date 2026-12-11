/**
 * aud-students.ts: the student's page (students.html) as one story.
 *   hero     the headline lands word by word over a silent loop; the school box searches the live chapter list
 *   problem  the résumé deck (fx.ts mountDeck) drives 116 → 244, then the hired-at marquee answers it
 *   how      the four-step pipe, each step opening onto tilt cards; on a phone every step shows in turn
 *   walk     the profile fills in a semester, beside count-ups
 *   close    the floating résumé lights up as you reach it (the old home's closer)
 * Every effect is off under prefers-reduced-motion: the end state shows.
 */
import { mountFx } from "./fx";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const IO = "IntersectionObserver" in window;

/* ── reveals: html.js-rv gates the hidden state, so no-JS and crawlers see everything ── */
function initReveal(): void {
  const els = document.querySelectorAll<HTMLElement>(".rv, .rv-group");
  if (!els.length) return;
  if (!IO || REDUCED) { els.forEach((el) => el.classList.add("in")); return; }
  document.documentElement.classList.add("js-rv");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  els.forEach((el) => io.observe(el));
}

/* ── count-ups: data-st-count is the end value; data-from, data-pre and data-suf frame it ── */
function initCounters(): void {
  const els = Array.from(document.querySelectorAll<HTMLElement>("[data-st-count]"));
  if (!els.length || !IO || REDUCED) return;
  const fmt = (el: HTMLElement, v: number) => `${el.dataset.pre ?? ""}${Math.round(v).toLocaleString()}${el.dataset.suf ?? ""}`;
  els.forEach((el) => { el.textContent = fmt(el, parseFloat(el.dataset.from || "0")); });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement; io.unobserve(el);
      const from = parseFloat(el.dataset.from || "0"), to = parseFloat(el.dataset.stCount || "0");
      const t0 = performance.now(), dur = 1300;
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(el, from + (to - from) * k);
        if (p < 1) requestAnimationFrame(tick); else el.classList.add("is-done");
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

/* ── the hero headline: each word is wrapped and lands in turn (CSS reads --i) ── */
function initWords(): void {
  const h = document.querySelector<HTMLElement>("[data-st-words]");
  if (!h) return;
  let i = 0;
  h.querySelectorAll<HTMLElement>(".st-hero__l1, .st-hero__l2").forEach((line) => {
    // split on ordinary spaces only: a no-break space (the&nbsp;people) keeps two words together as one piece
    const words = (line.textContent || "").trim().split(/[ \t\n\r]+/);
    line.textContent = "";
    words.forEach((w, j) => {
      const s = document.createElement("span");
      s.className = "st-w"; s.style.setProperty("--i", String(i++)); s.textContent = w;
      line.appendChild(s);
      if (j < words.length - 1) line.appendChild(document.createTextNode(" "));
    });
  });
  h.setAttribute("aria-label", "Build real AI projects. Get seen by the people hiring.");
  // The second line is one gradient across its words. Each word moves on its own, so each word paints
  // its own slice of a line-wide gradient: sized to the widest visual line, shifted by the word's left edge.
  const l2 = h.querySelector<HTMLElement>(".st-hero__l2");
  const paint = () => {
    if (!l2) return;
    const words = Array.from(l2.querySelectorAll<HTMLElement>(".st-w"));
    // offsetLeft is layout position, so the words' entrance transforms don't skew it
    const left = Math.min(...words.map((w) => w.offsetLeft));
    const width = Math.max(1, ...words.map((w) => w.offsetLeft + w.offsetWidth - left));
    words.forEach((w) => {
      w.style.backgroundSize = `${width}px 100%`;
      w.style.backgroundPosition = `${-(w.offsetLeft - left)}px 0`;
    });
  };
  paint();
  document.fonts?.ready.then(paint);
  window.addEventListener("resize", paint, { passive: true });
  requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add("is-in")));
}

/* ── the school box: narrows the live chapter list as you type (the same public feed Find a Chapter
      reads). A match goes to that chapter's own site; no match goes to Start a Chapter with the school
      typed in. Enter (or the button) follows the first line the list shows. If the feed can't be reached
      the box still sends you to Find a Chapter. Arrow keys move through the list. ── */
type Chapter = { name: string; university: string; city?: string | null; state?: string | null; stateName?: string | null; url?: string | null; members_count: number };
const FEED = "https://dashboard.all-ai-network.org/api/public/network-stats";
const FIND_ALL = "./impact.html#chapters";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const place = (s: string) => (s.length > 2 && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);
const siteOf = (c: Chapter) => (c.url && /^https?:\/\//i.test(c.url) ? c.url : FIND_ALL);

function initFind(): void {
  const form = document.querySelector<HTMLFormElement>("[data-st-find]");
  const input = document.getElementById("st-q") as HTMLInputElement | null;
  const out = document.getElementById("st-find-out");
  if (!form || !input || !out) return;
  let chapters: Chapter[] | null = null;
  let loading: Promise<void> | null = null;
  const load = () => (loading ??= fetch(FEED, { headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { chapters?: Chapter[] }) => { chapters = d.chapters ?? []; })
    .catch(() => { chapters = null; }));
  const close = () => { out.hidden = true; form.classList.remove("is-open"); input.setAttribute("aria-expanded", "false"); };
  const links = () => Array.from(out.querySelectorAll<HTMLAnchorElement>("a"));
  const render = () => {
    const raw = input.value.trim();
    const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length || !chapters) { close(); return; }
    const text = (c: Chapter) => [c.name, c.university, c.city, c.state, c.stateName].filter(Boolean).join(" ").toLowerCase();
    const all = chapters.filter((c) => words.every((w) => text(c).includes(w))).sort((a, b) => b.members_count - a.members_count);
    const hits = all.slice(0, 3);
    const go = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
    out.innerHTML = hits.length
      ? hits.map((c) => {
          const where = [c.city, c.state ? place(c.state) : ""].filter(Boolean).join(", ");
          const live = c.members_count > 0;
          return `<a class="st-find__hit" href="${esc(siteOf(c))}"><span class="st-find__dot${live ? " is-live" : ""}" aria-hidden="true"></span><span class="st-find__name"><b>${esc(c.name)}</b><span>${esc(c.university)}${where ? ` &middot; ${esc(where)}` : ""}</span></span><span class="st-find__tag">${live ? "On ALL" : "Setting up"}</span>${go}</a>`;
        }).join("") + (all.length > hits.length ? `<a class="st-find__more" href="${FIND_ALL}">See all ${all.length} on Find a Chapter</a>` : "")
      : `<a class="st-find__hit st-find__hit--none" href="./start-a-chapter.html?school=${encodeURIComponent(raw)}"><span class="st-find__name"><b>No chapter at &ldquo;${esc(raw)}&rdquo; yet</b><span>Start one in about thirty minutes. It&rsquo;s free.</span></span>${go}</a>`;
    out.hidden = false; form.classList.add("is-open"); input.setAttribute("aria-expanded", "true");
    requestAnimationFrame(reveal);
  };
  // The box sits low in the hero, so on a laptop the list can open below the fold and look like one match.
  // Scroll just enough to show all of it, never so far that the box itself leaves the screen.
  const reveal = () => {
    if (out.hidden) return;
    const vh = window.visualViewport?.height ?? innerHeight;
    const over = out.getBoundingClientRect().bottom - (vh - 16);
    const room = form.getBoundingClientRect().top - 76;
    const by = Math.min(over + 8, room);
    if (over > 0 && by > 0) window.scrollBy({ top: by, behavior: REDUCED ? "auto" : "smooth" });
  };
  input.setAttribute("aria-expanded", "false");
  input.addEventListener("focus", () => { void load(); }, { once: true });
  input.addEventListener("input", () => { void load().then(render); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { close(); input.blur(); }
    if (e.key === "ArrowDown" && !out.hidden) { const l = links(); if (l.length) { e.preventDefault(); l[0].focus(); } }
  });
  out.addEventListener("keydown", (e) => {
    const l = links(), i = l.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); l[Math.min(i + 1, l.length - 1)].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); if (i === 0) input.focus(); else l[i - 1].focus(); }
    if (e.key === "Escape") { e.preventDefault(); close(); input.focus(); }
  });
  document.addEventListener("pointerdown", (e) => { if (!form.contains(e.target as Node)) close(); });
  form.addEventListener("focusout", (e) => { if (e.relatedTarget && !form.contains(e.relatedTarget as Node)) close(); });
  // Enter and the button follow what the list shows: one match goes to that chapter, none goes to Start a Chapter
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void load().then(() => {
      render();
      const first = !out.hidden ? out.querySelector<HTMLAnchorElement>("a") : null;
      location.href = first ? first.href : FIND_ALL;
    });
  });
}

/* ── the steps' clock: sequence.ts's sequencer (one step open at a time, advancing until someone touches it,
      hover read from real pointer movement), with one change: each step gets its own dwell, so the step with
      the most to read (the Direct Supply quote, the 70%, Juno's seven) stays up long enough to read it. ── */
type StepsOptions = { root: HTMLElement; tabs: HTMLElement[]; panes: HTMLElement[]; dwell: number[]; minWidth: number; hoverZones: HTMLElement[]; viewTargets: HTMLElement[]; onOpen: (i: number) => void };
function mountSteps(o: StepsOptions): void {
  const { root, tabs, panes, dwell } = o;
  const zones = [root, ...o.hoverZones];
  const bars = tabs.map((t) => { const b = document.createElement("span"); b.className = "seq__bar"; b.setAttribute("aria-hidden", "true"); t.appendChild(b); return b; });
  let cur = 0, elapsed = 0, last = 0, raf = 0;
  const supported = !REDUCED && IO;
  let manual = false, narrow = innerWidth < o.minWidth, inView = false, hovering = false;
  const setBar = (i: number, p: number) => bars[i].style.setProperty("--p", p.toFixed(3));
  const open = (i: number) => {
    cur = i; elapsed = 0;
    tabs.forEach((t, j) => { t.classList.toggle("is-open", j === i); t.setAttribute("aria-selected", String(j === i)); });
    panes.forEach((p, j) => { p.hidden = j !== i; });
    bars.forEach((_, j) => setBar(j, 0));
    o.onOpen(i);
  };
  const idle = () => { root.classList.remove("is-auto"); bars.forEach((_, j) => setBar(j, 0)); };
  const stop = () => { manual = true; if (raf) cancelAnimationFrame(raf); raf = 0; idle(); };
  const running = () => supported && !manual && !narrow && inView && !hovering && !document.hidden;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(now - last, 250) : 0; last = now;
    if (!running()) return;
    if (!root.classList.contains("is-auto")) { root.classList.add("is-auto"); elapsed = 0; }
    elapsed += dt;
    const span = dwell[cur] ?? 6000;
    if (elapsed >= span) open((cur + 1) % tabs.length);
    setBar(cur, Math.min(1, elapsed / (dwell[cur] ?? 6000)));
  };
  if (supported) {
    const showing = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { if (e.isIntersecting) showing.add(e.target); else showing.delete(e.target); }
      inView = showing.size > 0;
    }, { threshold: 0 });
    o.viewTargets.forEach((t) => io.observe(t));
    window.addEventListener("mousemove", (e) => { hovering = zones.some((z) => z.contains(e.target as Node)); }, { passive: true });
    document.addEventListener("visibilitychange", () => { last = 0; });
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener("resize", () => { const n = innerWidth < o.minWidth; if (n === narrow) return; narrow = n; if (narrow) idle(); }, { passive: true });
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { stop(); open(i); });
    t.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { stop(); const n = (i + 1) % tabs.length; open(n); tabs[n].focus(); }
      if (e.key === "ArrowLeft") { stop(); const n = (i + tabs.length - 1) % tabs.length; open(n); tabs[n].focus(); }
    });
  });
  open(0);
}

/* ── the pipe. Wide: four photo tabs over one panel that plays itself. Phone (under 760px): the tabs go and
      every step's pane shows in turn, each under its own photo header, so the hiring proof in step 04 is on
      the page without a tap. ── */
const PHONE = 760;
function initPipeline(): void {
  const grid = document.querySelector<HTMLElement>("[data-st-pipe]");
  const panel = document.getElementById("st-pipe-detail");
  if (!grid || !panel) return;
  const steps = Array.from(grid.querySelectorAll<HTMLButtonElement>(".pipe__step"));
  const panes = Array.from(panel.querySelectorAll<HTMLElement>("[data-detail]"));
  const loops = initPaneLoops();
  let cur = 0;
  const layout = () => {
    const phone = innerWidth < PHONE;
    panes.forEach((p, j) => {
      p.hidden = phone ? false : j !== cur;
      if (phone) p.removeAttribute("role"); else p.setAttribute("role", "tabpanel");
    });
    loops();
  };
  mountSteps({
    root: grid, tabs: steps, panes, dwell: [5500, 6500, 7500, 9500], minWidth: PHONE,
    hoverZones: [panel], viewTargets: [grid, panel],
    onOpen: (i) => { cur = i; if (innerWidth < PHONE) layout(); else loops(); },
  });
  layout();
  window.addEventListener("resize", layout, { passive: true });
}

/* ── the loops inside the step panes: they play only while their pane is the open one and on screen.
      (Closed panes stay in the layout, invisible, so the shared film-loop observer would play them unseen.)
      Returns a re-check to run whenever a pane opens. ── */
function initPaneLoops(): () => void {
  const vids = Array.from(document.querySelectorAll<HTMLVideoElement>("video[data-st-loop]"));
  vids.forEach((v) => { v.muted = true; v.loop = true; v.playsInline = true; });
  if (!vids.length || REDUCED || !IO) return () => {};
  const seen = new Set<HTMLVideoElement>();
  const sync = (v: HTMLVideoElement) => {
    const pane = v.closest<HTMLElement>(".pipe__pane");
    if ((!pane || !pane.hidden) && seen.has(v) && !document.hidden) void v.play().catch(() => {});
    else v.pause();
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { const v = e.target as HTMLVideoElement; if (e.isIntersecting) seen.add(v); else seen.delete(v); sync(v); }
  }, { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
  document.addEventListener("visibilitychange", () => vids.forEach(sync));
  return () => vids.forEach(sync);
}

/* ── the doors to the other pages: each one's loop plays while a mouse is on it (or it has focus) ── */
function initDoors(): void {
  if (REDUCED) return;
  document.querySelectorAll<HTMLAnchorElement>(".st-next__a").forEach((a) => {
    const v = a.querySelector<HTMLVideoElement>("video");
    if (!v) return;
    v.muted = true;
    const on = () => { void v.play().catch(() => {}); };
    const off = () => { v.pause(); };
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") on(); });
    a.addEventListener("pointerleave", off);
    a.addEventListener("focus", on);
    a.addEventListener("blur", off);
  });
}

/* ── the profile: its feed fills in once the stage is on screen ── */
function initProfile(): void {
  const stage = document.querySelector<HTMLElement>(".st-walk__stage");
  if (!stage) return;
  if (!IO || REDUCED) { stage.classList.add("is-run"); return; }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); stage.classList.add("is-run"); } }, { threshold: 0.45 }).observe(stage);
}

/* ── the closer's sheet: grey until you reach it, then it lights (and so does the neon word); once lit it
      floats and twinkles, paused while off-screen; a click spins it and throws sparks (the old home's initCloser) ── */
function initSheet(): void {
  const sheet = document.querySelector<HTMLElement>(".close-band__sheet"); if (!sheet) return;
  const band = sheet.closest<HTMLElement>(".close-band");
  const word = band?.querySelector<HTMLElement>(".close-band__neon");
  const unpend = () => band?.classList.remove("is-pending");
  const light = () => { sheet.classList.add("is-lit"); band?.classList.add("is-lit"); unpend(); };
  if (IO && !REDUCED) {
    let first = true;
    new IntersectionObserver(([e]) => {
      if (first) { first = false; if (!e.isIntersecting && !sheet.classList.contains("is-lit")) band?.classList.add("is-pending"); }
      if (e.isIntersecting) setTimeout(light, 400);
    }, { threshold: 0.6 }).observe(sheet);
    if (word) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); setTimeout(unpend, 900); } }, { threshold: 1 }).observe(word);
    new IntersectionObserver(([e]) => sheet.classList.toggle("is-away", !e.isIntersecting), { rootMargin: "80px 0px" }).observe(sheet);
  } else light();
  const colors = ["#22d3ee", "#ec4899", "#a855f7", "#f4f4f6", "#67e8f9"];
  sheet.addEventListener("click", () => {
    light(); if (REDUCED) return;
    sheet.classList.remove("is-spin"); void sheet.offsetWidth; sheet.classList.add("is-spin");
    for (let i = 0; i < 36; i++) {
      const sp = document.createElement("span"); sp.className = "spark" + (i % 3 === 0 ? " spark--gem" : "");
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 140;
      sp.style.setProperty("--dx", `${(Math.cos(a) * r).toFixed(1)}px`); sp.style.setProperty("--dy", `${(Math.sin(a) * r - 30).toFixed(1)}px`); sp.style.setProperty("--c", colors[i % colors.length]);
      sp.style.animationDuration = `${Math.round(650 + Math.random() * 550)}ms`; sp.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
      sheet.appendChild(sp); sp.addEventListener("animationend", () => sp.remove());
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initWords();
  initFind();
  initSheet();
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  initReveal();
  initCounters();
  initPipeline();
  initProfile();
  mountLoops();
  initDoors();
  mountFilmButtons();
  mountFx();
});
