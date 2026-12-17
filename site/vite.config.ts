import { defineConfig } from "vite";
import { resolve, dirname } from "path";
import { cpSync, createReadStream, existsSync, readFileSync, statSync } from "fs";
import { fileURLToPath } from "url";
import { marked } from "marked";
import { extname } from "path";

const MIME_TYPES: Record<string, string> = {
  ".json": "application/json",
  ".md": "text/markdown",
  ".yaml": "text/yaml",
  ".yml": "text/yaml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".txt": "text/plain",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const contentRoot = resolve(__dirname, "..");
/** Where the build writes (build.outDir, resolved); copy-content-build copies the content beside it. */
let contentOutDir = resolve(contentRoot, "dist");

export default defineConfig({
  root: resolve(__dirname),
  base: "./",
  build: {
    outDir: resolve(contentRoot, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        tree: resolve(__dirname, "tree.html"),
        article: resolve(__dirname, "article.html"),
        startAChapter: resolve(__dirname, "start-a-chapter.html"),
        // Redirect stub — keeps decks, QR codes and inbound links alive.
        toolkit: resolve(__dirname, "toolkit.html"),
        about: resolve(__dirname, "about.html"),
        overview: resolve(__dirname, "overview.html"),
        playbooks: resolve(__dirname, "playbooks.html"),
        playbook: resolve(__dirname, "playbook.html"),
        impact: resolve(__dirname, "impact.html"),
        getStarted: resolve(__dirname, "get-started.html"),
        signIn: resolve(__dirname, "sign-in.html"),
        // Required by Google and LinkedIn before either will issue OAuth
        // credentials — both demand a reachable privacy policy URL.
        privacy: resolve(__dirname, "privacy.html"),
        // One page per reader (Dec 2026): why, how, what, and how to reach us.
        students: resolve(__dirname, "students.html"),
        schools: resolve(__dirname, "schools.html"),
        companies: resolve(__dirname, "companies.html"),
        supporters: resolve(__dirname, "supporters.html"),
        // For governors and state leaders: the state leaders kit as a page (Dec 2026).
        states: resolve(__dirname, "states.html"),
        // "Talk with us": every contact button on the site lands here with ?topic=, a note to ALL's inbox and a
        // time to talk (ts/talk.ts).
        talk: resolve(__dirname, "talk.html"),
        // One donation page, no account: posts to the dashboard, which opens Stripe's checkout (ts/donate.ts).
        donate: resolve(__dirname, "donate.html"),
        // The rest of the legal set (privacy model of 2026-10-12). All are
        // generated from the reviewed Markdown by
        // scripts/build-legal-pages.mjs; edit the Markdown, not the HTML.
        // The dashboard and sponsor site link /terms, /privacy and
        // /partner-terms by those exact paths.
        terms: resolve(__dirname, "terms.html"),
        cookies: resolve(__dirname, "cookies.html"),
        partnerTerms: resolve(__dirname, "partner-terms.html"),
        talentTerms: resolve(__dirname, "talent-terms.html"),
        sponsorTerms: resolve(__dirname, "sponsor-terms.html"),
        dpa: resolve(__dirname, "dpa.html"),
        subprocessors: resolve(__dirname, "subprocessors.html"),
        security: resolve(__dirname, "security.html"),
        accessibility: resolve(__dirname, "accessibility.html"),
        eventCodeOfConduct: resolve(__dirname, "event-code-of-conduct.html"),
        // Redirect stubs: the documents' own older addresses.
        talentDataAgreement: resolve(__dirname, "talent-data-agreement.html"),
        sponsorDonorTerms: resolve(__dirname, "sponsor-donor-terms.html"),
        // /product.html was consolidated into the home page (May 2026).
        // The product.css stylesheet stays — it carries the feature-row
        // visual-mock styles now used inline on index.html.
      },
    },
  },
  plugins: [
    // One session-aware navigation implementation for every public page: the signed-in account (site-account.ts)
    // and, for everyone else, the header's Sign Up chooser (sign-up.ts).
    {
      name: "site-account-navigation",
      transformIndexHtml: {
        order: "pre" as const,
        handler(html: string) {
          if (!html.includes('class="nav__cta"')) return html;
          return html.replace(
            "</body>",
            '<script type="module" src="./ts/site-account.ts"></script><script type="module" src="./ts/sign-up.ts"></script></body>',
          );
        },
      },
    },
    // Inline the Getting Started guide into /start-a-chapter at build
    // time. The markdown in content/playbooks/getting-started/index.md is
    // the single source of truth for how to run a chapter — the public
    // page renders it, the dashboard fetches the same file, and nothing
    // restates it. Build-time, not runtime: the page must be static HTML
    // so it is indexable, previewable, and has nothing to fail at load.
    {
      name: "inline-getting-started",
      transformIndexHtml: {
        order: "pre" as const,
        handler(html: string, ctx: { filename?: string }) {
          if (!html.includes("<!-- GS_BODY -->")) return html;
          const md = readFileSync(
            resolve(contentRoot, "playbooks/getting-started/index.md"),
            "utf-8",
          );
          let out = marked.parse(md, { async: false }) as string;
          // marked v12 stopped emitting heading ids, and the guide's own
          // anchors plus the nav's #the-guide depend on them.
          const seen = new Map<string, number>();
          out = out.replace(
            /<(h[23])>([\s\S]*?)<\/\1>/g,
            (_m: string, tag: string, inner: string) => {
              const text = inner.replace(/<[^>]+>/g, "");
              let slug = text
                .toLowerCase()
                .replace(/[^\w\s-]/g, "")
                .trim()
                .replace(/\s+/g, "-");
              const n = seen.get(slug) ?? 0;
              seen.set(slug, n + 1);
              if (n) slug = `${slug}-${n}`;
              return `<${tag} id="${slug}">${inner}</${tag}>`;
            },
          );
          // The rendered markdown carries its own H1; the page already has
          // a hero, so drop it rather than shipping two titles.
          out = out.replace(/<h1[^>]*>[\s\S]*?<\/h1>/, "");
          // Only the Quick guide goes on /start-a-chapter. The full guide is
          // ~2,900 words, which buries the page's own timeline and is not
          // what anyone reads while deciding whether to start a chapter.
          // Single source of truth is preserved: this is still generated from
          // the same markdown, and the rest is one click away.
          // Stop at "Where to go next" — everything after it in the Quick
          // guide is MAIC backstory, which belongs on the full playbook page,
          // not on the page someone reads while deciding to start a chapter.
          let cut = -1;
          const nav = out.indexOf("Where to go next");
          if (nav > -1) {
            const endP = out.indexOf("</p>", nav);
            if (endP > -1) cut = endP + 4;
          }
          if (cut === -1) cut = out.search(/<h2[^>]*id="week-1"/);
          if (cut > -1) {
            out =
              out.slice(0, cut) +
              '<p class="playbook-more">' +
              '<a href="./playbook.html?path=playbooks/getting-started/index.md">' +
              'Read the full Getting Started playbook &rarr;</a></p>';
          }
          if (ctx.filename && !ctx.filename.includes("start-a-chapter")) {
            return html;
          }
          return html.replace("<!-- GS_BODY -->", out);
        },
      },
    },
    // In dev: serve content files (tree.json, manifest.json, learning/, etc.) from the repo root
    {
      name: "serve-content-dev",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (!req.url) return next();

          // Clean the URL (strip query params)
          const cleanUrl = req.url.split("?")[0];

          // Try to serve from content root (parent directory)
          const filePath = resolve(contentRoot, cleanUrl.replace(/^\//, ""));

          try {
            if (existsSync(filePath) && statSync(filePath).isFile()) {
              const mimeType = MIME_TYPES[extname(filePath)] || "application/octet-stream";
              res.setHeader("Content-Type", mimeType);
              res.setHeader("Access-Control-Allow-Origin", "*");
              res.setHeader("Accept-Ranges", "bytes");
              // Byte ranges, as GitHub Pages serves them. Without these a
              // browser cannot seek a film into a part it has not downloaded
              // yet, so every chromeless film on the site (and its chapter
              // jumps) would misbehave locally while working in production.
              const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ""));
              if (range) {
                const size = statSync(filePath).size;
                let start = range[1] === "" ? size - Number(range[2]) : Number(range[1]);
                let end = range[1] !== "" && range[2] !== "" ? Number(range[2]) : size - 1;
                start = Math.max(0, start);
                end = Math.min(end, size - 1);
                if (start > end || start >= size) {
                  res.statusCode = 416;
                  res.setHeader("Content-Range", `bytes */${size}`);
                  res.end();
                  return;
                }
                res.statusCode = 206;
                res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
                res.setHeader("Content-Length", String(end - start + 1));
                createReadStream(filePath, { start, end }).pipe(res);
                return;
              }
              res.end(readFileSync(filePath));
              return;
            }
          } catch {
            // Fall through to next middleware
          }

          next();
        });
      },
    },
    // At build: copy content files into dist/
    {
      name: "copy-content-build",
      // builds only: Vite also calls closeBundle when a dev server stops, which would copy the whole content tree
      apply: "build" as const,
      // the content goes wherever the build went, so `vite build --outDir <dir>` makes a whole site there too
      configResolved(config) {
        contentOutDir = resolve(config.root, config.build.outDir);
      },
      closeBundle() {
        const dist = contentOutDir;

        // Copy content directories
        const dirs = ["learning", "playbooks", "workshops"];
        for (const dir of dirs) {
          const src = resolve(contentRoot, dir);
          if (existsSync(src)) {
            cpSync(src, resolve(dist, dir), { recursive: true });
          }
        }

        // Copy public/ directory (logo, images, etc.)
        const publicDir = resolve(contentRoot, "public");
        if (existsSync(publicDir)) {
          cpSync(publicDir, resolve(dist, "public"), { recursive: true });
        }

        // Copy generated JSON files
        for (const file of ["tree.json", "manifest.json"]) {
          const src = resolve(contentRoot, file);
          if (existsSync(src)) {
            cpSync(src, resolve(dist, file));
          }
        }

        // Copy CNAME for GitHub Pages custom domain, plus the crawl files.
        // robots.txt / sitemap.xml must sit at the domain root to count —
        // Ad Grants ads need their landing pages crawlable. favicon.ico goes
        // there too: browsers and crawlers ask for /favicon.ico on their own.
        for (const file of ["CNAME", "robots.txt", "sitemap.xml", "favicon.ico"]) {
          const src = resolve(contentRoot, "public", file);
          if (existsSync(src)) {
            cpSync(src, resolve(dist, file));
          }
        }
      },
    },
  ],
});
