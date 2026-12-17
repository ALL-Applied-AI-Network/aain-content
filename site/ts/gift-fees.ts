/**
 * gift-fees.ts: what Stripe takes from a gift, for the words on donate.html. The same rates and the same sums as the
 * dashboard's src/lib/donation-fees.ts, which works out what is really charged; a rate that is off here makes the
 * page a little wrong, never the charge. Change both together.
 *
 * No DOM and no imports, so scripts/test-site-pages.mjs checks it without a browser.
 */
export type OnlineMethod = "card" | "bank";

export const CARD_FEE = { pct: 0.022, fixedCents: 30 } as const;
export const BANK_FEE = { pct: 0.008, capCents: 500, verifyCents: 150 } as const;
export const GIFT_MIN_CENTS = 100;
export const GIFT_MAX_CENTS = 5_000_000;

/** Stripe's fee on a payment of `cents`. */
export function feeCents(method: OnlineMethod, cents: number): number {
  if (!(cents > 0)) return 0;
  return method === "bank"
    ? Math.min(Math.round(cents * BANK_FEE.pct), BANK_FEE.capCents) + BANK_FEE.verifyCents
    : Math.round(cents * CARD_FEE.pct) + CARD_FEE.fixedCents;
}

/** The least to add to a gift so that the whole gift is left after the fee on the whole payment. */
export function coverCents(method: OnlineMethod, gift: number): number {
  if (!(gift > 0)) return 0;
  let add = feeCents(method, gift);
  while (gift + add - feeCents(method, gift + add) < gift) add++;
  while (add > 0 && gift + add - 1 - feeCents(method, gift + add - 1) >= gift) add--;
  return add;
}

/** "$250", "250", "1,000.50" to cents; anything else is NaN (the dashboard's parseAmountCents). */
export function parseCents(raw: string): number {
  const s = raw.replace(/[$,\s]/g, "");
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : Number.NaN;
}

/** "$100", or "$3.20" when there are cents. */
export function usd(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
}
