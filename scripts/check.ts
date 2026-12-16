import { readFileSync } from "node:fs";
import { loadData } from "../src/lib/data.ts";
import { allocate, blendDots, split, sumDots } from "../src/lib/figures.ts";
import { fmtPeopleShare, fmtRange, formatMonthGap, monthsStrictlyBetween } from "../src/lib/format.ts";
import { resolveMonth } from "../src/lib/resolve.ts";
import { CATEGORY_ORDER } from "../src/lib/types.ts";

const errors: string[] = [];
const fail = (message: string) => errors.push(message);

const loaded = loadData();
if (!loaded.ok) {
  for (const error of loaded.errors) fail(error);
  report();
}

if (loaded.ok) {
  const february = loaded.monthsFile.months.find((month) => month.id === "2026-02");
  const december = loaded.monthsFile.months.find((month) => month.id === "2026-12");
  if (!february || !december) fail("February 2026 and December 2026 must both stay in the file.");

  if (february?.dots) {
    const expected = { never: 2100, free: 392, paid: 7, coding: 1 };
    for (const id of CATEGORY_ORDER) {
      if (february.dots[id] !== expected[id]) fail(`February ${id} dots changed.`);
    }
    if (sumDots(february.dots) !== 2500) fail("February dots must total 2,500.");
  }

  if (december?.scenarios) {
    const population = 8332.638403;
    if (december.populationMillions !== population) fail("December population must stay 8332.638403 million.");
    const expectScenario = {
      low: { users: 2800, paid: 110, coding: 30, dots: { never: 1660, free: 798, paid: 33, coding: 9 } },
      central: { users: 3200, paid: 150, coding: 40, dots: { never: 1540, free: 903, paid: 45, coding: 12 } },
      high: { users: 3500, paid: 190, coding: 55, dots: { never: 1450, free: 977, paid: 57, coding: 16 } },
    };
    for (const name of ["low", "central", "high"] as const) {
      const scenario = december.scenarios[name];
      const expect = expectScenario[name];
      if (scenario.users !== expect.users || scenario.paid !== expect.paid || scenario.coding !== expect.coding) {
        fail(`December ${name} scenario inputs changed.`);
      }
      const people = split(scenario, population);
      const dots = allocate(people, population, 2500);
      for (const id of CATEGORY_ORDER) {
        if (dots[id] !== expect.dots[id]) fail(`December ${name} ${id} dots are ${dots[id]}, expected ${expect.dots[id]}.`);
      }
    }
    const central = resolveMonth(december, "central", 2500);
    const labels = {
      never: "~5.1B (62%)",
      free: "~3.0B (36%)",
      paid: "~150M (1.8%)",
      coding: "~40M (0.48%)",
    };
    for (const id of CATEGORY_ORDER) {
      const formatted = fmtPeopleShare(central.people![id], population);
      if (formatted !== labels[id]) fail(`December central label for ${id} is ${formatted}, expected ${labels[id]}.`);
    }
    const ranges = {
      never: "4.8–5.5B",
      free: "2.7–3.3B",
      paid: "110–190M",
      coding: "30–55M",
    };
    const low = split(december.scenarios.low, population);
    const high = split(december.scenarios.high, population);
    const mid = split(december.scenarios.central, population);
    const span = (id: (typeof CATEGORY_ORDER)[number]) =>
      fmtRange(Math.min(low[id], mid[id], high[id]), Math.max(low[id], mid[id], high[id]));
    for (const id of CATEGORY_ORDER) {
      if (span(id) !== ranges[id]) fail(`December range for ${id} is ${span(id)}, expected ${ranges[id]}.`);
    }
  }

  if (february?.dots && december) {
    const centralDots = resolveMonth(december, "central", 2500).dots;
    const start = blendDots(february.dots, centralDots, 0);
    const end = blendDots(february.dots, centralDots, 1);
    for (const id of CATEGORY_ORDER) {
      if (start[id] !== february.dots[id]) fail("Blend at the February end does not match February.");
      if (end[id] !== centralDots[id]) fail("Blend at the December end does not match December.");
    }
    const gap = monthsStrictlyBetween("2026-02", "2026-12");
    if (gap.length !== 9 || formatMonthGap(gap) !== "Mar–Nov 2026") {
      fail(`Expected a Mar–Nov 2026 gap, got ${formatMonthGap(gap)} (${gap.length}).`);
    }
  }

  const page = readFileSync(new URL("../methodology.html", import.meta.url), "utf8");
  const urls = [...page.matchAll(/href="(https:[^"]+)"/g)].map((match) => match[1]);
  const sourceUrls = loaded.sources.map((source) => source.url);
  for (const url of sourceUrls) {
    if (!urls.includes(url)) fail(`Methodology page is missing ${url}`);
  }
  for (const url of urls) {
    if (
      !sourceUrls.includes(url) &&
      !url.startsWith("https://x.com/damianplayer/status/2025234388137468387") &&
      !url.startsWith("https://2500dots.com")
    ) {
      fail(`Methodology page links to ${url}, which is not in data/sources.json.`);
    }
  }
  const canonicals: Record<string, string> = {
    "../index.html": "https://2500dots.com/",
    "../timeline.html": "https://2500dots.com/timeline.html",
    "../tracker.html": "https://2500dots.com/tracker.html",
    "../methodology.html": "https://2500dots.com/methodology.html",
  };
  for (const [file, url] of Object.entries(canonicals)) {
    const html = readFileSync(new URL(file, import.meta.url), "utf8");
    if (!html.includes(`<link rel="canonical" href="${url}" />`)) fail(`${file} canonical must be ${url}`);
    if (!html.includes(`<meta property="og:url" content="${url}" />`)) fail(`${file} og:url must be ${url}`);
    if (!html.includes('content="https://2500dots.com/og.png"')) fail(`${file} is missing the 2500dots.com share image.`);
  }
  const netlify = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8");
  if (!netlify.includes('command = "npm run build"') || !netlify.includes('publish = "dist"')) {
    fail("netlify.toml must build with npm run build and publish dist.");
  }
  if (netlify.includes("/index.html") && netlify.includes("status = 200")) {
    fail("netlify.toml must not rewrite every path to index.html. The pages are separate files.");
  }
  for (const phrase of [
    "3.33 million",
    "one colour per person",
    "My estimate",
    "1.9 billion",
    "DataReportal",
    "Damian Player",
    "weekly",
    "2,100",
    "1,540",
  ]) {
    if (!page.includes(phrase)) fail(`Methodology page is missing “${phrase}”.`);
  }

  const colors = {
    never: "#D4D1CC",
    free: "#7ABE8F",
    paid: "#E1B73B",
    coding: "#CF5052",
  };
  for (const category of loaded.monthsFile.categories) {
    if (category.color.toUpperCase() !== colors[category.id]) {
      fail(`Category ${category.id} colour drifted from the original chart sample.`);
    }
  }
}

report();

function report() {
  if (errors.length === 0) {
    console.log("Figures, sources and gap check passed.");
    return;
  }
  for (const error of errors) console.error(error);
  process.exit(1);
}
