export type GoalCategory =
  | "car"
  | "tech"
  | "travel"
  | "education"
  | "emergency"
  | "home"
  | "lifestyle"
  | "other";

export type ContributionFrequency = "weekly" | "monthly";
export type GoalStatus = "active" | "completed";

export interface SupabaseGoalRow {
  id: string;
  name: string;
  category: string;
  target_amount: number | string;
  current_savings: number | string;
  contribution_amount: number | string;
  contribution_frequency: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupabaseContributionRow {
  id: string;
  goal_id: string;
  amount: number | string;
  note: string | null;
  created_at: string;
}

export interface ComputedGoal {
  id: string;
  name: string;
  category: GoalCategory;
  targetAmount: number;
  currentSavings: number;
  contributionAmount: number;
  contributionFrequency: ContributionFrequency;
  remainingAmount: number;
  progressPercent: number;
  estimatedCompletionDate: string | null;
  estimatedPeriodsRemaining: number | null;
  status: GoalStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FormattedContribution {
  id: string;
  goalId: string;
  amount: number;
  note: string | null;
  createdAt: string;
}

const VALID_CATEGORIES = new Set<GoalCategory>([
  "car",
  "tech",
  "travel",
  "education",
  "emergency",
  "home",
  "lifestyle",
  "other",
]);

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function normalizeMonthlyContribution(
  amount: number,
  frequency: ContributionFrequency,
): number {
  return roundCurrency(frequency === "weekly" ? (amount * 52) / 12 : amount);
}

export function normalizeWeeklyContribution(
  amount: number,
  frequency: ContributionFrequency,
): number {
  return roundCurrency(frequency === "monthly" ? (amount * 12) / 52 : amount);
}

export function estimateCompletionDate(
  remainingAmount: number,
  contributionAmount: number,
  frequency: ContributionFrequency,
  fromDate: Date = new Date(),
): { estimatedCompletionDate: string | null; estimatedPeriodsRemaining: number | null } {
  if (remainingAmount <= 0) {
    return {
      estimatedCompletionDate: fromDate.toISOString().split("T")[0] ?? null,
      estimatedPeriodsRemaining: 0,
    };
  }

  if (contributionAmount <= 0) {
    return {
      estimatedCompletionDate: null,
      estimatedPeriodsRemaining: null,
    };
  }

  const periods = Math.ceil(remainingAmount / contributionAmount);
  const targetDate = new Date(fromDate.getTime());

  if (frequency === "weekly") {
    targetDate.setUTCDate(targetDate.getUTCDate() + periods * 7);
  } else {
    targetDate.setUTCMonth(targetDate.getUTCMonth() + periods);
  }

  return {
    estimatedCompletionDate: targetDate.toISOString().split("T")[0] ?? null,
    estimatedPeriodsRemaining: periods,
  };
}

export function formatGoalRow(row: SupabaseGoalRow): ComputedGoal {
  const targetAmount = roundCurrency(Number(row.target_amount) || 0);
  const currentSavings = roundCurrency(Math.max(0, Number(row.current_savings) || 0));
  const contributionAmount = roundCurrency(Math.max(0, Number(row.contribution_amount) || 0));
  const contributionFrequency: ContributionFrequency =
    row.contribution_frequency === "weekly" ? "weekly" : "monthly";
  const category: GoalCategory = VALID_CATEGORIES.has(row.category as GoalCategory)
    ? (row.category as GoalCategory)
    : "other";

  const remainingAmount = roundCurrency(Math.max(0, targetAmount - currentSavings));
  const progressPercent =
    targetAmount > 0
      ? roundCurrency(Math.min(100, (currentSavings / targetAmount) * 100))
      : 0;
  const status: GoalStatus = remainingAmount <= 0 ? "completed" : "active";

  const { estimatedCompletionDate, estimatedPeriodsRemaining } = estimateCompletionDate(
    remainingAmount,
    contributionAmount,
    contributionFrequency,
  );

  return {
    id: row.id,
    name: row.name,
    category,
    targetAmount,
    currentSavings,
    contributionAmount,
    contributionFrequency,
    remainingAmount,
    progressPercent,
    estimatedCompletionDate,
    estimatedPeriodsRemaining,
    status,
    notes: row.notes ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function formatContributionRow(row: SupabaseContributionRow): FormattedContribution {
  return {
    id: row.id,
    goalId: row.goal_id,
    amount: roundCurrency(Number(row.amount) || 0),
    note: row.note ?? null,
    createdAt: row.created_at,
  };
}
