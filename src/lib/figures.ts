import { CATEGORY_ORDER, type CountMap, type ScenarioInput } from "./types.ts";

/**
 * Split a scenario into four category totals, in millions of people.
 * `users` already includes paying and coding people.
 * Free chatbot users are what remains of `users` after those two groups.
 * Never used is the population minus `users`.
 * This is the December 2026 page's split, unchanged.
 */
export function split(scenario: ScenarioInput, populationMillions: number): CountMap {
  return {
    never: populationMillions - scenario.users,
    free: scenario.users - scenario.paid - scenario.coding,
    paid: scenario.paid,
    coding: scenario.coding,
  };
}

/**
 * Turn category totals into exactly `dotTotal` dots.
 * Direct port of the December 2026 page: proportional allocation, at least
 * one dot for a non-empty group, then largest-remainder rounding.
 * Central December 2026 resolves to 1,540 / 903 / 45 / 12.
 */
export function allocate(vals: CountMap, populationMillions: number, dotTotal = 2500): CountMap {
  const raw = CATEGORY_ORDER.map((c) => (vals[c] / populationMillions) * dotTotal);
  const base = raw.map((x, i) =>
    vals[CATEGORY_ORDER[i]] > 0 && Math.floor(x) === 0 ? 1 : Math.floor(x),
  );
  let short = dotTotal - base.reduce((sum, n) => sum + n, 0);
  const rem = raw
    .map((x, i) => ({ i, r: x - Math.floor(x) }))
    .sort((a, b) => b.r - a.r);
  let k = 0;
  let guard = 0;
  while (short > 0 && guard < dotTotal + 5) {
    base[rem[k % rem.length].i] += 1;
    short -= 1;
    k += 1;
    guard += 1;
  }
  while (short < 0 && guard < dotTotal * 2) {
    const j = base.indexOf(Math.max(...base));
    base[j] -= 1;
    short += 1;
    guard += 1;
  }
  return {
    never: base[0],
    free: base[1],
    paid: base[2],
    coding: base[3],
  };
}

/** Straight visual blend of two dot pictures. Not a population estimate. */
export function blendDots(a: CountMap, b: CountMap, t: number, dotTotal = 2500): CountMap {
  const clamped = Math.min(1, Math.max(0, t));
  const raw = CATEGORY_ORDER.map((c) => a[c] * (1 - clamped) + b[c] * clamped);
  const base = raw.map((x) => Math.floor(x));
  let short = dotTotal - base.reduce((sum, n) => sum + n, 0);
  const rem = raw
    .map((x, i) => ({ i, r: x - Math.floor(x) }))
    .sort((p, q) => q.r - p.r);
  let k = 0;
  let guard = 0;
  while (short > 0 && guard < dotTotal + 5) {
    base[rem[k % rem.length].i] += 1;
    short -= 1;
    k += 1;
    guard += 1;
  }
  while (short < 0 && guard < dotTotal * 2) {
    const j = base.indexOf(Math.max(...base));
    if (base[j] <= 0) break;
    base[j] -= 1;
    short += 1;
    guard += 1;
  }
  return {
    never: base[0],
    free: base[1],
    paid: base[2],
    coding: base[3],
  };
}

export function sumDots(dots: CountMap): number {
  return CATEGORY_ORDER.reduce((sum, id) => sum + dots[id], 0);
}

export function sharesFromDots(dots: CountMap, dotTotal: number): CountMap {
  return {
    never: dots.never / dotTotal,
    free: dots.free / dotTotal,
    paid: dots.paid / dotTotal,
    coding: dots.coding / dotTotal,
  };
}

export function sharesFromPeople(people: CountMap, populationMillions: number): CountMap {
  return {
    never: people.never / populationMillions,
    free: people.free / populationMillions,
    paid: people.paid / populationMillions,
    coding: people.coding / populationMillions,
  };
}
