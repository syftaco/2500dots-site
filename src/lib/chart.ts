import { fmtPercent } from "./format.ts";
import type { Category, CountMap, ResolvedMonth } from "./types.ts";

const SVG_NS = "http://www.w3.org/2000/svg";
const PITCH = 23;
const DOT = 19;
const COLS = 50;

export function createWaffle(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "waffle");
  const extent = (COLS - 1) * PITCH + DOT;
  svg.setAttribute("viewBox", `0 0 ${extent} ${extent}`);
  svg.setAttribute("role", "img");
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 2500; i++) {
    const rect = document.createElementNS(SVG_NS, "rect");
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    rect.setAttribute("x", String(col * PITCH));
    rect.setAttribute("y", String(row * PITCH));
    rect.setAttribute("width", String(DOT));
    rect.setAttribute("height", String(DOT));
    rect.setAttribute("rx", "1");
    rect.setAttribute("fill", "transparent");
    fragment.appendChild(rect);
  }
  svg.appendChild(fragment);
  return svg;
}

export function paintWaffle(svg: SVGSVGElement, dots: CountMap, categories: Category[], label: string) {
  const fills: string[] = [];
  for (const category of categories) {
    for (let i = 0; i < dots[category.id]; i++) fills.push(category.color);
  }
  if (fills.length !== 2500) {
    svg.setAttribute("aria-label", `Chart error. The dots add up to ${fills.length}, not 2,500.`);
    return;
  }
  const rects = svg.children;
  for (let i = 0; i < 2500; i++) {
    const rect = rects[i] as SVGRectElement;
    if (rect.getAttribute("fill") !== fills[i]) rect.setAttribute("fill", fills[i]);
  }
  svg.setAttribute("aria-label", label);
}

export function chartLabel(resolved: ResolvedMonth, categories: Category[]): string {
  const when = resolved.scenario
    ? `${resolved.month.label}, ${resolved.scenario} estimate`
    : `${resolved.month.label}, ${resolved.month.basis === "original-chart" ? "original chart" : "reported figures"}`;
  const parts = categories.map((category) => {
    const dots = resolved.dots[category.id].toLocaleString("en-GB");
    const noun = resolved.dots[category.id] === 1 ? "dot" : "dots";
    return `${category.name}: ${resolved.labels[category.id]}, ${dots} ${category.ink} ${noun}`;
  });
  return `${when}. ${parts.join(". ")}.`;
}

export function blendLabel(dots: CountMap, categories: Category[], readout: string): string {
  const parts = categories.map((category) => {
    const n = dots[category.id];
    return `${category.name}, ${n.toLocaleString("en-GB")} ${category.ink} ${n === 1 ? "dot" : "dots"}`;
  });
  return `${readout}. ${parts.join(". ")}. These counts are a visual blend, not a population estimate.`;
}

export interface SharePoint {
  label: string;
  shares: CountMap;
  detail: string;
}

export type ShareSegment = { type: "bar"; point: SharePoint } | { type: "gap"; label: string; detail: string };

function svgEl<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function text(
  content: string,
  attrs: Record<string, string>,
): SVGTextElement {
  const node = svgEl("text", {
    fill: "#3f3a34",
    "font-family": "IBM Plex Mono, ui-monospace, monospace",
    ...attrs,
  });
  node.textContent = content;
  return node;
}

export function drawStackedShares(
  svg: SVGSVGElement,
  segments: ShareSegment[],
  categories: Category[],
  summary: string,
  cssWidth = 720,
) {
  const width = Math.max(280, Math.round(cssWidth));
  const height = Math.max(300, Math.round(width * 0.58));
  const narrow = width < 520;
  const pad = {
    l: narrow ? 36 : 46,
    r: narrow ? 10 : 16,
    t: 12,
    b: narrow ? 40 : 48,
  };
  const labelSize = narrow ? "12" : "13";
  const tickSize = narrow ? "10" : "11";
  svg.replaceChildren();
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", summary);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const plotH = height - pad.t - pad.b;
  const plotW = width - pad.l - pad.r;
  const plotRight = pad.l + plotW;
  for (const tick of [0, 25, 50, 75, 100]) {
    const y = pad.t + plotH - (tick / 100) * plotH;
    svg.append(
      svgEl("line", {
        x1: String(pad.l),
        x2: String(plotRight),
        y1: String(y),
        y2: String(y),
        stroke: tick === 0 ? "#d9d3c9" : "#efeae3",
      }),
    );
    svg.append(
      text(`${tick}%`, {
        x: String(pad.l - 6),
        y: String(y + 4),
        "text-anchor": "end",
        fill: "#5c564e",
        "font-size": tickSize,
      }),
    );
  }
  placeSegments(segments, plotW, pad.l, (x, barWidth, segment) => {
    if (segment.type === "gap") {
      drawGap(svg, x, barWidth, pad.t, plotH, segment.label, segment.detail, narrow);
      return;
    }
    let y = pad.t + plotH;
    for (const category of categories) {
      const fraction = segment.point.shares[category.id];
      const slice = fraction * plotH;
      y -= slice;
      if (slice <= 0) continue;
      svg.append(
        svgEl("rect", {
          x: String(x),
          y: String(y),
          width: String(barWidth),
          height: String(slice),
          fill: category.color,
        }),
      );
      if ((category.id === "never" || category.id === "free") && slice >= 26) {
        svg.append(
          text(fmtPercent(fraction * 100), {
            x: String(x + barWidth / 2),
            y: String(y + slice / 2 + 4),
            "text-anchor": "middle",
            fill: "#1c1915",
            "font-size": labelSize,
          }),
        );
      }
    }
    svg.append(
      text(segment.point.label, {
        x: String(x + barWidth / 2),
        y: String(pad.t + plotH + (narrow ? 18 : 22)),
        "text-anchor": "middle",
        fill: "#1c1915",
        "font-size": labelSize,
      }),
    );
  });
}

export function drawDetailShares(
  svg: SVGSVGElement,
  segments: ShareSegment[],
  paid: Category,
  coding: Category,
  summary: string,
  cssWidth = 720,
) {
  const width = Math.max(280, Math.round(cssWidth));
  const height = Math.max(280, Math.round(width * 0.5));
  const narrow = width < 520;
  const pad = {
    l: narrow ? 40 : 52,
    r: narrow ? 10 : 16,
    t: narrow ? 24 : 28,
    b: narrow ? 44 : 56,
  };
  const labelSize = narrow ? "12" : "13";
  const tickSize = narrow ? "10" : "11";
  const valueSize = narrow ? "11" : "12";
  svg.replaceChildren();
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", summary);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const plotH = height - pad.t - pad.b;
  const plotW = width - pad.l - pad.r;
  const plotRight = pad.l + plotW;
  const peak = Math.max(
    0.005,
    ...segments
      .filter((segment): segment is { type: "bar"; point: SharePoint } => segment.type === "bar")
      .flatMap((segment) => [segment.point.shares.paid, segment.point.shares.coding]),
  );
  const ceiling = niceCeiling(peak);
  const ticks = tickPercents(ceiling * 100);
  for (const tick of ticks) {
    const y = pad.t + plotH - (tick / (ceiling * 100)) * plotH;
    svg.append(
      svgEl("line", {
        x1: String(pad.l),
        x2: String(plotRight),
        y1: String(y),
        y2: String(y),
        stroke: tick === 0 ? "#d9d3c9" : "#efeae3",
      }),
    );
    svg.append(
      text(formatTick(tick), {
        x: String(pad.l - 6),
        y: String(y + 4),
        "text-anchor": "end",
        fill: "#5c564e",
        "font-size": tickSize,
      }),
    );
  }
  placeSegments(segments, plotW, pad.l, (x, barWidth, segment) => {
    if (segment.type === "gap") {
      drawGap(svg, x, barWidth, pad.t, plotH, segment.label, segment.detail, narrow);
      return;
    }
    const pair = [
      { category: paid, fraction: segment.point.shares.paid },
      { category: coding, fraction: segment.point.shares.coding },
    ];
    const gap = narrow ? 8 : 12;
    const narrowBar = Math.min(narrow ? 28 : 34, (barWidth - gap) / 2);
    const origin = x + (barWidth - (narrowBar * 2 + gap)) / 2;
    pair.forEach((item, index) => {
      const slice = (item.fraction / ceiling) * plotH;
      const barX = origin + index * (narrowBar + gap);
      const barY = pad.t + plotH - slice;
      if (slice > 0) {
        svg.append(
          svgEl("rect", {
            x: String(barX),
            y: String(barY),
            width: String(narrowBar),
            height: String(slice),
            fill: item.category.color,
          }),
        );
      }
      svg.append(
        text(fmtPercent(item.fraction * 100), {
          x: String(barX + narrowBar / 2),
          y: String(Math.max(pad.t - 6, barY - 6)),
          "text-anchor": "middle",
          fill: "#1c1915",
          "font-size": valueSize,
        }),
      );
    });
    svg.append(
      text(segment.point.label, {
        x: String(x + barWidth / 2),
        y: String(pad.t + plotH + (narrow ? 20 : 24)),
        "text-anchor": "middle",
        fill: "#1c1915",
        "font-size": labelSize,
      }),
    );
  });
}

function niceCeiling(fraction: number): number {
  const percent = fraction * 100 * 1.25;
  for (const step of [0.5, 1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100]) {
    if (step >= percent) return step / 100;
  }
  return Math.ceil(percent) / 100;
}

function tickPercents(ceilingPercent: number): number[] {
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25];
  let step = steps[steps.length - 1];
  for (const candidate of steps) {
    if (ceilingPercent / candidate <= 6) {
      step = candidate;
      break;
    }
  }
  const ticks: number[] = [];
  for (let value = 0; value <= ceilingPercent + 1e-6; value += step) {
    ticks.push(Number(value.toFixed(4)));
  }
  return ticks;
}

function formatTick(percent: number): string {
  if (percent === 0) return "0%";
  const rounded = Number(percent.toFixed(2));
  if (Number.isInteger(rounded)) return `${rounded}%`;
  return `${rounded.toFixed(2).replace(/0$/, "")}%`;
}

function placeSegments(
  segments: ShareSegment[],
  plotW: number,
  origin: number,
  draw: (x: number, width: number, segment: ShareSegment) => void,
) {
  const bars = segments.filter((segment) => segment.type === "bar").length;
  const gaps = segments.filter((segment) => segment.type === "gap").length;
  let barW = plotW < 420 ? 64 : 78;
  let gapW = gaps ? (plotW < 420 ? 96 : 180) : 0;
  let total = bars * barW + gaps * gapW;
  if (total > plotW && total > 0) {
    const scale = plotW / total;
    barW *= scale;
    gapW *= scale;
    total = plotW;
  }
  let x = origin + Math.max(0, (plotW - total) / 2);
  for (const segment of segments) {
    const width = segment.type === "bar" ? barW : gapW;
    draw(x, width, segment);
    x += width;
  }
}

function drawGap(
  svg: SVGSVGElement,
  x: number,
  width: number,
  top: number,
  plotH: number,
  label: string,
  detail: string,
  narrow = false,
) {
  const mid = x + width / 2;
  svg.append(
    svgEl("line", {
      x1: String(mid),
      x2: String(mid),
      y1: String(top + 10),
      y2: String(top + plotH - 8),
      stroke: "#c9c2b6",
      "stroke-dasharray": "2 6",
    }),
  );
  const fontSize = narrow ? "11" : "12";
  const boxW = Math.min(narrow ? 120 : 148, Math.max(0, width - (narrow ? 4 : 12)));
  if (boxW < 48) return;
  svg.append(
    svgEl("rect", {
      x: String(mid - boxW / 2),
      y: String(top + plotH / 2 - 24),
      width: String(boxW),
      height: "46",
      fill: "#fffdfb",
    }),
  );
  svg.append(
    text(label, {
      x: String(mid),
      y: String(top + plotH / 2 - 2),
      "text-anchor": "middle",
      fill: "#5c564e",
      "font-size": fontSize,
    }),
  );
  svg.append(
    text(detail, {
      x: String(mid),
      y: String(top + plotH / 2 + 16),
      "text-anchor": "middle",
      fill: "#5c564e",
      "font-size": fontSize,
    }),
  );
}
