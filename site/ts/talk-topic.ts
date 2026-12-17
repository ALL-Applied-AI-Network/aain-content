/**
 * talk-topic.ts: the Talk page's topics, and which one the address picks. Every contact button on the site lands on
 * talk.html?topic=<topic>; the page's "Let's talk about" dropdown opens on that topic (Ben, Dec 16: the meeting's
 * intent is a dropdown, not a column of cards). An address with no topic, or one this list doesn't know, opens on
 * "something else" (general).
 *
 * No DOM here, so scripts/test-site-pages.mjs can check it without a browser.
 */
export const TOPICS = ["chapter", "lab", "project", "hire", "nonprofit", "intro", "speak", "support", "region", "states", "compute", "general"] as const;
export type Topic = (typeof TOPICS)[number];

export const isTopic = (v: unknown): v is Topic => typeof v === "string" && (TOPICS as readonly string[]).includes(v);

/** The topic a query string names (?topic=lab, or a whole address), or general. */
export function topicFrom(search: string): Topic {
  const q = (search.includes("?") ? search.slice(search.indexOf("?")) : search).split("#")[0];
  const asked = new URLSearchParams(q).get("topic")?.trim().toLowerCase() ?? null;
  return isTopic(asked) ? asked : "general";
}
