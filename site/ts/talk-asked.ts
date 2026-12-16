/**
 * talk-asked.ts: on talk.html, a topic named in the address (?topic=states, from a button elsewhere on the site) leads
 * the list of topic cards. The list runs twelve cards tall in its readers' order, so on a wide screen the later topics
 * (Work with your state, List your compute) sat under the fold with nothing chosen in sight. Moving the card itself,
 * not just its look, keeps the arrow keys' order the same as what the visitor sees. Phones already scroll their
 * sideways strip to the chosen card; with it first, the strip simply starts on it.
 *
 * "Something else" (general) is the page's default and stays last, and a card that is already first stays put.
 * talk.css spaces the cards by their reader group (data-g), so the moved card gets the same gap after it.
 *
 * The list comes in as an argument, so scripts/test-site-pages.mjs can check this in a small DOM without a browser.
 */
export function leadWithAsked(list: Element | null, asked: string | null): boolean {
  if (!list || !asked || asked === "general") return false;
  const input = Array.from(list.querySelectorAll<HTMLInputElement>('input[name="topic"]')).find((r) => r.value === asked);
  const card = input?.closest(".tk-topic");
  if (!card || card.parentElement !== list || list.firstElementChild === card) return false;
  list.prepend(card);
  list.setAttribute("data-asked", asked);
  return true;
}
