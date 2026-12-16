import milestonesFile from "../../data/milestones.json" with { type: "json" };
import monthsFile from "../../data/months.json" with { type: "json" };
import sourcesFile from "../../data/sources.json" with { type: "json" };
import { validateData } from "./validate.ts";
import type { Milestone, MonthsFile, SourceEntry } from "./types.ts";

export interface LoadedData {
  ok: true;
  monthsFile: MonthsFile;
  sources: SourceEntry[];
  sourcesById: Map<string, SourceEntry>;
  milestones: Milestone[];
}

export interface FailedData {
  ok: false;
  errors: string[];
}

export function loadData(): LoadedData | FailedData {
  const errors = validateData(monthsFile, sourcesFile, milestonesFile);
  if (errors.length > 0) return { ok: false, errors };
  const sources = (sourcesFile as { sources: SourceEntry[] }).sources;
  return {
    ok: true,
    monthsFile: monthsFile as MonthsFile,
    sources,
    sourcesById: new Map(sources.map((source) => [source.id, source])),
    milestones: (milestonesFile as { milestones: Milestone[] }).milestones,
  };
}
