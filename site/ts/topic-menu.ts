/**
 * topic-menu.ts: the Talk page's own list for the topic dropdown. macOS draws a native select's open list itself and
 * ignores our CSS, so where there is a mouse the page opens this one: every topic with its symbol, in its reader's
 * colour. A phone or tablet keeps its own picker.
 *
 * The select stays the real control. It holds the value and the label, takes focus, and fires "change" when a topic
 * is picked here. The list is built from its options, so talk.html is the only place a topic is written.
 */
const DESKTOP = matchMedia("(hover: hover) and (pointer: fine)");
/** The gap under the pill, and the least height worth opening in. */
const GAP = 10, MIN_H = 260;

export function mountTopicMenu(select: HTMLSelectElement, box: HTMLElement): void {
  const menu = document.createElement("div");
  menu.className = "tk-menu";
  menu.id = "tk-topic-menu";
  menu.tabIndex = -1;
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", "Let’s talk about");

  const rows: HTMLElement[] = [];
  const groups = Array.from(select.querySelectorAll("optgroup")).map((g, i) => {
    const el = document.createElement("div");
    el.className = "tk-menu__g";
    el.setAttribute("role", "group");
    const k = document.createElement("p");
    k.className = "tk-menu__k";
    k.id = `tk-menu-k-${i}`;
    k.textContent = g.label;
    el.setAttribute("aria-labelledby", k.id);
    el.append(k);
    for (const o of g.querySelectorAll("option")) {
      const row = document.createElement("div");
      row.className = "tk-menu__o";
      row.id = `tk-menu-${o.value}`;
      row.dataset.value = o.value;
      row.setAttribute("role", "option");
      row.style.setProperty("--c", o.dataset.c ?? "#22d3ee");
      row.innerHTML = `<span class="tk-menu__ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><use href="#tk-i-${o.value}" /></svg></span><span class="tk-menu__t"></span><svg class="tk-menu__ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>`;
      row.querySelector(".tk-menu__t")!.textContent = o.text;
      rows.push(row);
      el.append(row);
    }
    return el;
  });
  // two columns: campuses and companies, then supporters and anything else
  for (const part of [groups.slice(0, 2), groups.slice(2)]) {
    const col = document.createElement("div");
    col.className = "tk-menu__col";
    col.setAttribute("role", "presentation");
    col.append(...part);
    menu.append(col);
  }
  // on the body, not in the headline: the panel under the headline would paint over it
  document.body.append(menu);

  let active = -1;
  let typed = "", typedAt = 0;
  const isOpen = () => box.classList.contains("is-open");

  const setActive = (i: number, scroll = true) => {
    active = Math.max(0, Math.min(i, rows.length - 1));
    rows.forEach((r, k) => r.classList.toggle("is-active", k === active));
    menu.setAttribute("aria-activedescendant", rows[active].id);
    if (scroll) rows[active].scrollIntoView({ block: "nearest" });
  };

  const place = () => {
    const r = box.getBoundingClientRect();
    const page = document.documentElement;
    menu.style.maxHeight = `${Math.max(MIN_H, page.clientHeight - r.bottom - GAP * 2)}px`;
    menu.style.top = `${r.bottom + scrollY + GAP}px`;
    menu.style.left = `${Math.max(GAP, Math.min(r.left, page.clientWidth - menu.offsetWidth - GAP)) + scrollX}px`;
  };

  const open = () => {
    if (isOpen()) return;
    rows.forEach((r) => r.setAttribute("aria-selected", String(r.dataset.value === select.value)));
    place();
    box.classList.add("is-open");
    menu.classList.add("is-open");
    menu.focus({ preventScroll: true });
    setActive(select.selectedIndex);
    menu.scrollIntoView({ block: "nearest" });
  };
  const close = (refocus: boolean) => {
    if (!isOpen()) return;
    box.classList.remove("is-open");
    menu.classList.remove("is-open");
    if (refocus) select.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    const value = rows[i]?.dataset.value;
    close(true);
    if (!value || value === select.value) return;
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  /** Left and right: the topic level with this one in the other column. */
  const across = (dir: -1 | 1) => {
    const from = rows[active].getBoundingClientRect();
    let best = -1, near = Infinity;
    rows.forEach((r, i) => {
      const to = r.getBoundingClientRect();
      if ((to.left - from.left) * dir < 1) return;
      const d = Math.abs(to.top - from.top);
      if (d < near) { near = d; best = i; }
    });
    if (best >= 0) setActive(best);
  };
  /** Typing jumps to the next topic that starts with those letters, as a native list does. */
  const typeTo = (key: string) => {
    const now = performance.now();
    typed = now - typedAt > 700 ? key : typed + key;
    typedAt = now;
    const from = typed.length === 1 ? active + 1 : active;
    for (let n = 0; n < rows.length; n++) {
      const i = (from + n) % rows.length;
      if (rows[i].textContent!.trim().toLowerCase().startsWith(typed.toLowerCase())) { setActive(i); return; }
    }
  };

  // the select's own list stays shut: a press or an opening key opens ours
  select.addEventListener("mousedown", (e) => {
    if (!DESKTOP.matches || e.button !== 0) return;
    e.preventDefault();
    if (isOpen()) close(true); else open();
  });
  select.addEventListener("keydown", (e) => {
    if (!DESKTOP.matches || e.metaKey || e.ctrlKey) return;
    if (!["ArrowDown", "ArrowUp", "Enter", " ", "F4"].includes(e.key)) return;
    e.preventDefault();
    open();
  });

  menu.addEventListener("keydown", (e) => {
    if (e.key === "Tab") { close(true); return; }   // focus is back on the select, so Tab carries on from there
    if (e.metaKey || e.ctrlKey) return;
    if (e.key === "ArrowDown") setActive(active + 1);
    else if (e.key === "ArrowUp") { if (e.altKey) close(true); else setActive(active - 1); }
    else if (e.key === "ArrowRight") across(1);
    else if (e.key === "ArrowLeft") across(-1);
    else if (e.key === "Home" || e.key === "PageUp") setActive(0);
    else if (e.key === "End" || e.key === "PageDown") setActive(rows.length - 1);
    else if (e.key === "Escape") close(true);
    else if (e.key === "Enter" || (e.key === " " && (!typed || performance.now() - typedAt > 700))) choose(active);
    else if (e.key.length === 1) typeTo(e.key);
    else return;
    e.preventDefault();
  });
  const rowAt = (e: Event) => rows.indexOf((e.target as Element).closest<HTMLElement>(".tk-menu__o")!);
  menu.addEventListener("mousemove", (e) => { const i = rowAt(e); if (i >= 0 && i !== active) setActive(i, false); });
  menu.addEventListener("click", (e) => { const i = rowAt(e); if (i >= 0) choose(i); });
  // a click anywhere else, the calendar's frame included, takes focus away
  menu.addEventListener("focusout", () => close(false));
  addEventListener("pointerdown", (e) => { const t = e.target as Node; if (!menu.contains(t) && !box.contains(t)) close(false); });
  addEventListener("resize", () => { if (isOpen()) place(); });
}
