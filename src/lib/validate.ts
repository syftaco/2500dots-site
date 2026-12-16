import { sumDots } from "./figures.ts";
import {
  CATEGORY_ORDER,
  SCENARIO_NAMES,
  type Basis,
  type CategoryId,
  type Milestone,
  type MilestoneKind,
  type MonthEntry,
  type MonthsFile,
  type SourceEntry,
} from "./types.ts";

const BASES: Basis[] = ["original-chart", "estimate", "reported", "interpolated"];
const KINDS: MilestoneKind[] = ["snapshot", "measurement", "context"];
const HEX = /^#[0-9A-Fa-f]{6}$/;
const MONTH_ID = /^\d{4}-\d{2}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function validateData(
  monthsFile: unknown,
  sourcesFile: unknown,
  milestonesFile: unknown,
): string[] {
  const errors: string[] = [];
  if (!isRecord(monthsFile) || !Array.isArray(monthsFile.months) || !Array.isArray(monthsFile.categories)) {
    return ["data/months.json is missing categories or months."];
  }
  if (!isRecord(sourcesFile) || !Array.isArray(sourcesFile.sources)) {
    return ["data/sources.json is missing sources."];
  }
  if (!isRecord(milestonesFile) || !Array.isArray(milestonesFile.milestones)) {
    return ["data/milestones.json is missing milestones."];
  }

  const dotTotal = num(monthsFile.dotTotal);
  if (dotTotal !== 2500) errors.push("dotTotal must be 2,500.");

  const categories = monthsFile.categories;
  if (categories.length !== 4) errors.push("There must be exactly four categories, in the original order.");
  CATEGORY_ORDER.forEach((id, index) => {
    const category = categories[index];
    if (!isRecord(category) || category.id !== id) {
      errors.push(`Category ${index + 1} must be "${id}".`);
      return;
    }
    if (typeof category.color !== "string" || !HEX.test(category.color)) {
      errors.push(`Category ${id} needs a #RRGGBB colour.`);
    }
    if (typeof category.name !== "string" || category.name.length === 0) {
      errors.push(`Category ${id} needs a name.`);
    }
  });

  const sources = sourcesFile.sources as unknown[];
  const sourceIds = new Set<string>();
  for (const source of sources) {
    if (!isRecord(source)) {
      errors.push("A source entry is not an object.");
      continue;
    }
    const id = String(source.id ?? "");
    if (!id || sourceIds.has(id)) errors.push(`Source id "${id}" is missing or duplicated.`);
    sourceIds.add(id);
    if (typeof source.title !== "string" || source.title.length === 0) errors.push(`Source ${id} needs a title.`);
    if (typeof source.publisher !== "string" || source.publisher.length === 0) {
      errors.push(`Source ${id} needs a publisher.`);
    }
    if (typeof source.url !== "string" || !source.url.startsWith("https://")) {
      errors.push(`Source ${id} needs an https URL.`);
    }
    if (source.date != null && (typeof source.date !== "string" || !DAY.test(source.date))) {
      errors.push(`Source ${id} has a bad date.`);
    }
  }

  const months = monthsFile.months as unknown[];
  const monthIds = new Set<string>();
  let previousId = "";
  for (const entry of months) {
    if (!isRecord(entry)) {
      errors.push("A month entry is not an object.");
      continue;
    }
    const month = entry as unknown as MonthEntry;
    const id = String(month.id ?? "");
    if (!MONTH_ID.test(id)) errors.push(`Month id "${id}" must look like 2026-12.`);
    if (monthIds.has(id)) errors.push(`Month ${id} is duplicated.`);
    monthIds.add(id);
    if (previousId && id <= previousId) errors.push(`Month ${id} is out of chronological order.`);
    previousId = id;
    if (typeof month.date !== "string" || !DAY.test(month.date) || !month.date.startsWith(id)) {
      errors.push(`Month ${id} needs a date inside that month.`);
    }
    if (!BASES.includes(month.basis)) errors.push(`Month ${id} has an unknown basis.`);
    const estimateExpected = month.basis === "estimate" || month.basis === "interpolated";
    if (month.estimate !== estimateExpected) {
      errors.push(`Month ${id}: estimate must be ${estimateExpected} when basis is ${month.basis}.`);
    }
    if (!(num(month.populationMillions) !== null && month.populationMillions > 0)) {
      errors.push(`Month ${id} needs a positive populationMillions.`);
    }
    for (const field of ["label", "shortLabel", "populationLabel", "perDotLabel", "title", "subtitle", "note"] as const) {
      if (typeof month[field] !== "string" || month[field].trim().length === 0) {
        errors.push(`Month ${id} needs ${field}.`);
      }
    }
    if (!Array.isArray(month.sourceIds) || month.sourceIds.length === 0) {
      errors.push(`Month ${id} needs at least one sourceIds entry.`);
    } else {
      for (const sourceId of month.sourceIds) {
        if (!sourceIds.has(sourceId)) errors.push(`Month ${id} cites unknown source "${sourceId}".`);
      }
    }
    const hasScenarios = month.scenarios != null;
    const hasDots = month.dots != null || month.labels != null;
    if (hasScenarios === hasDots) {
      errors.push(`Month ${id} needs scenarios or fixed dots and labels, and not both.`);
    }
    if (month.basis === "original-chart" && hasScenarios) {
      errors.push(`Month ${id} is an original chart, so it uses fixed dots, not scenarios.`);
    }
    if (month.scenarios) {
      for (const name of SCENARIO_NAMES) {
        const scenario = month.scenarios[name];
        if (!scenario) {
          errors.push(`Month ${id} is missing the ${name} scenario.`);
          continue;
        }
        const users = num(scenario.users);
        const paid = num(scenario.paid);
        const coding = num(scenario.coding);
        if (users === null || paid === null || coding === null) {
          errors.push(`Month ${id} ${name} scenario needs numeric users, paid and coding.`);
          continue;
        }
        if (paid < 0 || coding < 0 || users < 0) errors.push(`Month ${id} ${name} scenario has a negative count.`);
        if (paid + coding > users) {
          errors.push(`Month ${id} ${name}: paid + coding cannot exceed users. Users already includes both.`);
        }
        if (users > month.populationMillions) {
          errors.push(`Month ${id} ${name}: users cannot exceed the population.`);
        }
      }
    }
    if (month.dots || month.labels) {
      if (!month.dots || !month.labels) {
        errors.push(`Month ${id} needs both dots and labels.`);
      } else {
        for (const categoryId of CATEGORY_ORDER) {
          const value = month.dots[categoryId as CategoryId];
          if (!Number.isInteger(value) || value < 0) {
            errors.push(`Month ${id} dots.${categoryId} must be a whole number.`);
          }
          if (typeof month.labels[categoryId as CategoryId] !== "string") {
            errors.push(`Month ${id} is missing a label for ${categoryId}.`);
          }
        }
        if (dotTotal && sumDots(month.dots) !== dotTotal) {
          errors.push(`Month ${id} dots add up to ${sumDots(month.dots)}, not ${dotTotal}.`);
        }
      }
    }
  }

  const milestones = milestonesFile.milestones as unknown[];
  const seen = new Set<string>();
  let previousSort = "";
  for (const entry of milestones) {
    if (!isRecord(entry)) {
      errors.push("A milestone is not an object.");
      continue;
    }
    const point = entry as unknown as Milestone;
    if (!point.id || seen.has(point.id)) errors.push(`Milestone id "${point.id}" is missing or duplicated.`);
    seen.add(point.id);
    if (typeof point.sort !== "string" || !/^\d{4}-\d{2}(-\d{2})?$/.test(point.sort)) {
      errors.push(`Milestone ${point.id} needs a sort value of YYYY-MM or YYYY-MM-DD.`);
    } else if (previousSort && point.sort < previousSort) {
      errors.push(`Milestone ${point.id} is out of order.`);
    }
    previousSort = point.sort ?? previousSort;
    if (point.date != null && (typeof point.date !== "string" || !DAY.test(point.date))) {
      errors.push(`Milestone ${point.id} has a bad date.`);
    }
    if (point.date == null && (typeof point.dateLabel !== "string" || point.dateLabel.length === 0)) {
      errors.push(`Milestone ${point.id} needs a date or a dateLabel. Do not invent a day.`);
    }
    if (!KINDS.includes(point.kind)) errors.push(`Milestone ${point.id} has an unknown kind.`);
    if (typeof point.title !== "string" || typeof point.body !== "string" || point.body.length < 20) {
      errors.push(`Milestone ${point.id} needs a title and a body.`);
    }
    if (point.kind === "snapshot" && !monthIds.has(String(point.monthId))) {
      errors.push(`Snapshot ${point.id} needs a monthId that exists.`);
    }
    if (point.monthId && !monthIds.has(point.monthId)) {
      errors.push(`Milestone ${point.id} cites unknown month "${point.monthId}".`);
    }
    if (!Array.isArray(point.sourceIds) || point.sourceIds.length === 0) {
      errors.push(`Milestone ${point.id} needs sourceIds.`);
    } else {
      for (const sourceId of point.sourceIds) {
        if (!sourceIds.has(sourceId)) errors.push(`Milestone ${point.id} cites unknown source "${sourceId}".`);
      }
    }
  }

  return errors;
}
