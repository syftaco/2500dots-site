import { chartLabel, createWaffle, paintWaffle } from "./chart.ts";
import { h } from "./dom.ts";
import { countLine, dotPhrase } from "./format.ts";
import { BASIS_LABEL, CATEGORY_ORDER, type Category, type CountMap, type LabelMap, type ResolvedMonth } from "./types.ts";

export interface PosterView {
  root: HTMLElement;
  svg: SVGSVGElement;
  legend: HTMLUListElement;
  counts: HTMLParagraphElement;
  title: HTMLElement | null;
  sub: HTMLParagraphElement | null;
  kicker: HTMLParagraphElement | null;
}

export function buildPoster(withHeading: boolean): PosterView {
  const root = h("figure", { class: "poster" });
  const kicker = withHeading ? h("p", { class: "kicker" }) : null;
  const title = withHeading ? h("h2", { class: "poster-title" }) : null;
  const sub = withHeading ? h("p", { class: "poster-sub" }) : null;
  const svg = createWaffle();
  const legend = h("ul", { class: "legend" });
  const counts = h("p", { class: "dot-counts" });
  if (kicker) root.append(kicker);
  if (title) root.append(title);
  if (sub) root.append(sub);
  root.append(svg, legend, counts);
  return { root, svg, legend, counts, title, sub, kicker };
}

export function paintPoster(
  poster: PosterView,
  resolved: ResolvedMonth,
  categories: Category[],
  label: string,
) {
  paintWaffle(poster.svg, resolved.dots, categories, label);
  if (poster.kicker) {
    const scenario = resolved.scenario ? ` · ${resolved.scenario} estimate` : "";
    poster.kicker.textContent = `${BASIS_LABEL[resolved.month.basis]}${scenario}`;
  }
  if (poster.title) poster.title.textContent = resolved.month.title;
  if (poster.sub) poster.sub.textContent = resolved.month.subtitle;
  fillLegend(poster.legend, categories, resolved.labels);
  const inks = Object.fromEntries(categories.map((category) => [category.id, category.ink]));
  poster.counts.textContent = `Dots: ${countLine(resolved.dots, inks)}`;
}

export function paintBlend(poster: PosterView, dots: CountMap, categories: Category[], label: string) {
  paintWaffle(poster.svg, dots, categories, label);
  const labels = Object.fromEntries(CATEGORY_ORDER.map((id) => [id, dotPhrase(dots[id])])) as LabelMap;
  fillLegend(poster.legend, categories, labels);
  const inks = Object.fromEntries(categories.map((category) => [category.id, category.ink]));
  poster.counts.textContent = `Blend only · ${countLine(dots, inks)}`;
}

export function fillLegend(list: HTMLElement, categories: Category[], labels: LabelMap) {
  list.replaceChildren(
    ...categories.map((category) => {
      const swatch = h("span", { class: "swatch", "data-cat": category.id });
      swatch.style.background = category.color;
      const text = h("span", {}, [`${category.name} · ${labels[category.id]}`]);
      return h("li", {}, [swatch, text]);
    }),
  );
}

export function describeResolved(resolved: ResolvedMonth, categories: Category[]): string {
  return chartLabel(resolved, categories);
}
