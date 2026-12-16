/**
 * sign-up.ts: the header's one button, Sign Up (Ben, Dec 15 2026). It opens a small panel under the button with two
 * doors, the chapter dashboard and the sponsor portal (sign-up-choices.ts), each with its own sign-in.
 *
 * The button is a link to get-started.html, so without this script it still leads somewhere useful (and a modified
 * click still opens that page in a new tab). site-account.ts swaps the header's children for the visitor's account
 * once they are signed in, and puts clones back when they sign out, so everything here listens on the document,
 * never on the button itself. vite.config.ts adds this module to every page whose header has a .nav__cta.
 */
import "../sign-up.css";
import { SIGN_UP_CHOICES, type SignUpChoice } from "./sign-up-choices";

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

let panel: HTMLElement | null = null;
let opener: HTMLElement | null = null;
let hideTimer = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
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
  // focus leaving the panel (Tab past its last link) closes it, unless it went back to the button
  p.addEventListener("focusout", (e) => {
    const to = e.relatedTarget as Node | null;
    if (to && !p.contains(to) && to !== opener) close();
  });
  // right after the header, so Tab runs from the button into the doors and then on into the page (which closes it)
  const nav = document.querySelector(".nav");
  if (nav) nav.after(p);
  else document.body.append(p);
  return p;
}

/** Under the header, its right edge on the button's (phones: the full width, set in sign-up.css). */
function place(p: HTMLElement, trigger: HTMLElement): void {
  const nav = trigger.closest(".nav") ?? document.querySelector(".nav");
  const below = (nav ?? trigger).getBoundingClientRect().bottom;
  const r = trigger.getBoundingClientRect();
  p.style.setProperty("--signup-top", `${Math.round(below + 8)}px`);
  p.style.setProperty("--signup-right", `${Math.max(12, Math.round(document.documentElement.clientWidth - r.right))}px`);
}

function open(trigger: HTMLElement): void {
  panel ??= build();
  window.clearTimeout(hideTimer);
  opener = trigger;
  place(panel, trigger);
  panel.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-controls", panel.id);
  const p = panel;
  // two frames, so the closed state paints before it eases open
  if (REDUCED) p.classList.add("is-open");
  else requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("is-open")));
  p.querySelector<HTMLElement>(".signup__go")?.focus({ preventScroll: true });
}

function close(returnFocus = false): void {
  if (!panel || panel.hidden) return;
  const p = panel;
  p.classList.remove("is-open");
  opener?.setAttribute("aria-expanded", "false");
  if (REDUCED) p.hidden = true;
  else hideTimer = window.setTimeout(() => { p.hidden = true; }, 180);
  if (returnFocus && opener?.isConnected) opener.focus();
}

document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target : null;
  const trigger = target?.closest<HTMLElement>("[data-signup]");
  if (trigger) {
    // a new-tab or new-window click still follows the link
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (panel && !panel.hidden && opener === trigger) close();
    else open(trigger);
    return;
  }
  if (panel && !panel.hidden && target && !panel.contains(target)) close();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && panel && !panel.hidden) close(true);
});
window.addEventListener("resize", () => {
  if (!panel || panel.hidden) return;
  if (opener?.isConnected) place(panel, opener);
  else close();
});
