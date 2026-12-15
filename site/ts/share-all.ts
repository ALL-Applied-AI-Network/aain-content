/**
 * share-all.ts: the home hero's Share ALL button, for anyone passing ALL on (a board member after a meeting,
 * say). On a phone it opens the phone's own share sheet; elsewhere it copies a short note and the site's link,
 * ready to paste into an email or a message. The person who opens the link picks what they want to do on the
 * home page itself, so one link fits everyone.
 */
const URL = "https://all-ai-network.org/";
const TITLE = "ALL Applied AI Network";
const NOTE =
  "I wanted to introduce you to ALL Applied AI Network. It's a nonprofit where university students build " +
  "working AI on real problems from employers, and those employers often hire them. Take a look and pick what fits you:";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers, or no clipboard permission: a hidden textarea and execCommand
    const t = document.createElement("textarea");
    t.value = text;
    t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

export function mountShareAll(): void {
  const useSheet = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  document.querySelectorAll<HTMLButtonElement>("[data-share-all]").forEach((b) => {
    const label = b.querySelector<HTMLElement>("[data-share-all-t]");
    const was = label?.textContent ?? "Share ALL";
    let timer = 0;
    const done = (words: string) => {
      b.classList.add("is-done");
      if (label) label.textContent = words;
      clearTimeout(timer);
      timer = window.setTimeout(() => { b.classList.remove("is-done"); if (label) label.textContent = was; }, 2800);
    };
    b.addEventListener("click", async () => {
      if (useSheet) {
        try { await navigator.share({ title: TITLE, text: NOTE, url: URL }); done("Thanks for sharing!"); return; }
        catch (err) { if ((err as DOMException)?.name === "AbortError") return; }
      }
      if (await copy(`${NOTE}\n\n${URL}`)) done("Copied a note + the link");
    });
  });
}
