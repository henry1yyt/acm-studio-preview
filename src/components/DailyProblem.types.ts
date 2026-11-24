export type Daily = {
  day: string;
  title: string;
  problem_url: string;
  problem_text: string;
  solution: string | null;
  solution_state: "locked" | "available" | "pending";
  solution_release_at: number;
  enabled?: boolean;
  version?: number;
  editing_state?: "empty" | "draft" | "complete";
  my_state?: "passed" | "attempted" | "not_started" | "unknown";
  my_state_note?: string;
  my_checked_at?: number | null;
};
