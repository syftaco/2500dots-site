import { CATEGORY_ORDER, type CountMap, type ScenarioName } from "./types.ts";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Same rounding as the December 2026 page. */
export function fmtPeople(millions: number): string {
  if (millions >= 1000) return "~" + (millions / 1000).toFixed(1) + "B";
  return "~" + Math.round(millions) + "M";
}

export function fmtShare(millions: number, populationMillions: number): string {
  return fmtPercent((millions / populationMillions) * 100);
}

export function fmtPercent(p: number): string {
  if (p >= 10) return p.toFixed(0) + "%";
  if (p >= 1) return p.toFixed(1) + "%";
  return p.toFixed(2) + "%";
}

export function fmtRange(lo: number, hi: number): string {
  const low = Math.min(lo, hi);
  const high = Math.max(lo, hi);
  if (high >= 1000) return (low / 1000).toFixed(1) + "–" + (high / 1000).toFixed(1) + "B";
  return Math.round(low) + "–" + Math.round(high) + "M";
}

export function fmtPeopleShare(millions: number, populationMillions: number): string {
  return fmtPeople(millions) + " (" + fmtShare(millions, populationMillions) + ")";
}

export function formatISODate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function dotPhrase(n: number): string {
  return n.toLocaleString("en-GB") + (n === 1 ? " dot" : " dots");
}

export function signedDots(delta: number): string {
  const abs = Math.abs(delta).toLocaleString("en-GB");
  if (delta > 0) return "+" + abs;
  if (delta < 0) return "−" + abs;
  return "0";
}

export function scenarioWord(name: ScenarioName): string {
  if (name === "low") return "low estimate";
  if (name === "high") return "high estimate";
  return "central estimate";
}

/** Months strictly after `startId` and strictly before `endId`. Both are YYYY-MM. */
export function monthsStrictlyBetween(startId: string, endId: string): string[] {
  const [ay, am] = startId.split("-").map(Number);
  const [by, bm] = endId.split("-").map(Number);
  const start = ay * 12 + (am - 1);
  const end = by * 12 + (bm - 1);
  const out: string[] = [];
  for (let i = start + 1; i < end; i++) {
    const y = Math.floor(i / 12);
    const m = (i % 12) + 1;
    out.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return out;
}

export function formatMonthGap(ids: string[]): string {
  if (ids.length === 0) return "";
  const part = (id: string) => {
    const [y, m] = id.split("-").map(Number);
    return { y, short: MONTHS_SHORT[m - 1], long: MONTHS[m - 1] };
  };
  if (ids.length === 1) {
    const only = part(ids[0]);
    return `${only.long} ${only.y}`;
  }
  const a = part(ids[0]);
  const b = part(ids[ids.length - 1]);
  if (a.y === b.y) return `${a.short}–${b.short} ${a.y}`;
  return `${a.short} ${a.y}–${b.short} ${b.y}`;
}

export function countLine(dots: CountMap, inks: Record<string, string>): string {
  return CATEGORY_ORDER.map((id) => {
    const n = dots[id].toLocaleString("en-GB");
    return `${n} ${inks[id]}`;
  }).join(" · ");
}

export function siteHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
