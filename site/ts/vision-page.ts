/**
 * vision-page.ts: the audience one-pagers (students, schools, companies, support) and share.html.
 * Reveals, counters and effects come from page.ts; this adds the hired-by band, the silent Lab
 * loops with their full films, and the copy buttons (a page's own link, or a prepared intro).
 */
import "./page";
import { mountHired } from "./hired";
import { mountLoops, mountFilmButtons } from "./film-loop";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Copy text, falling back to a hidden textarea where the async clipboard isn't allowed (http, old Safari). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/** [data-copy-link] copies this page's address; [data-copy-text] copies its own value. The label says
 *  "Copied" for two seconds so the click is visibly answered. */
function mountCopy(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-copy-link], [data-copy-text]").forEach((b) => {
    const label = b.querySelector("span");
    const was = label?.textContent ?? "";
    b.addEventListener("click", async () => {
      const text = b.hasAttribute("data-copy-link") ? location.href.split("#")[0] : (b.dataset.copyText ?? "");
      const ok = await copy(text);
      if (!label) return;
      label.textContent = ok ? "Copied" : "Press Ctrl+C to copy";
      b.classList.add("v-copied");
      window.setTimeout(() => { label.textContent = was; b.classList.remove("v-copied"); }, 2000);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const hired = document.querySelector<HTMLElement>("[data-hired]");
  if (hired) mountHired(hired, REDUCED);
  mountLoops();
  mountFilmButtons();
  mountCopy();
});
