import type { ProblemImportEntry } from "../utils/problemImport";
export type PlanSource =
  | { kind: "preset"; preset_id: string }
  | { kind: "topic"; topic_id: number }
  | { kind: "quick" };
export type PlanDraft = PlanSource & {
  title?: string;
  platform?: string;
  problem_keys?: string;
  problem_entries?: ProblemImportEntry[];
  existing_dates?: "preserve" | "replace";
  schedule: {
    start_date: string;
    count: number;
    days: number;
    training_dates?: string[];
  } | null;
  selection?: string[];
};
export type PlanPreview = {
  title: string;
  topic_id: number | null;
  scheduled: number;
  created_tasks: number;
  updated_tasks: number;
  preview_token: string;
  rows: {
    key: string;
    title: string;
    state: string;
    due_date: string | null;
    previous_due_date?: string;
  }[];
};
export type PlanResult = {
  focus_day?: string;
  arranged: boolean;
  topic_id: number;
  title: string;
  scheduled: number;
  created_tasks: number;
  updated_tasks: number;
  replayed: boolean;
};
export type TrainingCalendarDay = {
  day: string;
  total: number;
  open: number;
  solved: number;
  archived: number;
};
export type TrainingCalendarData = {
  month: string;
  today: string;
  timezone: string;
  topic: { id: number; title: string } | null;
  days: TrainingCalendarDay[];
};
export function beijingDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
