// Legal pages (terms, privacy, partner terms, ...): the contents list.
//
// - On narrow screens the list starts collapsed, so the document is the first
//   thing you see; it stays open (and sticky) beside the text on wide screens.
// - The entry for the section you are reading is marked aria-current.
// - Choosing an entry on a narrow screen closes the list again.
// Nothing is stored: the Cookie Notice lists every browser-storage key, and
// this page adds none.

const details = document.querySelector<HTMLDetailsElement>(".legal-toc__details");
const wide = window.matchMedia("(min-width: 1024px)");

if (details && !wide.matches) details.open = false;

const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".legal-toc__list a[href^='#']"));
const sections = links
  .map((link) => ({ link, target: document.getElementById(decodeURIComponent(link.hash.slice(1))) }))
  .filter((entry): entry is { link: HTMLAnchorElement; target: HTMLElement } => entry.target !== null);

for (const { link } of sections) {
  link.addEventListener("click", () => {
    if (details && !wide.matches) details.open = false;
  });
}

let current: HTMLAnchorElement | null = null;
let queued = false;

function markCurrent() {
  queued = false;
  // The section whose heading most recently passed under the fixed nav.
  const line = 120;
  let active: HTMLAnchorElement | null = null;
  for (const { link, target } of sections) {
    if (target.getBoundingClientRect().top - line <= 0) active = link;
    else break;
  }
  if (active === current) return;
  current?.removeAttribute("aria-current");
  active?.setAttribute("aria-current", "true");
  current = active;
}

function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(markCurrent);
}

if (sections.length) {
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  markCurrent();
}
