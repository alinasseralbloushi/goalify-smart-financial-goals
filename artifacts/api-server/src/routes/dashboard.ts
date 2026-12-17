import { Router, type IRouter } from "express";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";
import { getSupabaseClient, SupabaseConfigError } from "../lib/supabase";
import {
  formatGoalRow,
  normalizeMonthlyContribution,
  normalizeWeeklyContribution,
  roundCurrency,
  type ComputedGoal,
  type GoalCategory,
  type SupabaseContributionRow,
  type SupabaseGoalRow,
} from "../lib/goalCalculations";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  try {
    const supabase = getSupabaseClient();
    const [{ data: goalsData, error: goalsError }, { data: contribsData, error: contribsError }] =
      await Promise.all([
        supabase
          .from("goalify_goals")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("goalify_contributions")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

    if (goalsError) {
      req.log.error({ err: goalsError }, "Failed to fetch goals for dashboard summary");
      res.status(500).json({ error: `Database error: ${goalsError.message}` });
      return;
    }

    if (contribsError) {
      req.log.error({ err: contribsError }, "Failed to fetch contributions for dashboard summary");
      res.status(500).json({ error: `Database error: ${contribsError.message}` });
      return;
    }

    const goals = ((goalsData ?? []) as SupabaseGoalRow[]).map(formatGoalRow);
    const goalNameMap = new Map<string, string>(goals.map((g) => [g.id, g.name]));

    const activeGoalsList = goals.filter((g) => g.status === "active");
    const completedGoalsList = goals.filter((g) => g.status === "completed");

    const totalSaved = roundCurrency(goals.reduce((sum, g) => sum + g.currentSavings, 0));
    const totalTarget = roundCurrency(goals.reduce((sum, g) => sum + g.targetAmount, 0));
    const totalRemaining = roundCurrency(goals.reduce((sum, g) => sum + g.remainingAmount, 0));
    const overallProgressPercent =
      totalTarget > 0 ? roundCurrency(Math.min(100, (totalSaved / totalTarget) * 100)) : 0;

    const projectedMonthlySavings = roundCurrency(
      activeGoalsList.reduce(
        (sum, g) => sum + normalizeMonthlyContribution(g.contributionAmount, g.contributionFrequency),
        0,
      ),
    );
    const projectedWeeklySavings = roundCurrency(
      activeGoalsList.reduce(
        (sum, g) => sum + normalizeWeeklyContribution(g.contributionAmount, g.contributionFrequency),
        0,
      ),
    );

    let nextMilestoneGoal: ComputedGoal | null = null;
    if (activeGoalsList.length > 0) {
      nextMilestoneGoal = [...activeGoalsList].sort((a, b) => {
        if (a.estimatedCompletionDate && b.estimatedCompletionDate) {
          return a.estimatedCompletionDate.localeCompare(b.estimatedCompletionDate);
        }
        return b.progressPercent - a.progressPercent;
      })[0] ?? null;
    }

    const recentContributions = ((contribsData ?? []) as SupabaseContributionRow[]).map((row) => ({
      id: row.id,
      goalId: row.goal_id,
      goalName: goalNameMap.get(row.goal_id) ?? "Financial Goal",
      amount: roundCurrency(Number(row.amount) || 0),
      note: row.note ?? null,
      createdAt: row.created_at,
    }));

    const categoryMap = new Map<
      GoalCategory,
      { category: GoalCategory; totalSaved: number; totalTarget: number; goalCount: number }
    >();

    for (const g of goals) {
      const existing = categoryMap.get(g.category);
      if (existing) {
        existing.totalSaved = roundCurrency(existing.totalSaved + g.currentSavings);
        existing.totalTarget = roundCurrency(existing.totalTarget + g.targetAmount);
        existing.goalCount += 1;
      } else {
        categoryMap.set(g.category, {
          category: g.category,
          totalSaved: g.currentSavings,
          totalTarget: g.targetAmount,
          goalCount: 1,
        });
      }
    }

    const categoryBreakdown = Array.from(categoryMap.values()).sort(
      (a, b) => b.totalTarget - a.totalTarget,
    );

    res.json(
      GetDashboardSummaryResponse.parse({
        totalGoals: goals.length,
        activeGoals: activeGoalsList.length,
        completedGoals: completedGoalsList.length,
        totalSaved,
        totalTarget,
        totalRemaining,
        overallProgressPercent,
        projectedMonthlySavings,
        projectedWeeklySavings,
        nextMilestoneGoal,
        recentContributions,
        categoryBreakdown,
        databaseConnected: true,
        databaseProvider: "Supabase",
      }),
    );
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error building dashboard summary");
    res.status(500).json({ error: "Failed to load dashboard summary" });
  }
});

export default router;
