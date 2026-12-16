import { allocate, split } from "./figures.ts";
import { fmtPeopleShare, fmtRange } from "./format.ts";
import {
  CATEGORY_ORDER,
  SCENARIO_NAMES,
  type CountMap,
  type LabelMap,
  type MonthEntry,
  type ResolvedMonth,
  type ScenarioName,
} from "./types.ts";

function rangesOf(month: MonthEntry): { low: CountMap; high: CountMap } | null {
  if (!month.scenarios) return null;
  const pictures = SCENARIO_NAMES.map((name) => split(month.scenarios![name], month.populationMillions));
  const low = {} as CountMap;
  const high = {} as CountMap;
  for (const id of CATEGORY_ORDER) {
    const values = pictures.map((picture) => picture[id]);
    low[id] = Math.min(...values);
    high[id] = Math.max(...values);
  }
  return { low, high };
}

export function rangeLabels(month: MonthEntry): LabelMap | null {
  const ranges = rangesOf(month);
  if (!ranges) return null;
  const labels = {} as LabelMap;
  for (const id of CATEGORY_ORDER) labels[id] = fmtRange(ranges.low[id], ranges.high[id]);
  return labels;
}

export function resolveMonth(month: MonthEntry, scenario: ScenarioName, dotTotal: number): ResolvedMonth {
  if (month.scenarios) {
    const chosen = month.scenarios[scenario];
    const people = split(chosen, month.populationMillions);
    if (people.free < 0 || people.never < 0 || people.paid < 0 || people.coding < 0) {
      throw new Error(
        `${month.label}: paid + coding cannot exceed users, and users cannot exceed the population.`,
      );
    }
    const dots = allocate(people, month.populationMillions, dotTotal);
    const labels = {} as LabelMap;
    for (const id of CATEGORY_ORDER) {
      labels[id] = fmtPeopleShare(people[id], month.populationMillions);
    }
    const ranges = rangesOf(month);
    return {
      month,
      scenario,
      people,
      dots,
      labels,
      ranges: ranges?.low ?? null,
      rangeHigh: ranges?.high ?? null,
    };
  }
  if (!month.dots || !month.labels) {
    throw new Error(`${month.label} needs either scenarios or fixed dots and labels.`);
  }
  return {
    month,
    scenario: null,
    people: null,
    dots: month.dots,
    labels: month.labels,
    ranges: null,
    rangeHigh: null,
  };
}
