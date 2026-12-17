/**
 * donate.ts: donate.html, one donation page with no account. The form posts by itself to the dashboard, which opens
 * Stripe's checkout; this file only makes the page say what will happen.
 *
 *   amount   the footage and the line over it follow the picked amount; a typed amount wins over a picked one, and
 *            picking one clears what was typed (the dashboard reads them the same way)
 *   method   card or bank shows its fee and the button; a check shows where to mail it instead
 *   cover    "Add $2.56, so ALL gets the whole $100"
 *   back     ?thanks=card|bank after paying, ?gift_error=<reason> when the dashboard sent the donor back
 *
 * Only the footage on screen plays; reduced motion keeps the stills.
 */
import "./page";
import { GIFT_MAX_CENTS, GIFT_MIN_CENTS, coverCents, feeCents, parseCents, usd, type OnlineMethod } from "./gift-fees";

/** The reasons /api/public/foundation-gift sends back, in words. */
export const GIFT_ERRORS: Record<string, string> = {
  amount: "Enter an amount of $1 or more, in dollars and cents.",
  too_large: "Online gifts stop at $50,000. For more, mail a check or talk with us.",
  busy: "Too many tries from your network in the last hour. Try again later, or mail a check.",
  unavailable: "Online gifts are off right now. You can still mail a check.",
  failed: "The payment page didn't open. Nothing was charged. Please try again.",
};

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <T extends HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const $$ = <T extends HTMLElement>(s: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(s));

function mountGive(form: HTMLFormElement): void {
  const custom = $<HTMLInputElement>("[data-gv-custom]", form)!;
  const error = $("[data-gv-error]", form)!;
  const radios = $$<HTMLInputElement>('input[name="amount"]', form);
  const methods = $$<HTMLInputElement>('input[name="method"]', form);
  const cover = $<HTMLInputElement>('input[name="cover"]', form)!;
  const say = (words: string | null) => { error.hidden = !words; error.textContent = words ?? ""; };

  const giftCents = () => (custom.value.trim() ? parseCents(custom.value) : Number(radios.find((r) => r.checked)?.value ?? Number.NaN) * 100);

  let playing: HTMLVideoElement | null = null;
  const clips = $$<HTMLVideoElement>("[data-gv-clip]");
  const play = () => { if (playing && !REDUCED && !document.hidden) void playing.play().catch(() => {}); };
  document.addEventListener("visibilitychange", () => (document.hidden ? playing?.pause() : play()));

  /** The footage and its line: the picked amount's own, or the biggest one a typed amount reaches. */
  const show = (cents: number) => {
    const typed = Boolean(custom.value.trim());
    const steps = radios.map((r) => Number(r.value));
    const step = [...steps].reverse().find((s) => s * 100 <= cents) ?? steps[0];
    for (const c of clips) {
      const on = Number(c.dataset.gvClip) === step;
      c.classList.toggle("is-on", on);
      if (on && playing !== c) { playing?.pause(); playing = c; play(); }
    }
    const key = typed && !steps.includes(cents / 100) ? "other" : String(step);
    for (const c of $$("[data-gv-cap]")) { const on = c.dataset.gvCap === key; c.hidden = !on; c.classList.toggle("is-on", on); }
    const other = $("[data-gv-other]");
    if (other) other.textContent = Number.isFinite(cents) ? usd(cents) : "Any amount";
  };

  const sync = () => {
    const gift = giftCents();
    const ok = Number.isFinite(gift) && gift >= GIFT_MIN_CENTS && gift <= GIFT_MAX_CENTS;
    const method = methods.find((m) => m.checked)?.value ?? "card";
    const check = method === "check";
    const online: OnlineMethod = method === "bank" ? "bank" : "card";
    form.classList.toggle("is-typed", Boolean(custom.value.trim()));
    $("[data-gv-online]", form)!.hidden = check;
    $("[data-gv-check]", form)!.hidden = !check;
    for (const m of ["card", "bank"] as const) {
      const el = $(`[data-gv-fee="${m}"]`, form)!;
      const paid = ok ? gift + (cover.checked ? coverCents(m, gift) : 0) : 0;
      el.textContent = ok ? `${m === "card" ? "≈ " : ""}${usd(feeCents(m, paid))} fee` : m === "card" ? "2.2% + 30¢ fee" : "0.8% + $1.50 fee";
    }
    const add = ok ? coverCents(online, gift) : 0;
    $("[data-gv-cover]", form)!.textContent = ok ? `Add ${usd(add)}, so ALL gets the whole ${usd(gift)}` : "Add the payment fee, so ALL gets your whole gift";
    $("[data-gv-go]", form)!.textContent = ok ? `Give ${usd(gift + (cover.checked ? add : 0))}` : "Continue to Give";
    show(gift);
  };

  radios.forEach((r) => r.addEventListener("change", () => { custom.value = ""; say(null); sync(); }));
  // A picked amount that is clicked again after typing fires no change event.
  radios.forEach((r) => r.addEventListener("click", () => { if (custom.value) { custom.value = ""; say(null); sync(); } }));
  custom.addEventListener("input", () => { say(null); sync(); });
  [...methods, cover].forEach((el) => el.addEventListener("change", sync));

  form.addEventListener("submit", (e) => {
    const gift = giftCents();
    const reason = !Number.isFinite(gift) || gift < GIFT_MIN_CENTS ? "amount" : gift > GIFT_MAX_CENTS ? "too_large" : null;
    // Enter in the amount field with Check picked: there is nothing to send.
    const check = methods.some((m) => m.checked && m.value === "check");
    if (!reason && !check) return;
    e.preventDefault();
    if (reason) { say(GIFT_ERRORS[reason]); custom.focus(); }
  });

  const copy = $<HTMLButtonElement>("[data-gv-copy]", form)!;
  copy.addEventListener("click", async () => {
    const text = `ALL Applied AI Network Foundation\n${$("[data-gv-addr]", form)!.innerText.replace(/ /g, " ")}`;
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.textContent = "Select the address above to copy it"; }
    setTimeout(() => (copy.textContent = "Copy the Address"), 2400);
  });

  const asked = new URLSearchParams(location.search).get("gift_error");
  if (asked) say(GIFT_ERRORS[asked] ?? GIFT_ERRORS.failed);
  sync();
  // Back from Stripe with the Back button: the browser restores the fields after this ran.
  addEventListener("pageshow", sync);
}

function showThanks(method: string): void {
  const box = $("[data-gv-thanks]"), form = $("[data-gv-form]");
  if (!box || !form) return;
  const bank = method === "bank";
  form.hidden = true;
  box.hidden = false;
  $("[data-gv-thanks-bank]", box)!.hidden = !bank;
  $("[data-gv-thanks-card]", box)!.hidden = bank;
  document.querySelector(".gv")?.classList.add("is-thanks");
  document.title = "Thank you · ALL Applied AI Network";
  box.focus({ preventScroll: true });
}

const form = document.querySelector<HTMLFormElement>("[data-gv-form]");
if (form) mountGive(form);
const thanks = new URLSearchParams(location.search).get("thanks");
if (thanks === "card" || thanks === "bank") showThanks(thanks);
