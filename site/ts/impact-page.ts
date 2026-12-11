import { storiesByDate, fmtDate } from "./stories";
import { mountSequencer } from "./sequence";
import { mountLoops } from "./film-loop";
/**
 * impact-page.ts — US map + live stats from the network-api.
 *
 * Data flows from a public, no-PII endpoint hosted on dashboard.all-ai-
 * network.org so this static GitHub-Pages site never holds Supabase keys.
 * Falls back to a tiny local snapshot if the endpoint is unreachable.
 */

import * as d3 from "d3";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";

// ---------------------------------------------------------------------------
// Types — stable contract with /api/public/network-stats.
// ---------------------------------------------------------------------------

interface NetworkChapter {
  id: string;
  slug: string;
  name: string;
  university: string;
  city: string | null;
  state: string | null;
  stateName: string | null;
  stateId: string | null;
  founded: string | null;
  url: string | null;
  members_count: number;
  events_90d: number;
  tools: string[];
  status: "active";
}

interface NetworkPartnership {
  name: string;
  type: string;
  status: "active" | "in_conversation" | string;
  description: string | null;
  started_at: string | null;
  /** "all" = org-wide (every chapter benefits); "selected" / "region"
   * = chapter-scoped formal partnership. Drives the org-wide vs
   * chapter-scoped split on /impact. */
  chapters_scope?: string;
}

interface ChapterSponsorship {
  companyName: string;
  companyLogoUrl: string | null;
  chapterName: string;
  chapterSlug: string | null;
  chapterUniversity: string | null;
}

interface NetworkStats {
  stats: {
    chapters_active: number;
    members_total: number;
    members_visible: number;
    events_90d: number;
    states_active: number;
    tools_in_use: string[];
    updated_at: string;
  };
  chapters: NetworkChapter[];
  partnerships: NetworkPartnership[];
  chapter_sponsorships?: ChapterSponsorship[];
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const STATS_ENDPOINT =
  "https://dashboard.all-ai-network.org/api/public/network-stats";

// Last-resort offline snapshot (the dashboard's numbers on 2026-12-11). Refreshed
// manually when we update the site. Real data is fetched at runtime; this only
// renders if the network-api is down or the user is fully offline.
const FALLBACK: NetworkStats = {
  stats: {
    chapters_active: 13,
    members_total: 939,
    members_visible: 2,
    events_90d: 33,
    states_active: 1,
    tools_in_use: [],
    updated_at: new Date().toISOString(),
  },
  chapters: [
    {
      id: "msoe",
      slug: "msoe-ai-club",
      name: "MSOE AI Club",
      university: "Milwaukee School of Engineering",
      city: "Milwaukee",
      state: "WI",
      stateName: "Wisconsin",
      stateId: "55",
      founded: "2020",
      url: "https://msoe-maic.com",
      members_count: 747,
      events_90d: 12,
      tools: ["Claude Code", "Cursor", "PyTorch", "Python", "OpenAI API"],
      status: "active",
    },
  ],
  partnerships: [],
};

// State FIPS → approximate centroid (lon, lat). Used to place chapter pins
// when we don't have a city-specific coordinate.
const STATE_CENTROIDS: Record<string, [number, number]> = {
  "01": [-86.9, 32.8], "02": [-153.5, 64.2], "04": [-111.1, 34.0],
  "05": [-91.8, 34.8], "06": [-119.4, 36.8], "08": [-105.5, 39.0],
  "09": [-72.8, 41.6], "10": [-75.5, 39.0], "11": [-77.0, 38.9],
  "12": [-81.5, 27.6], "13": [-83.5, 32.2], "15": [-155.5, 19.9],
  "16": [-114.5, 44.2], "17": [-89.4, 40.6], "18": [-86.1, 40.3],
  "19": [-93.1, 42.0], "20": [-98.5, 38.5], "21": [-84.3, 37.8],
  "22": [-91.9, 31.2], "23": [-69.4, 45.3], "24": [-76.6, 39.0],
  "25": [-71.5, 42.2], "26": [-84.5, 44.3], "27": [-94.7, 46.7],
  "28": [-89.3, 32.3], "29": [-91.8, 38.6], "30": [-110.3, 46.8],
  "31": [-99.7, 41.5], "32": [-116.4, 38.8], "33": [-71.6, 43.7],
  "34": [-74.4, 40.1], "35": [-106.2, 34.5], "36": [-74.9, 43.0],
  "37": [-79.0, 35.6], "38": [-100.5, 47.5], "39": [-82.7, 40.3],
  "40": [-97.5, 35.5], "41": [-120.5, 43.9], "42": [-77.7, 40.6],
  "44": [-71.5, 41.7], "45": [-80.9, 33.9], "46": [-100.2, 44.4],
  "47": [-86.7, 35.7], "48": [-99.0, 31.5], "49": [-111.7, 39.3],
  "50": [-72.7, 44.1], "51": [-78.2, 37.5], "53": [-120.5, 47.4],
  "54": [-80.6, 38.6], "55": [-89.6, 44.4], "56": [-107.3, 42.8],
};

// City-specific override coordinates by chapter slug. Add when a state has
// multiple chapters and the centroid isn't precise enough. Manually
// maintained — small list, updates infrequently.
const CITY_COORDS: Record<string, [number, number]> = {
  "msoe-ai-club": [-87.9, 43.04],
};

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

async function init(): Promise<void> {
  // Note: this page deliberately does NOT load the node-graph 3D scene
  // or the particles canvas. The map IS the hero, so we want the user's
  // attention on real chapter data, not abstract decorative geometry.

  // Topology is heavy and stable — load it from local public/ alongside live
  // stats from the API. If the API errors, we still render with FALLBACK.
  // world-110m.json is the world-atlas v2 countries-110m fetched at build
  // time from cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json so the
  // static site has no runtime CDN dependency. ISO numeric country IDs.
  const [statsResult, topoResult] = await Promise.allSettled([
    loadStats(),
    fetch("./public/world-110m.json").then((r) => r.json()) as Promise<Topology>,
  ]);

  const stats: NetworkStats =
    statsResult.status === "fulfilled" ? statsResult.value : FALLBACK;
  if (statsResult.status === "rejected") {
    console.warn("[impact] live stats fetch failed, using fallback:", statsResult.reason);
  }
  if (topoResult.status === "rejected") {
    console.error("[impact] topology fetch failed:", topoResult.reason);
    showMapError();
    renderStatsStrip(stats);
    renderChapterCards(stats.chapters);
    renderToolStrip(stats);
    renderPartnerships(stats.partnerships);
    renderChapterSponsorships(stats.chapter_sponsorships ?? []);
    return;
  }

  renderMap(topoResult.value, stats.chapters);
  renderStatsStrip(stats);
  renderChapterCards(stats.chapters);
  renderToolStrip(stats);
  renderPartnerships(stats.partnerships);
  renderChapterSponsorships(stats.chapter_sponsorships ?? []);
}

async function loadStats(): Promise<NetworkStats> {
  const res = await fetch(STATS_ENDPOINT, {
    headers: { Accept: "application/json" },
    cache: "default",
  });
  if (!res.ok) throw new Error(`Stats endpoint returned ${res.status}`);
  return (await res.json()) as NetworkStats;
}

// ---------------------------------------------------------------------------
// Stats strip — top-of-page top-line numbers
// ---------------------------------------------------------------------------

function renderStatsStrip(stats: NetworkStats): void {
  const el = document.getElementById("impact-stats-strip");
  if (!el) return;
  // No chapter count (claims rule), and no state count: three states reads small
  // beside chapters from UC Berkeley to NC State and abroad.
  const n = (v: number) => v.toLocaleString();
  // A plain label under the numbers says where they come from (no pulsing "live" dot).
  el.innerHTML = `<span><b>${n(stats.stats.members_total)}</b> members reached</span><span><b>${n(stats.stats.events_90d)}</b> events in the last 90 days</span><span class="fc-proof__k">Live from the dashboard</span>`;
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------

function showMapError(): void {
  const container = document.getElementById("us-map");
  if (!container) return;
  container.innerHTML = `
    <div class="impact-map__error">
      Map data couldn't load right now. Try refreshing.
    </div>
  `;
}

/**
 * ISO numeric country codes for countries that currently host an active
 * ALL chapter. Updated as chapters expand. Today: USA only.
 *
 * TODO: when chapters go international, derive this from a per-chapter
 * `country` field on the public network-stats response instead of
 * hardcoding here. Adding a chapter outside the US should automatically
 * light up its country on the globe.
 */
const ACTIVE_COUNTRY_ISO = new Set<string>(["840"]); // 840 = United States
const ISO_TO_NAME: Record<string, string> = {
  "840": "United States",
};
const STATE_TO_COUNTRY_ISO: Record<string, string> = {
  // Every US state FIPS code maps to the US country. Kept explicit so we
  // can add WI → "276" Germany etc. when chapters go international.
};
for (const fips of Object.keys(STATE_CENTROIDS)) {
  STATE_TO_COUNTRY_ISO[fips] = "840";
}

function renderMap(topo: Topology, chapters: NetworkChapter[]): void {
  // The element ID stays `us-map` for backwards compat with /impact.html
  // and impact.css, but the contents are now an orthographic globe of
  // the whole world. Auto-rotates slowly; respects prefers-reduced-motion.
  const container = document.getElementById("us-map");
  if (!container) return;
  container.innerHTML = "";

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  let rotating = !prefersReducedMotion;

  const activeCountries = new Set<string>();
  for (const c of chapters) {
    if (c.stateId && STATE_TO_COUNTRY_ISO[c.stateId]) {
      activeCountries.add(STATE_TO_COUNTRY_ISO[c.stateId]);
    }
  }

  const width = 700;
  const height = 700;
  const svg = d3
    .select(container)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("preserveAspectRatio", "xMidYMid meet");

  // Glow filter for chapter pins.
  const defs = svg.append("defs");
  const glow = defs.append("filter").attr("id", "glow-active");
  glow.append("feGaussianBlur").attr("stdDeviation", "3").attr("result", "blur");
  glow
    .append("feMerge")
    .selectAll("feMergeNode")
    .data(["blur", "SourceGraphic"])
    .join("feMergeNode")
    .attr("in", (d) => d);

  // Radial gradient for the sphere — gives the globe a subtle inner
  // luminescence that reads as "lit from within" rather than flat.
  const sphereGrad = defs
    .append("radialGradient")
    .attr("id", "sphere-grad")
    .attr("cx", "50%")
    .attr("cy", "42%")
    .attr("r", "55%");
  sphereGrad.append("stop").attr("offset", "0%").attr("stop-color", "#1a1b2e");
  sphereGrad.append("stop").attr("offset", "80%").attr("stop-color", "#0a0a13");
  sphereGrad.append("stop").attr("offset", "100%").attr("stop-color", "#05050a");

  // Initial rotation: center the US so first-load impression includes
  // the active chapters. -98° lon, 38° lat is roughly Lebanon, Kansas
  // (the U.S. geographic center).
  let lambda = 98; // longitude rotation accumulator
  const initialPhi = -38; // pitch (latitude); negated per d3 convention

  const projection = d3
    .geoOrthographic()
    .scale(280)
    .translate([width / 2, height / 2])
    .clipAngle(90)
    .rotate([lambda, initialPhi]);

  const path = d3.geoPath(projection);
  const graticule = d3.geoGraticule10();

  // Sphere outline + fill (the ocean) — sits behind countries.
  svg
    .append("path")
    .datum({ type: "Sphere" } as d3.GeoPermissibleObjects)
    .attr("class", "globe-sphere")
    .attr("fill", "url(#sphere-grad)")
    .attr("stroke", "rgba(129, 140, 248, 0.18)")
    .attr("stroke-width", 1)
    .attr("d", path as unknown as string);

  // Graticule grid for "globe" feel.
  svg
    .append("path")
    .datum(graticule)
    .attr("class", "graticule")
    .attr("fill", "none")
    .attr("stroke", "rgba(255, 255, 255, 0.05)")
    .attr("stroke-width", 0.5)
    .attr("d", path as unknown as string);

  const countriesGeo = feature(
    topo,
    topo.objects.countries as GeometryCollection,
  );

  const tooltip = createTooltip();

  const countryPaths = svg
    .append("g")
    .selectAll<SVGPathElement, { id?: string | number }>("path")
    .data((countriesGeo as { features: Array<{ id?: string | number }> }).features)
    .join("path")
    .attr("d", path as unknown as string)
    .attr("class", (d) => {
      const id = d.id?.toString();
      return id && activeCountries.has(id) ? "country country--active" : "country";
    })
    .on("mouseenter", function (event: MouseEvent, d) {
      rotating = false; // pause rotation while user explores
      const id = d.id?.toString();
      if (id) {
        const matched = chapters.filter(
          (c) => c.stateId && STATE_TO_COUNTRY_ISO[c.stateId] === id,
        );
        if (matched.length > 0) showTooltip(tooltip, event, matched);
      }
    })
    .on("mousemove", (event: MouseEvent) => moveTooltip(tooltip, event))
    .on("mouseleave", () => {
      hideTooltip(tooltip);
      // Resume rotation only if motion is allowed.
      if (!prefersReducedMotion) rotating = true;
    });

  // Chapter markers — rendered as a single group, redrawn each frame
  // (much cheaper than re-projecting each marker manually).
  const markerGroup = svg.append("g").attr("class", "hub-markers");

  function drawMarkers(): void {
    markerGroup.selectAll("*").remove();
    const stateMarkerCount = new Map<string, number>();
    for (const ch of chapters) {
      const cityCoord = CITY_COORDS[ch.slug];
      const centroid = ch.stateId ? STATE_CENTROIDS[ch.stateId] : undefined;
      const coord = cityCoord || centroid;
      if (!coord) continue;

      // clipAngle(90) makes projection return null for back-hemisphere
      // points — skip them.
      const projected = projection(coord);
      if (!projected) continue;
      let [x, y] = projected;

      if (!cityCoord && centroid && ch.stateId) {
        const count = stateMarkerCount.get(ch.stateId) || 0;
        if (count > 0) {
          const angle = count * 2.1 + 0.5;
          x += Math.cos(angle) * 12;
          y += Math.sin(angle) * 12;
        }
        stateMarkerCount.set(ch.stateId, count + 1);
      }

      // cyan, the legend's "A chapter on ALL" dot, so the key reads straight off the globe
      const color = "#22d3ee";
      const g = markerGroup.append("g").attr("class", "hub-marker");
      g.append("circle")
        .attr("cx", x)
        .attr("cy", y)
        .attr("r", 8)
        .attr("fill", "none")
        .attr("stroke", color)
        .attr("stroke-width", 1.5)
        .attr("class", "hub-marker__pulse");
      g.append("circle")
        .attr("cx", x)
        .attr("cy", y)
        .attr("r", 4)
        .attr("fill", color)
        .attr("class", "hub-marker__dot")
        .attr("filter", "url(#glow-active)");
    }
  }

  drawMarkers();

  // Accessibility: also publish a hidden list of countries with chapters
  // for screen readers. The visual globe is decorative; the list is the
  // source of truth.
  const a11y = d3
    .select(container)
    .append("ul")
    .attr("class", "impact-map__a11y-list")
    .attr("aria-label", "Chapter regions");
  for (const iso of activeCountries) {
    a11y.append("li").text(ISO_TO_NAME[iso] ?? iso);
  }

  // ── Auto-rotation ──────────────────────────────────────────────
  // Slow continuous rotation (~360° per 75 seconds at 60fps). Pauses
  // on hover; respects prefers-reduced-motion. Tab-visibility pause
  // is handled implicitly because requestAnimationFrame doesn't fire
  // while the tab is hidden. `rotating` + `prefersReducedMotion` are
  // declared at the top of renderMap so the mouse handlers above can
  // reference them.
  function tick(): void {
    if (rotating) {
      lambda = (lambda + 0.08) % 360;
      projection.rotate([lambda, initialPhi]);
      countryPaths.attr("d", path as unknown as string);
      svg
        .selectAll<SVGPathElement, unknown>("path.globe-sphere, path.graticule")
        .attr("d", path as unknown as string);
      drawMarkers();
    }
    requestAnimationFrame(tick);
  }
  if (!prefersReducedMotion) requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

function createTooltip(): HTMLElement {
  const el = document.createElement("div");
  el.className = "impact-tooltip";
  document.body.appendChild(el);
  return el;
}

function showTooltip(
  el: HTMLElement,
  event: MouseEvent,
  chapters: NetworkChapter[],
): void {
  const html = chapters
    .map(
      (c) => `
        <div class="impact-tooltip__row">
          <div class="impact-tooltip__name">${escapeHtml(c.name)}</div>
          <div class="impact-tooltip__sub">${escapeHtml(c.university)}${c.city ? ` &middot; ${escapeHtml(c.city)}` : ""}</div>
          <div class="impact-tooltip__meta">${c.members_count.toLocaleString()} members${c.founded ? ` &middot; founded ${c.founded}` : ""}</div>
        </div>
      `,
    )
    .join("");
  el.innerHTML = html;
  el.classList.add("impact-tooltip--visible");
  moveTooltip(el, event);
}

function moveTooltip(el: HTMLElement, event: MouseEvent): void {
  el.style.left = `${event.clientX + 14}px`;
  el.style.top = `${event.clientY + 14}px`;
}

function hideTooltip(el: HTMLElement): void {
  el.classList.remove("impact-tooltip--visible");
}

// ---------------------------------------------------------------------------
// Chapter cards (below the map)
// ---------------------------------------------------------------------------

/** The Rosie check photo has two students' names handwritten on it; this page shows the copy with that line blurred. */
const storyImage = (src: string): string => src.replace("maic-rosie-awards-check.jpg", "maic-rosie-awards-check-nonames.jpg");

function renderStories(): void {
  const el = document.getElementById("stories-grid"); if (!el) return;
  const all = storiesByDate();
  el.innerHTML = all.map((s, i) => `<a class="press" href="${s.url}" target="_blank" rel="noopener" data-tilt="4"${i >= 6 ? " hidden" : ""}>
    <div class="press__media"><img src="${storyImage(s.image)}" alt="" loading="lazy"${s.pos ? ` style="object-position:${s.pos}"` : ""} />${s.kind === "video" ? '<span class="chip chip--violet">Video</span>' : ""}</div>
    <div class="press__body"><div class="press__k">${s.outlet} &middot; ${fmtDate(s.date)}</div><h3 class="press__t">${s.title}</h3><p class="press__d">${s.blurb}</p><span class="press__more">${s.kind === "video" ? "Watch" : "Read"} &rarr;</span></div></a>`).join("");
  const more = document.getElementById("fc-more");
  if (more && all.length > 6) {
    more.hidden = false;
    more.innerHTML = `Show All ${all.length} Stories<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5v14"/><path d="m6 13 6 6 6-6"/></svg>`;
    more.addEventListener("click", () => { el.querySelectorAll<HTMLElement>(".press[hidden]").forEach((a) => { a.hidden = false; }); more.remove(); });
  }
}

/** "WI" stays WI; a state typed out in capitals ("MINNESOTA") reads as Minnesota. */
const placeName = (s: string): string => (s.length > 2 && s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()) : s);

/** What a search matches a chapter on: its name, school, city and state. */
const searchText = (c: NetworkChapter): string =>
  [c.name, c.university, c.city, c.state, c.stateName].filter(Boolean).join(" ").toLowerCase();

function renderChapterCards(chapters: NetworkChapter[]): void {
  const el = document.getElementById("impact-chapters");
  if (!el) return;
  // A chapter with members gets a card. One still setting up (no members yet) is named
  // in a single line under the cards, so the page never shows a row of zeros.
  const live = chapters.filter((c) => c.members_count > 0);
  const soon = chapters.filter((c) => c.members_count === 0);
  const sorted = [...live].sort((a, b) => b.events_90d - a.events_90d || b.members_count - a.members_count);
  const maxEv = Math.max(1, ...sorted.map((c) => c.events_90d));
  const start = `
        <a class="impact-chapter-card fc-start" href="./start-a-chapter.html" data-start>
          <span class="fc-start__k">Your school</span>
          <span class="fc-start__t">No chapter here yet?</span>
          <span class="fc-start__d">Start one in about thirty minutes, with the playbooks, the dashboard and a chapter site. Free.</span>
          <span class="fc-start__go">Start a Chapter &rarr;</span>
        </a>`;
  el.innerHTML = sorted.map((c) => `
        <article class="impact-chapter-card" data-q="${escapeAttr(searchText(c))}">
          <header class="impact-chapter-card__head">
            <div>
              <h3 class="impact-chapter-card__name">${escapeHtml(c.name)}</h3>
              <p class="impact-chapter-card__sub">${escapeHtml(c.university)}${c.city && c.state ? ` &middot; ${escapeHtml(c.city)}, ${escapeHtml(placeName(c.state))}` : ""}</p>
            </div>
          </header>
          <dl class="impact-chapter-card__stats">
            <div>
              <dt>Members</dt>
              <dd>${c.members_count.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Events / 90d</dt>
              <dd>${c.events_90d}</dd>
            </div>
            ${c.founded ? `<div><dt>Founded</dt><dd>${escapeHtml(c.founded)}</dd></div>` : ""}
          </dl>
          <div class="impact-chapter-card__pulse"><span class="pulse__t">${c.events_90d > 0 ? `${c.events_90d} event${c.events_90d === 1 ? "" : "s"} in the last 90 days` : "Between events"}</span><span class="pulse__bar"><i style="width:${Math.round((100 * c.events_90d) / maxEv)}%"></i></span></div>
          ${
            c.tools.length > 0
              ? `<div class="impact-chapter-card__tools">
                  ${c.tools.map((t) => `<span class="impact-tool-chip">${escapeHtml(t)}</span>`).join("")}
                </div>`
              : ""
          }
          ${
            c.url
              ? `<a class="impact-chapter-card__link" href="${escapeAttr(c.url)}" target="_blank" rel="noopener">Visit the chapter&rsquo;s site &rarr;</a>`
              : ""
          }
        </article>
      `,
    )
    .join("") + start;

  const soonEl = document.getElementById("fc-soon");
  if (soonEl && soon.length) {
    soonEl.hidden = false;
    soonEl.innerHTML = `<b>Setting up now:</b> ${soon.map((c) => `<span data-q="${escapeAttr(searchText(c))}">${escapeHtml(c.university)}</span>`).join("")}`;
  }
  mountSearch();
}

/** The hero's search: narrows the cards as you type, and if your school has no
 *  chapter yet, hands you to Start a Chapter with the school already typed in. */
function mountSearch(): void {
  const input = document.getElementById("fc-q") as HTMLInputElement | null;
  const out = document.getElementById("fc-result");
  const grid = document.getElementById("impact-chapters");
  if (!input || !out || !grid) return;
  const startCard = grid.querySelector<HTMLAnchorElement>("[data-start]");
  const run = () => {
    const raw = input.value.trim();
    const q = raw.toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const hit = (t: string) => words.every((w) => t.includes(w));
    let shown = 0;
    grid.querySelectorAll<HTMLElement>("[data-q]").forEach((card) => {
      const on = !words.length || hit(card.dataset.q ?? "");
      card.hidden = !on;
      if (on) shown++;
    });
    const soonHits = Array.from(document.querySelectorAll<HTMLElement>("#fc-soon [data-q]")).filter((x) => words.length && hit(x.dataset.q ?? ""));
    document.querySelectorAll<HTMLElement>("#fc-soon [data-q]").forEach((x) => x.classList.toggle("is-hit", soonHits.includes(x)));
    const startHref = `./start-a-chapter.html${raw ? `?school=${encodeURIComponent(raw)}` : ""}`;
    if (startCard) startCard.href = startHref;
    if (!words.length) { out.innerHTML = ""; return; }
    const safe = escapeHtml(raw);
    if (shown) {
      out.innerHTML = `${shown} chapter${shown === 1 ? "" : "s"} for &ldquo;${safe}&rdquo;. <a href="#chapters">See ${shown === 1 ? "it" : "them"} &darr;</a>`;
    } else if (soonHits.length) {
      out.innerHTML = `A chapter at &ldquo;${safe}&rdquo; is setting up now. <a href="mailto:hello@all-ai-network.org?subject=${encodeURIComponent(`Joining the chapter at ${raw}`)}">Ask us to connect you &rarr;</a>`;
    } else {
      out.innerHTML = `No chapter at &ldquo;${safe}&rdquo; yet. <a href="${escapeAttr(startHref)}">Start one in about thirty minutes &rarr;</a>`;
    }
  };
  input.addEventListener("input", run);
  input.form?.addEventListener("submit", () => document.getElementById("chapters")?.scrollIntoView({ behavior: "smooth" }));
}

// ---------------------------------------------------------------------------
// Tools strip
// ---------------------------------------------------------------------------

function renderToolStrip(stats: NetworkStats): void {
  const el = document.getElementById("impact-tools");
  if (!el) return;
  const tools = stats.stats.tools_in_use;
  if (tools.length === 0) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = `
    <div class="impact-tools__header">
      <span class="impact-tools__label">Tools chapter members use today</span>
    </div>
    <div class="impact-tools__chips">
      ${tools.map((t) => `<span class="impact-tool-chip impact-tool-chip--strong">${escapeHtml(t)}</span>`).join("")}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Partnerships
// ---------------------------------------------------------------------------

/**
 * Renders the "Network-wide partners" block.
 * Pulls active org-wide partnerships (chapters_scope='all' or null
 * for legacy rows). In-conversation partners deliberately do NOT show
 * here — partner conversations live on dedicated pages.
 */
function renderPartnerships(parts: NetworkPartnership[]): void {
  const el = document.getElementById("impact-partnerships");
  if (!el) return;
  const orgWide = parts.filter(
    (p) =>
      p.status === "active" &&
      (p.chapters_scope === "all" || !p.chapters_scope),
  );
  if (orgWide.length === 0) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = orgWide
    .map(
      (p) => `
        <article class="impact-partner-card">
          <div class="impact-partner-card__head">
            <h3 class="impact-partner-card__name">${escapeHtml(p.name)}</h3>
            <span class="impact-partner-card__type">${escapeHtml(formatPartnerType(p.type))}</span>
          </div>
          ${p.description ? `<p class="impact-partner-card__desc">${escapeHtml(p.description)}</p>` : ""}
        </article>
      `,
    )
    .join("");
}

/**
 * Renders the "Chapter-specific sponsors fund local programs" block.
 *
 * Public roster of every active company → chapter sponsorship. Renders
 * the company logo when present (mirrored from the sponsor's Clerk org
 * upload on onboarding) and falls back to initials when not.
 *
 * Empty state is educational: explains the model + the 100% pass-
 * through, with a CTA to the sponsor portal. We deliberately render
 * the model copy even when there ARE active sponsors — sponsors are
 * supplemental signal, not the headline.
 */
function renderChapterSponsorships(sponsors: ChapterSponsorship[]): void {
  const el = document.getElementById("impact-chapter-sponsors");
  if (!el) return;
  if (sponsors.length === 0) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = sponsors
    .map((s) => {
      const initials = s.companyName
        .split(/\s+/)
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase();
      const logoHtml = s.companyLogoUrl
        ? `<img class="impact-sponsor-card__logo-img" src="${escapeHtml(s.companyLogoUrl)}" alt="${escapeHtml(s.companyName)} logo" />`
        : `<span class="impact-sponsor-card__logo-initials">${escapeHtml(initials || "—")}</span>`;
      return `
        <article class="impact-sponsor-card">
          <div class="impact-sponsor-card__logo" aria-hidden="true">
            ${logoHtml}
          </div>
          <div class="impact-sponsor-card__body">
            <div class="impact-sponsor-card__name">${escapeHtml(s.companyName)}</div>
            <div class="impact-sponsor-card__chapter">
              sponsors <strong>${escapeHtml(s.chapterName)}</strong>
              ${s.chapterUniversity ? `<span class="impact-sponsor-card__uni">${escapeHtml(s.chapterUniversity)}</span>` : ""}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function formatPartnerType(t: string): string {
  const map: Record<string, string> = {
    compute: "Compute",
    credits: "Credits",
    tooling: "Tooling",
    talent_pipeline: "Talent pipeline",
    mentorship: "Mentorship",
    other: "Partner",
  };
  return map[t] ?? "Partner";
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}

init().catch((err) => {
  console.error("[impact] init failed:", err);
});

// the stories grid does not depend on the live network data
document.addEventListener("DOMContentLoaded", () => {
  mountLoops();
  renderStories();
  const grid = document.getElementById("stories-grid"); const cards = grid ? Array.from(grid.querySelectorAll<HTMLElement>(".press")) : [];
  if (grid && cards.length > 1) mountSequencer({ root: grid, tabs: cards, interval: 2600, minWidth: 900 });
});
