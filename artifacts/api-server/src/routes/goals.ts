import { Router, type IRouter } from "express";
import {
  AddContributionBody,
  AddContributionParams,
  AddContributionResponse,
  CreateGoalBody,
  CreateGoalResponse,
  DeleteGoalParams,
  DeleteGoalResponse,
  GetGoalParams,
  GetGoalResponse,
  ListContributionsParams,
  ListContributionsResponse,
  ListGoalsResponse,
  UpdateGoalBody,
  UpdateGoalParams,
  UpdateGoalResponse,
} from "@workspace/api-zod";
import { getSupabaseClient, SupabaseConfigError } from "../lib/supabase";
import {
  formatContributionRow,
  formatGoalRow,
  roundCurrency,
  type SupabaseContributionRow,
  type SupabaseGoalRow,
} from "../lib/goalCalculations";

const router: IRouter = Router();

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

router.get("/goals", async (req, res): Promise<void> => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("goalify_goals")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      req.log.error({ err: error }, "Failed to fetch goals from Supabase");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    const goals = ((data ?? []) as SupabaseGoalRow[]).map(formatGoalRow);
    res.json(ListGoalsResponse.parse(goals));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error listing goals");
    res.status(500).json({ error: "Failed to load financial goals" });
  }
});

router.post("/goals", async (req, res): Promise<void> => {
  const parsed = CreateGoalBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid goal creation payload");
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid goal input" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const now = new Date().toISOString();
    const insertPayload = {
      name: parsed.data.name.trim(),
      category: parsed.data.category,
      target_amount: roundCurrency(parsed.data.targetAmount),
      current_savings: roundCurrency(parsed.data.currentSavings),
      contribution_amount: roundCurrency(parsed.data.contributionAmount),
      contribution_frequency: parsed.data.contributionFrequency,
      notes: parsed.data.notes?.trim() || null,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from("goalify_goals")
      .insert(insertPayload)
      .select("*")
      .single();

    if (error || !data) {
      req.log.error({ err: error }, "Failed to insert goal in Supabase");
      res.status(500).json({ error: `Database error: ${error?.message ?? "Insert failed"}` });
      return;
    }

    const createdRow = data as SupabaseGoalRow;

    if (insertPayload.current_savings > 0) {
      const { error: contribErr } = await supabase.from("goalify_contributions").insert({
        goal_id: createdRow.id,
        amount: insertPayload.current_savings,
        note: "Initial savings balance",
        created_at: now,
      });
      if (contribErr) {
        req.log.warn({ err: contribErr }, "Failed to log initial savings contribution");
      }
    }

    const goal = formatGoalRow(createdRow);
    res.status(201).json(CreateGoalResponse.parse(goal));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error creating goal");
    res.status(500).json({ error: "Failed to create financial goal" });
  }
});

router.get("/goals/:id", async (req, res): Promise<void> => {
  const params = GetGoalParams.safeParse(req.params);
  if (!params.success || !isValidUuid(params.data.id)) {
    res.status(404).json({ error: "Financial goal not found" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const [{ data: goalData, error: goalError }, { data: contribData, error: contribError }] =
      await Promise.all([
        supabase.from("goalify_goals").select("*").eq("id", params.data.id).maybeSingle(),
        supabase
          .from("goalify_contributions")
          .select("*")
          .eq("goal_id", params.data.id)
          .order("created_at", { ascending: false }),
      ]);

    if (goalError) {
      req.log.error({ err: goalError }, "Failed to fetch goal from Supabase");
      res.status(500).json({ error: `Database error: ${goalError.message}` });
      return;
    }

    if (!goalData) {
      res.status(404).json({ error: "Financial goal not found" });
      return;
    }

    if (contribError) {
      req.log.error({ err: contribError }, "Failed to fetch contributions from Supabase");
      res.status(500).json({ error: `Database error: ${contribError.message}` });
      return;
    }

    const goal = formatGoalRow(goalData as SupabaseGoalRow);
    const contributions = ((contribData ?? []) as SupabaseContributionRow[]).map(
      formatContributionRow,
    );

    res.json(GetGoalResponse.parse({ goal, contributions }));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error loading goal detail");
    res.status(500).json({ error: "Failed to load goal details" });
  }
});

router.patch("/goals/:id", async (req, res): Promise<void> => {
  const params = UpdateGoalParams.safeParse(req.params);
  if (!params.success || !isValidUuid(params.data.id)) {
    res.status(404).json({ error: "Financial goal not found" });
    return;
  }

  const parsed = UpdateGoalBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid goal update payload");
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid goal update" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (parsed.data.name !== undefined) updates["name"] = parsed.data.name.trim();
    if (parsed.data.category !== undefined) updates["category"] = parsed.data.category;
    if (parsed.data.targetAmount !== undefined) {
      updates["target_amount"] = roundCurrency(parsed.data.targetAmount);
    }
    if (parsed.data.currentSavings !== undefined) {
      updates["current_savings"] = roundCurrency(parsed.data.currentSavings);
    }
    if (parsed.data.contributionAmount !== undefined) {
      updates["contribution_amount"] = roundCurrency(parsed.data.contributionAmount);
    }
    if (parsed.data.contributionFrequency !== undefined) {
      updates["contribution_frequency"] = parsed.data.contributionFrequency;
    }
    if (parsed.data.notes !== undefined) {
      updates["notes"] = parsed.data.notes ? parsed.data.notes.trim() : null;
    }

    const { data, error } = await supabase
      .from("goalify_goals")
      .update(updates)
      .eq("id", params.data.id)
      .select("*")
      .maybeSingle();

    if (error) {
      req.log.error({ err: error }, "Failed to update goal in Supabase");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    if (!data) {
      res.status(404).json({ error: "Financial goal not found" });
      return;
    }

    res.json(UpdateGoalResponse.parse(formatGoalRow(data as SupabaseGoalRow)));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error updating goal");
    res.status(500).json({ error: "Failed to update financial goal" });
  }
});

router.delete("/goals/:id", async (req, res): Promise<void> => {
  const params = DeleteGoalParams.safeParse(req.params);
  if (!params.success || !isValidUuid(params.data.id)) {
    res.status(404).json({ error: "Financial goal not found" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("goalify_goals")
      .delete()
      .eq("id", params.data.id)
      .select("id")
      .maybeSingle();

    if (error) {
      req.log.error({ err: error }, "Failed to delete goal from Supabase");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    if (!data) {
      res.status(404).json({ error: "Financial goal not found" });
      return;
    }

    res.json(DeleteGoalResponse.parse({ deleted: true, id: params.data.id }));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error deleting goal");
    res.status(500).json({ error: "Failed to delete financial goal" });
  }
});

router.get("/goals/:id/contributions", async (req, res): Promise<void> => {
  const params = ListContributionsParams.safeParse(req.params);
  if (!params.success || !isValidUuid(params.data.id)) {
    res.status(404).json({ error: "Financial goal not found" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const { data: existingGoal, error: goalErr } = await supabase
      .from("goalify_goals")
      .select("id")
      .eq("id", params.data.id)
      .maybeSingle();

    if (goalErr) {
      req.log.error({ err: goalErr }, "Failed to check goal existence");
      res.status(500).json({ error: `Database error: ${goalErr.message}` });
      return;
    }

    if (!existingGoal) {
      res.status(404).json({ error: "Financial goal not found" });
      return;
    }

    const { data, error } = await supabase
      .from("goalify_contributions")
      .select("*")
      .eq("goal_id", params.data.id)
      .order("created_at", { ascending: false });

    if (error) {
      req.log.error({ err: error }, "Failed to list contributions");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    const contributions = ((data ?? []) as SupabaseContributionRow[]).map(
      formatContributionRow,
    );
    res.json(ListContributionsResponse.parse(contributions));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error listing contributions");
    res.status(500).json({ error: "Failed to load contributions" });
  }
});

router.post("/goals/:id/contributions", async (req, res): Promise<void> => {
  const params = AddContributionParams.safeParse(req.params);
  if (!params.success || !isValidUuid(params.data.id)) {
    res.status(404).json({ error: "Financial goal not found" });
    return;
  }

  const parsed = AddContributionBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid contribution payload");
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid contribution amount" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const { data: existingGoal, error: fetchError } = await supabase
      .from("goalify_goals")
      .select("*")
      .eq("id", params.data.id)
      .maybeSingle();

    if (fetchError) {
      req.log.error({ err: fetchError }, "Failed to load goal for contribution");
      res.status(500).json({ error: `Database error: ${fetchError.message}` });
      return;
    }

    if (!existingGoal) {
      res.status(404).json({ error: "Financial goal not found" });
      return;
    }

    const now = new Date().toISOString();
    const amount = roundCurrency(parsed.data.amount);
    const currentGoalRow = existingGoal as SupabaseGoalRow;
    const newSavings = roundCurrency((Number(currentGoalRow.current_savings) || 0) + amount);

    const { data: contribData, error: contribErr } = await supabase
      .from("goalify_contributions")
      .insert({
        goal_id: params.data.id,
        amount,
        note: parsed.data.note?.trim() || null,
        created_at: now,
      })
      .select("*")
      .single();

    if (contribErr || !contribData) {
      req.log.error({ err: contribErr }, "Failed to insert contribution");
      res.status(500).json({ error: `Database error: ${contribErr?.message ?? "Insert failed"}` });
      return;
    }

    const { data: updatedGoalData, error: updateErr } = await supabase
      .from("goalify_goals")
      .update({
        current_savings: newSavings,
        updated_at: now,
      })
      .eq("id", params.data.id)
      .select("*")
      .single();

    if (updateErr || !updatedGoalData) {
      req.log.error({ err: updateErr }, "Failed to update goal savings after contribution");
      res.status(500).json({ error: `Database error: ${updateErr?.message ?? "Update failed"}` });
      return;
    }

    res.status(201).json(
      AddContributionResponse.parse({
        contribution: formatContributionRow(contribData as SupabaseContributionRow),
        goal: formatGoalRow(updatedGoalData as SupabaseGoalRow),
      }),
    );
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error adding contribution");
    res.status(500).json({ error: "Failed to record savings contribution" });
  }
});

export default router;
