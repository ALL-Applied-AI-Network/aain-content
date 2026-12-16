/**
 * The header's one button, Sign Up (Ben, Dec 15 2026), opens a chooser with two doors. Each door carries its own
 * "Already have an account? Sign in", so a returning visitor signs in on the side they belong to.
 *
 * Pure data, so scripts/test-site-round4.mjs can check every destination without a browser.
 */
export type SignUpChoice = {
  key: "chapter" | "sponsor";
  /** who the door is for, in the visitor's own words */
  who: string;
  /** where it leads */
  where: string;
  /** the app's own mark, from the round 4 brand set (public/brand) */
  mark: string;
  signUp: string;
  signIn: string;
};

export const SIGN_UP_CHOICES: readonly SignUpChoice[] = [
  {
    key: "chapter",
    who: "I’m a student or chapter officer",
    where: "Chapter Dashboard",
    mark: "./public/brand/chapter-mark.svg",
    signUp: "https://dashboard.all-ai-network.org/sign-up",
    signIn: "https://dashboard.all-ai-network.org/sign-in",
  },
  {
    key: "sponsor",
    who: "I’m with a company or organization",
    where: "Sponsor Portal",
    mark: "./public/brand/portal-cube.svg",
    signUp: "https://sponsors.all-ai-network.org/sign-up",
    signIn: "https://sponsors.all-ai-network.org/sign-in",
  },
];
