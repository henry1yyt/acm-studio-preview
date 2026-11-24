import { previewRequest } from "../preview/service";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export interface PersonalEventDraft {
  title: string;
  platform: string;
  contest_ref: string;
  starts_at: number;
  ends_at: number;
  notes: string;
}
export interface OfficialEventDraft {
  draft: PersonalEventDraft;
  titleShortened: boolean;
}

export interface User {
  id: number;
  username: string;
  email?: string;
  email_verified?: boolean;
  display_name: string;
  role: string;
  public_profile: boolean;
  public_activity: boolean;
  is_development_account?: boolean;
}
export interface RankEntry {
  display_name: string;
  rank: number;
  total_ac: number;
  period_ac: number;
}
export interface RankingMeta {
  page: number;
  size: number;
  total: number;
  period: string;
  start: number | null;
  end: number | null;
  timezone: string;
  basis: string;
}
export interface Problem {
  id: number;
  key: string;
  platform: string;
  original_id: string;
  title: string;
  difficulty: number | null;
  tags: string;
  notes: string;
  solved: boolean;
}
export interface Stats {
  diagnostics?: TagDiagnostics;
  total_ac: number;
  today_ac: number;
  week_ac: number;
  month_ac: number;
  problem_count: number;
  submission_count: number;
  daily: { date: string; count: number }[];
  platforms: Record<string, number>;
  tags: Record<string, number>;
  difficulty: Record<string, number>;
  filters: { platform: string; days: number; start: number; end: number };
  window: {
    ac: number;
    submission_count: number;
    platforms: Record<string, number>;
    tags: Record<string, number>;
    difficulty: Record<string, number>;
    breakdown_limit: number;
  };
}
export interface DiagnosticCounts {
  attempted_problems: number;
  solved_problems: number;
  newly_solved_problems: number;
  unresolved_problems: number;
  submission_count: number;
  ac_submission_count: number;
  manual_count: number;
  codeforces_count: number;
  other_source_count: number;
}
export interface TagDiagnostics {
  basis: "recorded_attempts_and_lifetime_first_ac";
  summary: DiagnosticCounts;
  untagged: DiagnosticCounts;
  tag_count: number;
  limit: number;
  tags: (DiagnosticCounts & { tag: string })[];
}
export interface TrainingTask {
  id: number;
  problem_id: number;
  key: string;
  title: string;
  notes: string;
  due_date: string | null;
  archived: boolean;
  solved: boolean;
  first_ac_at: number | null;
  observed_at: number | null;
  status: "open" | "solved" | "archived";
  deadline_state: "overdue" | "today" | "scheduled" | null;
  version: number;
  created_at: number;
  updated_at: number;
}
export interface PlatformAccount {
  id: number;
  enabled: boolean;
  binding_version: number;
  sync_ready: boolean;
  binding_state: "verified" | "pending_verification" | "replaced";
  sync_supported: boolean;
  sync_attempt_supported: boolean;
  sync_reason: string | null;
  platform: string;
  handle: string;
  verified: boolean;
  verified_at?: number | null;
  verification_method?: string | null;
  sync_status: string;
  history_complete: boolean;
  next_from: number;
  atcoder_from_second: number;
  sync_source: string | null;
  sync_kind: "submissions" | "solved_snapshot";
  sync_scope: "acm_practice" | "public_submissions" | null;
  last_sync_at: number | null;
  last_attempt_at: number | null;
  error: string | null;
}
export interface VerificationState {
  account_id: number;
  handle: string;
  supported: boolean;
  field: string | null;
  settings_url: string | null;
  unsupported_reason: string | null;
  verified: boolean;
  verified_at: number | null;
  method: string | null;
  active: boolean;
  expires_at: number | null;
  attempts_remaining: number;
  next_check_at: number | null;
  next_start_at: number | null;
  last_result: string;
  code?: string;
}
export interface RebindingState {
  account_id: number;
  current_handle: string;
  binding_version: number;
  supported: boolean;
  active: boolean;
  target_handle: string | null;
  expires_at: number | null;
  attempts_remaining: number;
  next_check_at: number | null;
  next_start_at: number | null;
  last_result: string;
  rebound: boolean;
  code?: string;
}
export interface StudioPost {
  id: number;
  kind: "announcement" | "activity";
  title: string;
  body: string;
  event_date: string | null;
  status: "draft" | "published" | "archived";
  version: number;
  published_at: number | null;
}
export interface SyncTask {
  id: number;
  account_id: number;
  platform: string;
  handle: string;
  status: string;
  pages: number;
  fetched: number;
  imported: number;
  updated: number;
  skipped: number;
  failures: number;
  new_ac: number;
  error: string | null;
  next_run_at: number;
}
export interface SyncBatch {
  id: number;
  trigger: "manual" | "scheduled";
  status: string;
  cancel_requested: boolean;
  created_at: number;
  new_ac: number;
  counts: Record<string, number>;
  tasks: SyncTask[];
}
export interface SyncSchedule {
  account_id: number;
  platform: string;
  handle: string;
  binding_version: number;
  supported: boolean;
  account_enabled: boolean;
  account_verified?: boolean;
  enabled: boolean;
  daily_time: string;
  timezone: string;
  next_run_at: number | null;
  retry_at: number | null;
  last_queued_at: number | null;
  last_batch_id: number | null;
  last_batch_status: string | null;
  last_result: string;
  last_error: string | null;
}
export async function request<
  T,
  M = { page: number; size: number; total: number },
>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<{ data: T; meta?: M }> {
  return previewRequest(path, method, body) as { data: T; meta?: M };
}

export interface RecoveryProblem {
  problem_id: number;
  key: string;
  platform: string;
  title: string;
  notes: string;
  attempt_count: number;
  last_verdict: string;
  last_submitted_at: number;
  last_source: string;
  last_external_verdict: string | null;
  plan_id: number | null;
  plan_archived: boolean | null;
}

export interface ReviewProblem {
  problem_id: number;
  platform: string;
  key: string;
  title: string;
  notes: string;
}
export interface OfficialContestPreview {
  contest_id: number;
  snapshot: string;
  source: string;
  coverage: string;
  fetched_at: number;
  expires_at: number;
  contest: {
    name: string;
    type: string;
    phase: string;
    starts_at: number | null;
    ends_at: number | null;
    duration_seconds: number;
    url: string;
  };
  problems: {
    index: string;
    original_id: string;
    title: string;
    difficulty: number | null;
    tags: string;
  }[];
}
export interface ReviewOfficialState {
  review_id: number;
  version: number;
  updated_at: number;
  archived: boolean;
  official_contest:
    | (Omit<OfficialContestPreview, "snapshot" | "expires_at"> & {
        source_snapshot: string;
        bound_at: number;
      })
    | null;
}
export interface ContestReview {
  preview_hash?: string;
  id: number;
  title: string;
  platform: string;
  contest_ref: string;
  held_on: string;
  summary: string;
  lessons: string;
  next_steps: string;
  problems: ReviewProblem[];
  archived: boolean;
  version: number;
  created_at: number;
  updated_at: number;
}

export interface ReviewStanding {
  review_id: number;
  review_version: number;
  contest_id: number;
  contest_name: string;
  contest_type: string;
  source: string;
  coverage: string;
  fetched_at: number;
  metadata_changed: boolean;
  account: {
    id: number;
    handle: string;
    binding_version: number;
    verified: boolean;
  };
  standing: {
    participant_type: "CONTESTANT";
    team_result: boolean;
    rank: number;
    points: number;
    penalty: number;
    successful_hacks: number;
    unsuccessful_hacks: number;
    last_score_submission_seconds: number | null;
    problems: {
      index: string;
      original_id: string;
      title: string;
      points: number;
      penalty: number | null;
      rejected_attempts: number;
      result_type: string;
      best_submission_seconds: number | null;
    }[];
  } | null;
}

export interface TrainingTopic {
  id: number;
  title: string;
  description: string;
  archived: boolean;
  version: number;
  created_at: number;
  updated_at: number;
  total_problems: number;
  solved_problems: number;
}
export interface TopicProblem extends ReviewProblem {
  solved: boolean;
  first_ac_at: number | null;
  plan_id: number | null;
  plan_archived: boolean | null;
}
export interface TopicDetail extends TrainingTopic {
  problems: TopicProblem[];
  as_of: number;
}

export interface TeamInfo {
  id: number;
  title: string;
  description: string;
  archived: boolean;
  version: number;
  created_at: number;
  updated_at: number;
  role: "owner" | "admin" | "member";
  member_count: number;
}
export interface TeamMember {
  user_id: number;
  username: string;
  display_name: string;
  role: "owner" | "admin" | "member";
  joined_at: number;
}
export interface TeamDetail extends TeamInfo {
  members: TeamMember[];
  invitation?: {
    active: boolean;
    expires_at: number | null;
    next_create_at: number;
  };
}
export interface TeamEvent {
  id: number;
  actor_id: number | null;
  subject_user_id: number | null;
  action: string;
  team_version: number;
  created_at: number;
}

export interface TeamAssignment {
  id: number;
  team_id: number;
  assignee_id: number;
  assignee_name: string;
  platform: string;
  original_id: string;
  title: string;
  notes: string;
  due_date: string | null;
  archived: boolean;
  version: number;
  response: string;
  can_respond: boolean;
  problem_id: number | null;
  solved: boolean | null;
  first_ac_at: number | null;
  first_ac_source: string | null;
  deadline_state: string | null;
  created_at: number;
  updated_at: number;
}

export interface SharedTopic {
  id: number;
  team_id: number;
  title: string;
  description: string;
  archived: boolean;
  version: number;
  created_at: number;
  updated_at: number;
  total_problems: number;
  my_topic_id: number | null;
}
export interface SharedTopicDetail extends SharedTopic {
  problems: {
    position: number;
    platform: string;
    original_id: string;
    title: string;
    notes: string;
  }[];
}

export interface TopicRound {
  id: number;
  topic_id: number;
  sequence: number;
  title: string;
  description: string;
  status: "active" | "finished" | "cancelled";
  started_at: number;
  closed_at: number | null;
  version: number;
  total_problems: number;
  solved_problems: number;
  attempt_count: number;
}
export interface RoundDetail extends TopicRound {
  as_of: number;
  problems: {
    position: number;
    problem_id: number | null;
    platform: string;
    original_id: string;
    title: string;
    notes: string;
    solved: boolean;
    unavailable: boolean;
    attempt_count: number;
    first_ac_at: number | null;
    first_ac_source: string | null;
  }[];
}

export interface RoundListMeta {
  page: number;
  size: number;
  total: number;
  active_round_id: number | null;
  max_per_topic: number;
  max_per_user: number;
  as_of: number;
  timezone: string;
}

export interface SharedReview {
  id: number;
  team_id: number;
  title: string;
  platform: string;
  contest_ref: string;
  held_on: string;
  archived: boolean;
  version: number;
  created_at: number;
  updated_at: number;
  author_name: string;
  is_author: boolean;
  can_archive: boolean;
  total_problems: number;
}
export interface SharedReviewDetail extends SharedReview {
  summary: string;
  lessons: string;
  next_steps: string;
  problems: SharedTopicDetail["problems"];
}

export interface ReviewAnalysis {
  review_id: number;
  review_version: number;
  title: string;
  held_on: string;
  started_at: number;
  ended_at: number;
  effective_end: number;
  as_of: number;
  timezone: string;
  basis: string;
  summary: {
    selected_problems: number;
    attempted_problems: number;
    ac_problems: number;
    unattempted_problems: number;
    attempted_without_ac: number;
    submission_count: number;
    ac_submission_count: number;
    manual_count: number;
    codeforces_count: number;
    other_source_count: number;
  };
  problems: {
    problem_id: number;
    position: number;
    platform: string;
    original_id: string;
    title: string;
    attempt_count: number;
    verdicts: Record<string, number>;
    manual_count: number;
    codeforces_count: number;
    other_source_count: number;
    first_ac_at: number | null;
    first_ac_source: string | null;
    first_ac_elapsed_seconds: number | null;
    prior_first_ac_at: number | null;
    post_window_first_ac_at: number | null;
  }[];
}

export type OfficialReviewAnalysis = Omit<
  ReviewAnalysis,
  "held_on" | "effective_end" | "problems"
> & {
  contest_id: number;
  contest_name: string;
  contest_type: string;
  fetched_at: number;
  bound_at: number;
  end_exclusive: true;
  summary: ReviewAnalysis["summary"] & { tracked_problems: number };
  problems: (Omit<ReviewAnalysis["problems"][number], "problem_id"> & {
    problem_id: number | null;
    index: string;
  })[];
};
