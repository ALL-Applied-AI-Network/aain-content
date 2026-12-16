/**
 * sign-up-chooser.ts: the header's one button, Sign Up (Ben, Dec 15 2026). It opens a small panel under the button
 * with two doors, the chapter dashboard and the sponsor portal (sign-up-choices.ts), each with its own sign-in. On a
 * phone the page under the header dims behind the panel, so the choice has the screen to itself.
 *
 * The button is a link to get-started.html, so without this script it still leads somewhere useful (and a modified
 * click still opens that page in a new tab). site-account.ts swaps the header's children for the visitor's account
 * once they are signed in, and puts clones back when they sign out, so everything here listens on the document,
 * never on the button itself.
 *
 * The page's document and window come in as arguments (sign-up.ts passes the real ones), so
 * scripts/test-site-pages.mjs can open, tab through and close the chooser in a small DOM without a browser.
 */
import { SIGN_UP_CHOICES, type SignUpChoice } from "./sign-up-choices";

const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';
/** How long the panel takes to ease shut before it is hidden (sign-up.css's transitions are shorter). */
export const HIDE_AFTER_MS = 180;

type Win = Pick<Window, "matchMedia" | "requestAnimationFrame" | "setTimeout" | "clearTimeout" | "addEventListener">;

export function mountSignUp(doc: Document, win: Win): void {
  const reduced = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let panel: HTMLElement | null = null;
  let scrim: HTMLElement | null = null;
  let opener: HTMLElement | null = null;
  /** Open, or easing open: the one flag every handler checks. `hidden` is set only once the panel has eased shut. */
  let shown = false;
  let hideTimer = 0;

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
    const node = doc.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function door(choice: SignUpChoice): HTMLLIElement {
    const li = el("li", "signup__opt");
    li.dataset.k = choice.key;
    const go = el("a", "signup__go");
    go.href = choice.signUp;
    go.rel = "noopener";
    const mark = el("img", "signup__mark");
    mark.src = choice.mark;
    mark.alt = "";
    mark.width = 44;
    mark.height = 44;
    mark.decoding = "async";
    const txt = el("span", "signup__txt");
    txt.append(el("b", "signup__who", choice.who), el("span", "signup__where", choice.where));
    const arr = el("span", "signup__arr");
    arr.innerHTML = ARROW;
    go.append(mark, txt, arr);
    const back = el("p", "signup__in", "Already have an account? ");
    const signIn = el("a", "", "Sign in");
    signIn.href = choice.signIn;
    signIn.rel = "noopener";
    back.append(signIn);
    li.append(go, back);
    return li;
  }

  function build(): HTMLElement {
    const p = el("div", "signup");
    p.id = "signup";
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-labelledby", "signup-h");
    p.hidden = true;
    const head = el("div", "signup__head");
    const h = el("p", "signup__h", "Sign Up");
    h.id = "signup-h";
    const x = el("button", "signup__x");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.innerHTML = CROSS;
    x.addEventListener("click", () => close(true));
    head.append(h, x);
    const list = el("ul", "signup__list");
    list.append(...SIGN_UP_CHOICES.map(door));
    p.append(head, list);
    // phones: the page under the header dims behind the panel (sign-up.css shows it under 640px); a tap on it is a
    // click outside the panel, so it closes the chooser without following anything underneath
    const s = el("div", "signup-scrim");
    s.setAttribute("aria-hidden", "true");
    s.hidden = true;
    scrim = s;
    // right after the header, so Tab runs from the button into the doors and then on into the page (which closes it)
    const nav = doc.querySelector(".nav");
    if (nav) nav.after(s, p);
    else doc.body.append(s, p);
    return p;
  }

  /** Under the header, its right edge on the button's (phones: the full width, set in sign-up.css). */
  function place(p: HTMLElement, trigger: HTMLElement): void {
    const nav = trigger.closest(".nav") ?? doc.querySelector(".nav");
    const below = (nav ?? trigger).getBoundingClientRect().bottom;
    const r = trigger.getBoundingClientRect();
    p.style.setProperty("--signup-top", `${Math.round(below + 8)}px`);
    p.style.setProperty("--signup-right", `${Math.max(12, Math.round(doc.documentElement.clientWidth - r.right))}px`);
    scrim?.style.setProperty("--signup-scrim-top", `${Math.round(below)}px`);
  }

  function open(trigger: HTMLElement): void {
    panel ??= build();
    const p = panel, s = scrim;
    win.clearTimeout(hideTimer);
    shown = true;
    opener = trigger;
    place(p, trigger);
    p.hidden = false;
    if (s) s.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-controls", p.id);
    const lit = () => { if (!shown) return; p.classList.add("is-open"); s?.classList.add("is-open"); };
    // two frames, so the closed state paints before it eases open
    if (reduced) lit();
    else win.requestAnimationFrame(() => win.requestAnimationFrame(lit));
    p.querySelector<HTMLElement>(".signup__go")?.focus({ preventScroll: true });
  }

  function close(returnFocus = false): void {
    // a second close while the first eases shut (focus moving out, then the click that moved it) does nothing, so it
    // can't leave a stray timer behind to hide a panel that a quick click has opened again
    if (!panel || !shown) return;
    const p = panel, s = scrim;
    shown = false;
    win.clearTimeout(hideTimer);
    p.classList.remove("is-open");
    s?.classList.remove("is-open");
    opener?.setAttribute("aria-expanded", "false");
    const hide = () => { p.hidden = true; if (s) s.hidden = true; };
    if (reduced) hide();
    else hideTimer = win.setTimeout(hide, HIDE_AFTER_MS);
    if (returnFocus && opener?.isConnected) opener.focus();
  }

  const isElement = (t: EventTarget | null): t is Element => Boolean(t && typeof (t as Element).closest === "function");

  doc.addEventListener("click", (e) => {
    const target = isElement(e.target) ? e.target : null;
    const trigger = target?.closest<HTMLElement>("[data-signup]");
    if (trigger) {
      // a new-tab or new-window click still follows the link
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (shown && opener === trigger) close();
      else open(trigger);
      return;
    }
    if (shown && panel && target && !panel.contains(target)) close();
  });
  // focus anywhere but the panel and its button closes it: Tab on past the last door, or Shift+Tab back past Sign Up
  doc.addEventListener("focusin", (e) => {
    if (!shown || !panel || !isElement(e.target)) return;
    if (panel.contains(e.target) || e.target === opener) return;
    close();
  });
  doc.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !shown || !panel) return;
    // focus goes back to Sign Up only from the chooser itself (or from nowhere); never pulled off another control
    const at = doc.activeElement;
    close(!at || at === doc.body || at === opener || panel.contains(at));
  });
  win.addEventListener("resize", () => {
    if (!shown || !panel) return;
    if (opener?.isConnected) place(panel, opener);
    else close();
  });
}
