import "./styles.css";
import { drawDetailShares, drawStackedShares, type ShareSegment } from "./lib/chart.ts";
import { loadData } from "./lib/data.ts";
import { externalLink, h } from "./lib/dom.ts";
import { sharesFromDots, sharesFromPeople } from "./lib/figures.ts";
import {
  dotPhrase,
  fmtPercent,
  formatISODate,
  formatMonthGap,
  monthsStrictlyBetween,
  scenarioWord,
} from "./lib/format.ts";
import { buildPoster, describeResolved, paintPoster } from "./lib/poster.ts";
import { rangeLabels, resolveMonth } from "./lib/resolve.ts";
import {
  BASIS_LABEL,
  CATEGORY_ORDER,
  type Category,
  type MonthEntry,
  type ResolvedMonth,
  type ScenarioName,
} from "./lib/types.ts";

const data = loadData();
const root = document.querySelector<HTMLElement>("#tracker");

if (!data.ok) {
  root?.replaceChildren(h("div", { class: "callout" }, [h("p", {}, [data.errors.join(" ")])]));
} else {
  const months = data.monthsFile.months;
  const categories = data.monthsFile.categories;
  const dotTotal = data.monthsFile.dotTotal;
  const inputs = [...document.querySelectorAll<HTMLInputElement>('input[name="scenario"]')];
  const hasScenarios = months.some((month) => month.scenarios);
  if (!hasScenarios) document.querySelector("#scenario-control")?.setAttribute("hidden", "");

  const render = () => {
    const scenario = selectedScenario(inputs);
    const resolved = months.map((month) => resolveMonth(month, scenario, dotTotal));
    renderMultiples(resolved, categories, scenario);
    renderShares(resolved, categories, dotTotal, scenario);
    renderTable(resolved, categories, data.sourcesById, scenario);
  };
  for (const input of inputs) input.addEventListener("change", render);
  render();
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(render, 120);
  });
}

function selectedScenario(inputs: HTMLInputElement[]): ScenarioName {
  const value = inputs.find((input) => input.checked)?.value;
  return value === "low" || value === "central" || value === "high" ? value : "central";
}

function renderMultiples(resolvedMonths: ResolvedMonth[], categories: Category[], scenario: ScenarioName) {
  const host = document.querySelector("#multiples");
  if (!host) return;
  host.replaceChildren();
  resolvedMonths.forEach((resolved, index) => {
    if (index > 0) {
      const missing = monthsStrictlyBetween(resolvedMonths[index - 1].month.id, resolved.month.id);
      if (missing.length > 0) host.append(gapCard(formatMonthGap(missing)));
    }
    host.append(multipleCard(resolved, categories, scenario));
  });
}

function gapCard(label: string): HTMLElement {
  return h("article", { class: "gap-card" }, [
    h("p", { class: "kicker" }, ["No estimate"]),
    h("h2", {}, [label]),
    h("p", {}, ["These months are not in the data file. They are not filled in, and they are not interpolated."]),
  ]);
}

function multipleCard(resolved: ResolvedMonth, categories: Category[], scenario: ScenarioName): HTMLElement {
  const month = resolved.month;
  const card = h("article", { class: `multiple basis-${month.basis}` });
  const badge = h("p", { class: `badge badge-${month.basis}` }, [BASIS_LABEL[month.basis]]);
  const heading = h("h2", {}, [month.label]);
  const meta = h("p", { class: "multiple-meta" }, [
    `${formatISODate(month.date)} · ${month.populationLabel} · ${month.perDotLabel} per dot`,
  ]);
  if (month.scenarios && scenario) {
    meta.append(document.createTextNode(` · ${scenarioWord(scenario)}`));
  }
  const poster = buildPoster(false);
  paintPoster(poster, resolved, categories, describeResolved(resolved, categories));
  poster.legend.remove();
  card.append(badge, heading, meta, poster.root, h("p", {}, [month.note]));
  if (month.basis === "interpolated") {
    card.append(h("p", { class: "interpolated-flag" }, ["Interpolated. This is not a reported month."]));
  }
  return card;
}

function renderShares(
  resolvedMonths: ResolvedMonth[],
  categories: Category[],
  dotTotal: number,
  scenario: ScenarioName,
) {
  const stackedHost = document.querySelector("#stacked");
  const detailHost = document.querySelector("#detail");
  if (!stackedHost || !detailHost) return;
  const segments = shareSegments(resolvedMonths, dotTotal);
  const stackedScroll = h("div", { class: "chart-scroll" });
  const detailScroll = h("div", { class: "chart-scroll" });
  const stacked = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  stacked.classList.add("share-chart");
  const detail = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  detail.classList.add("share-chart");
  stackedScroll.append(stacked);
  detailScroll.append(detail);
  const key = h("ul", { class: "share-key" });
  for (const segment of segments) {
    if (segment.type === "gap") {
      key.append(h("li", {}, [`${segment.label}: no estimate. Not interpolated.`]));
    } else {
      key.append(h("li", {}, [`${segment.point.label}: ${segment.point.detail}`]));
    }
  }
  stackedHost.replaceChildren(stackedScroll, key);
  detailHost.replaceChildren(detailScroll);
  const width = Math.max(stackedScroll.clientWidth, detailScroll.clientWidth, 280);
  const summary = segments
    .filter((segment): segment is Extract<ShareSegment, { type: "bar" }> => segment.type === "bar")
    .map((segment) => `${segment.point.label}: ${segment.point.detail}`)
    .join(". ");
  const gap = segments.find((segment) => segment.type === "gap");
  const gapText = gap && gap.type === "gap" ? ` Gap with no estimate: ${gap.label}.` : "";
  drawStackedShares(
    stacked,
    segments,
    categories,
    `Share of the population. ${summary}.${gapText} Paying and coding are the thin slices at the top.`,
    width,
  );
  const paid = categories.find((category) => category.id === "paid");
  const coding = categories.find((category) => category.id === "coding");
  if (paid && coding) {
    drawDetailShares(
      detail,
      segments,
      paid,
      coding,
      `Paying and coding only, on their own scale, ${scenarioWord(scenario)}. ${summary}.${gapText}`,
      width,
    );
  }
}

function shareSegments(resolvedMonths: ResolvedMonth[], dotTotal: number): ShareSegment[] {
  const segments: ShareSegment[] = [];
  resolvedMonths.forEach((resolved, index) => {
    if (index > 0) {
      const missing = monthsStrictlyBetween(resolvedMonths[index - 1].month.id, resolved.month.id);
      if (missing.length > 0) {
        segments.push({ type: "gap", label: formatMonthGap(missing), detail: "No estimate" });
      }
    }
    const shares = resolved.people
      ? sharesFromPeople(resolved.people, resolved.month.populationMillions)
      : sharesFromDots(resolved.dots, dotTotal);
    const detail = CATEGORY_ORDER.map((id) => {
      const name = id === "never" ? "never used" : id === "free" ? "free" : id === "paid" ? "paying" : "coding";
      return `${fmtPercent(shares[id] * 100)} ${name}`;
    }).join(", ");
    segments.push({
      type: "bar",
      point: { label: resolved.month.shortLabel, shares, detail },
    });
  });
  return segments;
}

function renderTable(
  resolvedMonths: ResolvedMonth[],
  categories: Category[],
  sourcesById: Map<string, { title: string; url: string; publisher: string }>,
  scenario: ScenarioName,
) {
  const host = document.querySelector("#month-table");
  if (!host) return;
  const table = h("table", { class: "data" });
  table.append(
    h("caption", {}, [
      `Each month in the data file. Estimate rows use the ${scenarioWord(scenario)} where a month has a range.`,
    ]),
  );
  const head = h("tr");
  for (const label of ["Month", "Basis", "Population", ...categories.map((category) => category.name), "Sources"]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = label;
    head.append(cell);
  }
  table.append(h("thead", {}, [head]));
  const body = h("tbody");
  for (const resolved of resolvedMonths) {
    body.append(monthRow(resolved, categories, sourcesById, scenario));
  }
  table.append(body);
  host.replaceChildren(table);
}

function monthRow(
  resolved: ResolvedMonth,
  categories: Category[],
  sourcesById: Map<string, { title: string; url: string; publisher: string }>,
  scenario: ScenarioName,
): HTMLTableRowElement {
  const month: MonthEntry = resolved.month;
  const row = document.createElement("tr");
  const monthCell = document.createElement("th");
  monthCell.scope = "row";
  monthCell.append(
    h("span", { class: "cell-main" }, [month.label]),
    h("span", { class: "cell-sub" }, [formatISODate(month.date)]),
  );
  row.append(monthCell);
  const basis = document.createElement("td");
  basis.append(h("span", { class: `badge badge-${month.basis}` }, [BASIS_LABEL[month.basis]]));
  if (month.scenarios) basis.append(h("span", { class: "cell-sub" }, [scenarioWord(scenario)]));
  row.append(basis);
  const population = document.createElement("td");
  population.append(
    h("span", { class: "cell-main" }, [month.populationLabel]),
    h("span", { class: "cell-sub" }, [`${month.perDotLabel} per dot`]),
  );
  row.append(population);
  const ranges = rangeLabels(month);
  for (const category of categories) {
    const cell = document.createElement("td");
    cell.append(
      h("span", { class: "cell-main" }, [resolved.labels[category.id]]),
      h("span", { class: "cell-sub" }, [dotPhrase(resolved.dots[category.id])]),
    );
    if (ranges) cell.append(h("span", { class: "cell-sub" }, [`Range ${ranges[category.id]}`]));
    row.append(cell);
  }
  const sources = document.createElement("td");
  month.sourceIds.forEach((id, index) => {
    const source = sourcesById.get(id);
    if (!source) return;
    if (index > 0) sources.append(document.createTextNode(", "));
    const link = externalLink(source.url, source.publisher);
    sources.append(link);
  });
  row.append(sources);
  return row;
}
