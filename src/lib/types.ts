export const CATEGORY_ORDER = ["never", "free", "paid", "coding"] as const;

export type CategoryId = (typeof CATEGORY_ORDER)[number];
export type ScenarioName = "low" | "central" | "high";
export type Basis = "original-chart" | "estimate" | "reported" | "interpolated";
export type MilestoneKind = "snapshot" | "measurement" | "context";

export interface Category {
  id: CategoryId;
  name: string;
  color: string;
  ink: string;
}

export interface ScenarioInput {
  users: number;
  paid: number;
  coding: number;
}

export type CountMap = Record<CategoryId, number>;
export type LabelMap = Record<CategoryId, string>;

export interface MonthEntry {
  id: string;
  label: string;
  shortLabel: string;
  date: string;
  basis: Basis;
  estimate: boolean;
  populationMillions: number;
  populationLabel: string;
  perDotLabel: string;
  title: string;
  subtitle: string;
  note: string;
  sourceIds: string[];
  dots?: CountMap;
  labels?: LabelMap;
  scenarios?: Record<ScenarioName, ScenarioInput>;
}

export interface MonthsFile {
  dotTotal: number;
  categories: Category[];
  months: MonthEntry[];
}

export interface SourceEntry {
  id: string;
  title: string;
  publisher: string;
  date: string | null;
  dateLabel: string;
  url: string;
}

export interface Milestone {
  id: string;
  date: string | null;
  dateLabel: string | null;
  sort: string;
  sortNote?: string;
  kind: MilestoneKind;
  monthId: string | null;
  title: string;
  body: string;
  sourceIds: string[];
}

export interface ResolvedMonth {
  month: MonthEntry;
  scenario: ScenarioName | null;
  people: CountMap | null;
  dots: CountMap;
  labels: LabelMap;
  ranges: CountMap | null;
  rangeHigh: CountMap | null;
}

export const SCENARIO_NAMES: ScenarioName[] = ["low", "central", "high"];

export const SCENARIO_LABEL: Record<ScenarioName, string> = {
  low: "Low",
  central: "Central",
  high: "High",
};

export const BASIS_LABEL: Record<Basis, string> = {
  "original-chart": "Original chart",
  estimate: "Estimate",
  reported: "Reported",
  interpolated: "Interpolated",
};
