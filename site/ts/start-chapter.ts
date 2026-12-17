/**
 * start-chapter.ts: where every Start a Chapter button on the site goes (Ben, Dec 16: "straight to the chapter
 * creation / account creation flow on the dashboard", not the older start-a-chapter.html page, which stays live).
 *
 * The dashboard's self-serve entry is /sign-up?role=officer (aain-api, src/app/(auth)/sign-up): a new visitor
 * creates an account and lands in /me/start-chapter, the walkthrough that names the chapter and makes it; someone
 * who already has an account switches to /sign-in?role=officer from the same screen and lands there too. The HTML
 * pages write the same address out in full (they can't import this); scripts/test-site-pages.mjs holds every
 * Start a Chapter link on the site to it.
 */
export const START_A_CHAPTER = "https://dashboard.all-ai-network.org/sign-up?role=officer";
