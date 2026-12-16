import { defineConfig, type Plugin } from "vite";

function shell(): Plugin {
  return {
    name: "shell",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const file = ctx.filename ?? "";
        const current = file.endsWith("timeline.html")
          ? "timeline"
          : file.endsWith("tracker.html")
            ? "tracker"
            : file.endsWith("methodology.html")
              ? "methodology"
              : file.endsWith("404.html")
                ? "missing"
                : "home";
        return html.replace("<!--SHELL_HEADER-->", header(current)).replace("<!--SHELL_FOOTER-->", footer());
      },
    },
  };
}

function navItem(href: string, id: string, current: string, label: string): string {
  const currentAttr = id === current ? ' aria-current="page"' : "";
  return `<a href="${href}"${currentAttr}>${label}</a>`;
}

function header(current: string): string {
  return `<header class="site-header">
      <a class="brand" href="index.html">
        <span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span>2,500 dots</span>
      </a>
      <nav aria-label="Pages">
        ${navItem("index.html", "home", current, "Home")}
        ${navItem("timeline.html", "timeline", current, "Timeline")}
        ${navItem("tracker.html", "tracker", current, "Tracker")}
        ${navItem("methodology.html", "methodology", current, "Methodology")}
      </nav>
    </header>`;
}

function footer(): string {
  return `<footer class="site-footer">
      <p>Original chart by <a href="https://x.com/damianplayer/status/2025234388137468387" rel="noopener noreferrer" target="_blank">Damian Player</a> (@damianplayer), 21 February 2026<span class="sr-only"> (opens in a new tab)</span>. Maintained by Benjamin Blyth of <a href="https://two-hills.co.uk" rel="noopener noreferrer" target="_blank">Two Hills</a><span class="sr-only"> (opens in a new tab)</span>.</p>
      <p>The December 2026 figures are estimates. Sources, the dot maths, and which numbers are reported rather than estimated are on the <a href="methodology.html">methodology page</a>.</p>
      <p>This site uses privacy-friendly, cookie-free analytics by <a href="https://plausible.io" rel="noopener noreferrer" target="_blank">Plausible</a><span class="sr-only"> (opens in a new tab)</span>.</p>
    </footer>`;
}

export default defineConfig({
  plugins: [shell()],
  build: {
    rollupOptions: {
      input: ["index.html", "timeline.html", "tracker.html", "methodology.html", "404.html"],
    },
  },
});
