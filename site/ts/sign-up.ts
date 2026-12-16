/**
 * sign-up.ts: the header's one button, Sign Up (Ben, Dec 15 2026). It opens a small panel under the button with two
 * doors, the chapter dashboard and the sponsor portal (sign-up-choices.ts), each with its own sign-in.
 *
 * The chooser itself lives in sign-up-chooser.ts, which takes the page's document and window as arguments so
 * scripts/test-site-pages.mjs can drive it in a small DOM. This entry adds its styles and mounts it on the real page.
 * vite.config.ts adds this module to every page whose header has a .nav__cta.
 */
import "../sign-up.css";
import { mountSignUp } from "./sign-up-chooser";

mountSignUp(document, window);
