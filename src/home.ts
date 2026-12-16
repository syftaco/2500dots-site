import "./styles.css";
import { blendLabel } from "./lib/chart.ts";
import { loadData } from "./lib/data.ts";
import { h } from "./lib/dom.ts";
import { blendDots } from "./lib/figures.ts";
import { dotPhrase, fmtPeople, fmtShare, formatISODate, scenarioWord, signedDots } from "./lib/format.ts";
import { buildPoster, describeResolved, paintBlend, paintPoster, type PosterView } from "./lib/poster.ts";
import { rangeLabels, resolveMonth } from "./lib/resolve.ts";
import {
  BASIS_LABEL,
  CATEGORY_ORDER,
  type Category,
  type CategoryId,
  type MonthEntry,
  type ResolvedMonth,
  type ScenarioName,
} from "./lib/types.ts";

const CENTRAL_SENTENCE =
  "Ten months on, the grey field has shrunk from 84% to roughly 62% of humanity. Paying users are up from 7 dots to about 45, and coding-scaffold users from a single dot to about 12. Even so, around 5.1 billion people still haven't used AI.";

type ViewName = "feb" | "side" | "blend" | "dec";

const data = loadData();
const stage = document.querySelector<HTMLElement>("#stage");
const live = document.querySelector<HTMLElement>("#live");

if (!data.ok || !stage) {
  const errors = data.ok ? ["The page is missing its chart."] : data.errors;
  stage?.replaceChildren(errorBox(errors));
} else {
  const months = data.monthsFile.months;
  const original = months.find((month) => month.basis === "original-chart") ?? months[0];
  const current = months[months.length - 1];
  const categories = data.monthsFile.categories;
  const dotTotal = data.monthsFile.dotTotal;
  const state = readState(current);
  const viewInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="view"]')];
  const scenarioInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="scenario"]')];
  const blendInput = document.querySelector<HTMLInputElement>("#blend");
  const blendBox = document.querySelector<HTMLElement>("#blend-controls");
  let posters: PosterView[] = [];
  let builtView: ViewName | null = null;

  const originalLabel = document.querySelector("#view-original-label");
  const currentLabel = document.querySelector("#view-current-label");
  const blendFrom = document.querySelector("#blend-from");
  const blendTo = document.querySelector("#blend-to");
  if (originalLabel) originalLabel.textContent = original.shortLabel;
  if (currentLabel) currentLabel.textContent = current.shortLabel;
  if (blendFrom) blendFrom.textContent = original.label;
  if (blendTo) blendTo.textContent = current.label;
  const scenarioLegend = document.querySelector("#scenario-legend");
  if (scenarioLegend) scenarioLegend.textContent = `${current.shortLabel} scenario`;
  const scenarioHint = document.querySelector("#scenario-hint");
  if (scenarioHint) {
    scenarioHint.textContent = `Low, central and high change the ${current.label} picture and the comparison below. ${original.label} has no range.`;
  }

  for (const input of viewInputs) input.checked = input.value === state.view;
  for (const input of scenarioInputs) input.checked = input.value === state.scenario;
  if (blendInput) blendInput.value = String(state.blend);

  const render = (announce: boolean) => {
    const view = selectedView(viewInputs, state.view);
    const scenario = selectedScenario(scenarioInputs, state.scenario);
    state.view = view;
    state.scenario = scenario;
    state.blend = blendInput ? Number(blendInput.value) : state.blend;
    document.body.dataset.view = view;
    if (blendBox) blendBox.hidden = view !== "blend";
    if (current.scenarios == null) {
      document.querySelector("#scenario-control")?.setAttribute("hidden", "");
    }
    const resolvedOriginal = resolveMonth(original, scenario, dotTotal);
    const resolvedCurrent = resolveMonth(current, scenario, dotTotal);
    writeHead(view, scenario, original, current, state.blend);
    if (builtView !== view) {
      posters = buildStage(stage, view, original.shortLabel, current.shortLabel);
      builtView = view;
    }
    paintStage(posters, view, resolvedOriginal, resolvedCurrent, categories, state.blend, dotTotal, scenario);
    writeComparison(resolvedOriginal, resolvedCurrent, categories, scenario, view, state.blend);
    writeUrl(state);
    const readout = blendReadout(state.blend, scenario, original, current);
    const readoutNode = document.querySelector("#blend-readout");
    if (readoutNode) readoutNode.textContent = view === "blend" ? readout : "";
    if (announce && live) live.textContent = document.querySelector("#page-title")?.textContent ?? "";
    if (blendInput) blendInput.setAttribute("aria-valuetext", readout);
  };

  for (const input of viewInputs) input.addEventListener("change", () => render(true));
  for (const input of scenarioInputs) input.addEventListener("change", () => render(true));
  blendInput?.addEventListener("input", () => render(false));
  blendInput?.addEventListener("change", () => render(true));
  render(false);
}

function readState(current: { scenarios?: unknown }): { view: ViewName; scenario: ScenarioName; blend: number } {
  const params = new URLSearchParams(location.search);
  const view = params.get("view");
  const scenario = params.get("scenario");
  const blendParam = params.get("blend");
  const blend = blendParam == null ? 50 : Number(blendParam);
  return {
    view: view === "feb" || view === "side" || view === "blend" || view === "dec" ? view : "side",
    scenario: scenario === "low" || scenario === "central" || scenario === "high" ? scenario : "central",
    blend: Number.isFinite(blend) ? Math.min(100, Math.max(0, blend)) : 50,
  };
}

function selectedView(inputs: HTMLInputElement[], fallback: ViewName): ViewName {
  const value = inputs.find((input) => input.checked)?.value;
  return value === "feb" || value === "side" || value === "blend" || value === "dec" ? value : fallback;
}

function selectedScenario(inputs: HTMLInputElement[], fallback: ScenarioName): ScenarioName {
  const value = inputs.find((input) => input.checked)?.value;
  return value === "low" || value === "central" || value === "high" ? value : fallback;
}

function writeHead(
  view: ViewName,
  scenario: ScenarioName,
  original: MonthEntry,
  current: MonthEntry,
  blend: number,
) {
  const kicker = document.querySelector("#kicker");
  const title = document.querySelector("#page-title");
  const sub = document.querySelector("#page-sub");
  if (!kicker || !title || !sub) return;
  const atEnd = blend <= 0 || blend >= 100;
  if (view === "side") {
    kicker.textContent = `${original.shortLabel} · ${current.shortLabel}`;
    title.textContent = `${original.label} beside ${current.label}`;
    sub.textContent = "Higher tiers fill from the bottom right, as on the original chart.";
  } else if (view === "blend" && !atEnd) {
    kicker.textContent = "Visual blend · not a measured month";
    title.textContent = "A straight mix of the two pictures";
    sub.textContent = `${original.label} blended into the ${current.label} ${scenarioWord(scenario)}. No month between them was estimated.`;
  } else if (view === "feb" || (view === "blend" && blend <= 0)) {
    kicker.textContent = `${BASIS_LABEL[original.basis]} · ${formatISODate(original.date)}`;
    title.textContent = original.title;
    sub.textContent = original.subtitle;
  } else {
    const basis = current.scenarios ? scenarioWord(scenario) : BASIS_LABEL[current.basis];
    kicker.textContent = `${basis} · ${formatISODate(current.date)}`;
    title.textContent = current.title;
    sub.textContent = current.subtitle;
  }
  document.title = `${title.textContent} — 2,500 dots`;
}

function buildStage(stage: HTMLElement, view: ViewName, fromLabel: string, toLabel: string): PosterView[] {
  stage.replaceChildren();
  if (view === "side") {
    const left = buildPoster(true);
    const right = buildPoster(true);
    left.root.dataset.compareSlide = "0";
    right.root.dataset.compareSlide = "1";
    const track = h("div", {
      class: "compare-track",
      tabindex: "0",
      role: "region",
      "aria-roledescription": "carousel",
      "aria-label": `Side by side charts. Swipe or use the controls to switch between ${fromLabel} and ${toLabel}.`,
    });
    track.append(left.root, right.root);
    const dots = h("div", { class: "compare-dots", role: "tablist", "aria-label": "Which month to show" });
    const fromDot = compareDot(fromLabel, 0, true);
    const toDot = compareDot(toLabel, 1, false);
    dots.append(fromDot, toDot);
    const hint = h("p", { class: "compare-hint" }, ["Swipe between months"]);
    const shell = h("div", { class: "compare" });
    shell.append(hint, track, dots);
    stage.append(shell);
    wireCompareSwipe(track, [fromDot, toDot]);
    return [left, right];
  }
  const poster = buildPoster(false);
  stage.append(poster.root);
  return [poster];
}

function compareDot(label: string, index: number, current: boolean): HTMLButtonElement {
  const button = h("button", {
    type: "button",
    class: "compare-dot",
    role: "tab",
    "aria-selected": current ? "true" : "false",
    "aria-label": label,
    "data-index": String(index),
  });
  button.append(h("span", { class: "compare-dot-pip", "aria-hidden": "true" }), document.createTextNode(label));
  return button;
}

function wireCompareSwipe(track: HTMLElement, dots: HTMLButtonElement[]) {
  const slides = [...track.querySelectorAll<HTMLElement>(".poster")];
  const sync = () => {
    const width = track.clientWidth || 1;
    const index = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / width)));
    dots.forEach((dot, i) => {
      const on = i === index;
      dot.setAttribute("aria-selected", on ? "true" : "false");
      dot.classList.toggle("is-active", on);
    });
  };
  track.addEventListener("scroll", () => sync(), { passive: true });
  for (const dot of dots) {
    dot.addEventListener("click", () => {
      const index = Number(dot.dataset.index);
      if (!Number.isFinite(index) || !slides[index]) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: index * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
    });
  }
  sync();
}

function paintStage(
  posters: PosterView[],
  view: ViewName,
  original: ResolvedMonth,
  current: ResolvedMonth,
  categories: Category[],
  blend: number,
  dotTotal: number,
  scenario: ScenarioName,
) {
  if (view === "side") {
    paintPoster(posters[0], original, categories, describeResolved(original, categories));
    paintPoster(posters[1], current, categories, describeResolved(current, categories));
    return;
  }
  if (view === "feb") {
    paintPoster(posters[0], original, categories, describeResolved(original, categories));
    return;
  }
  if (view === "dec" || blend >= 100) {
    paintPoster(posters[0], current, categories, describeResolved(current, categories));
    return;
  }
  if (view === "blend" && blend <= 0) {
    paintPoster(posters[0], original, categories, describeResolved(original, categories));
    return;
  }
  const dots = blendDots(original.dots, current.dots, blend / 100, dotTotal);
  const readout = blendReadout(blend, scenario, original.month, current.month);
  paintBlend(posters[0], dots, categories, blendLabel(dots, categories, readout));
}

function writeComparison(
  original: ResolvedMonth,
  current: ResolvedMonth,
  categories: Category[],
  scenario: ScenarioName,
  view: ViewName,
  blend: number,
) {
  const shift = document.querySelector("#shift");
  const deltas = document.querySelector("#deltas");
  const tableWrap = document.querySelector("#table-wrap");
  if (!shift || !deltas || !tableWrap) return;
  const midBlend = view === "blend" && blend > 0 && blend < 100;
  if (midBlend) {
    shift.textContent =
      "The picture above is only a blend of the two snapshots. The comparison here uses the real February chart and the December scenario, not the blend.";
  } else if (
    scenario === "central" &&
    original.month.id === "2026-02" &&
    current.month.id === "2026-12"
  ) {
    shift.textContent = CENTRAL_SENTENCE;
  } else {
    shift.textContent = generatedShift(original, current, scenario);
  }

  deltas.replaceChildren(
    ...categories.map((category) => {
      const id = category.id;
      const delta = current.dots[id] - original.dots[id];
      const card = h("article", { class: "delta", "data-cat": id });
      const share = current.people ? fmtShare(current.people[id], current.month.populationMillions) : "";
      card.append(
        h("p", { class: "delta-name" }, [category.name]),
        h("p", { class: "delta-big" }, [current.people ? fmtPeople(current.people[id]) : current.labels[id]]),
        h("p", { class: "delta-sub" }, [[share, dotPhrase(current.dots[id])].filter(Boolean).join(" · ")]),
        h("p", { class: "delta-delta" }, [`${signedDots(delta)} since ${original.month.shortLabel}`]),
      );
      if (current.ranges && current.rangeHigh) {
        card.append(h("p", { class: "delta-range" }, [`Range ${rangeText(current, id)}`]));
      }
      return card;
    }),
  );

  const ranges = rangeLabels(current.month);
  const scenarioLabel = current.scenario ? scenarioWord(current.scenario) : BASIS_LABEL[current.month.basis];
  const table = h("table", { class: "data" });
  const caption = h("caption", {}, [
    `${original.month.label} compared with the ${current.month.label} ${scenarioLabel}.`,
  ]);
  const head = h("tr", {}, [
    cell("th", "Category", "col"),
    cell("th", original.month.shortLabel, "col"),
    cell("th", current.month.shortLabel, "col"),
    cell("th", ranges ? "Range" : "", "col"),
    cell("th", "Change in dots", "col"),
  ]);
  table.append(caption, h("thead", {}, [head]));
  const body = h("tbody");
  for (const id of CATEGORY_ORDER) {
    const delta = current.dots[id] - original.dots[id];
    body.append(
      h("tr", {}, [
        cell("th", categories.find((category) => category.id === id)?.name ?? id, "row"),
        h("td", {}, [line(original.labels[id]), line(dotPhrase(original.dots[id]), true)]),
        h("td", {}, [line(current.labels[id]), line(dotPhrase(current.dots[id]), true)]),
        h("td", {}, [ranges ? ranges[id] : ""]),
        h("td", { class: "num" }, [signedDots(delta)]),
      ]),
    );
  }
  table.append(body);
  tableWrap.replaceChildren(table);
}

function generatedShift(original: ResolvedMonth, current: ResolvedMonth, scenario: ScenarioName): string {
  return `On the ${scenarioWord(scenario)}, ${peopleBit(current, "never")} people have never used AI (${dotPhrase(current.dots.never)}), against ${dotPhrase(original.dots.never)} in ${original.month.label}. Paying users are ${dotPhrase(current.dots.paid)}, from ${dotPhrase(original.dots.paid)}. Coding-scaffold users are ${dotPhrase(current.dots.coding)}, from ${dotPhrase(original.dots.coding)}.`;
}

function peopleBit(resolved: ResolvedMonth, id: CategoryId): string {
  if (resolved.people) {
    const millions = resolved.people[id];
    if (millions >= 1000) return `about ${(millions / 1000).toFixed(1)} billion`;
    return `about ${Math.round(millions).toLocaleString("en-GB")} million`;
  }
  return resolved.labels[id];
}

function rangeText(resolved: ResolvedMonth, id: CategoryId): string {
  const labels = rangeLabels(resolved.month);
  return labels ? labels[id] : "";
}

function line(text: string, muted = false): HTMLElement {
  return h("span", { class: muted ? "cell-sub" : "cell-main" }, [text]);
}

function cell(tag: "td" | "th", text: string, scope?: "col" | "row"): HTMLTableCellElement {
  const node = document.createElement(tag);
  if (scope) node.scope = scope;
  node.textContent = text;
  return node;
}

function blendReadout(blend: number, scenario: ScenarioName, original: MonthEntry, current: MonthEntry): string {
  if (blend <= 0) return original.label;
  if (blend >= 100) return `${current.label}, ${scenarioWord(scenario)}`;
  return `${blend}% of the way from ${original.label} to the ${current.label} ${scenarioWord(scenario)}`;
}

function writeUrl(state: { view: ViewName; scenario: ScenarioName; blend: number }) {
  const params = new URLSearchParams();
  if (state.view !== "side") params.set("view", state.view);
  if (state.scenario !== "central") params.set("scenario", state.scenario);
  if (state.view === "blend") params.set("blend", String(Math.round(state.blend)));
  const query = params.toString();
  const next = query ? `${location.pathname}?${query}` : location.pathname;
  if (next !== `${location.pathname}${location.search}`) history.replaceState(null, "", next);
}

function errorBox(errors: string[]): HTMLElement {
  const box = h("div", { class: "callout" }, [h("p", {}, ["The chart data needs a correction before it can be drawn."])]);
  box.append(h("ul", {}, errors.map((error) => h("li", {}, [error]))));
  return box;
}
