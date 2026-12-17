import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  ClearAssistantMessagesResponse,
  GenerateSavingsPlanBody,
  GenerateSavingsPlanResponse,
  ListAssistantMessagesResponse,
  SendAssistantMessageBody,
  SendAssistantMessageResponse,
} from "@workspace/api-zod";
import { getSupabaseClient, SupabaseConfigError } from "../lib/supabase";
import {
  formatGoalRow,
  normalizeMonthlyContribution,
  normalizeWeeklyContribution,
  roundCurrency,
  type ComputedGoal,
  type SupabaseContributionRow,
  type SupabaseGoalRow,
} from "../lib/goalCalculations";

const router: IRouter = Router();

interface SupabaseMessageRow {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

function formatGoalsContextForAI(
  goals: ComputedGoal[],
  recentContributions: SupabaseContributionRow[],
): string {
  if (goals.length === 0) {
    return "The user has not created any financial goals yet.";
  }

  const totalSaved = roundCurrency(goals.reduce((s, g) => s + g.currentSavings, 0));
  const totalTarget = roundCurrency(goals.reduce((s, g) => s + g.targetAmount, 0));
  const totalRemaining = roundCurrency(goals.reduce((s, g) => s + g.remainingAmount, 0));
  const goalNameById = new Map(goals.map((g) => [g.id, g.name]));

  const lines = [
    `Today's date: ${new Date().toISOString().split("T")[0]}`,
    `Total goals: ${goals.length} | Total saved: $${totalSaved.toFixed(2)} | Total target: $${totalTarget.toFixed(2)} | Total remaining: $${totalRemaining.toFixed(2)}`,
    "",
    "User's actual financial goals:",
    ...goals.map((g, idx) => {
      const monthly = normalizeMonthlyContribution(g.contributionAmount, g.contributionFrequency);
      const weekly = normalizeWeeklyContribution(g.contributionAmount, g.contributionFrequency);
      return [
        `${idx + 1}. "${g.name}" (id: ${g.id}, category: ${g.category}, status: ${g.status})`,
        `   - Target: $${g.targetAmount.toFixed(2)} | Saved: $${g.currentSavings.toFixed(2)} (${g.progressPercent}%) | Remaining: $${g.remainingAmount.toFixed(2)}`,
        `   - Current plan: $${g.contributionAmount.toFixed(2)} ${g.contributionFrequency} (~$${weekly.toFixed(2)}/wk, ~$${monthly.toFixed(2)}/mo)`,
        `   - Estimated completion date: ${g.estimatedCompletionDate ?? "unknown"}`,
        g.notes ? `   - Notes: ${g.notes}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    }),
  ];

  if (recentContributions.length > 0) {
    lines.push("", "Recent savings contributions:");
    for (const c of recentContributions.slice(0, 6)) {
      const goalName = goalNameById.get(c.goal_id) ?? "Goal";
      lines.push(
        `- $${Number(c.amount).toFixed(2)} toward "${goalName}" on ${c.created_at.split("T")[0]}${c.note ? ` (${c.note})` : ""}`,
      );
    }
  }

  return lines.join("\n");
}

router.post("/assistant/plan", async (req, res): Promise<void> => {
  const parsed = GenerateSavingsPlanBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid savings plan request");
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const [{ data: goalsData, error: goalsErr }, { data: contribsData }] = await Promise.all([
      supabase.from("goalify_goals").select("*").order("created_at", { ascending: false }),
      supabase
        .from("goalify_contributions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (goalsErr) {
      req.log.error({ err: goalsErr }, "Failed to fetch goals for AI savings plan");
      res.status(500).json({ error: `Database error: ${goalsErr.message}` });
      return;
    }

    const allGoals = ((goalsData ?? []) as SupabaseGoalRow[]).map(formatGoalRow);
    const targetGoals = parsed.data.goalId
      ? allGoals.filter((g) => g.id === parsed.data.goalId)
      : allGoals;

    const contextText = formatGoalsContextForAI(
      targetGoals,
      (contribsData ?? []) as SupabaseContributionRow[],
    );

    const budgetLines: string[] = [];
    if (parsed.data.monthlyIncome != null) {
      budgetLines.push(`User reported monthly income: $${parsed.data.monthlyIncome.toFixed(2)}`);
    }
    if (parsed.data.monthlyExpenses != null) {
      budgetLines.push(`User reported monthly expenses: $${parsed.data.monthlyExpenses.toFixed(2)}`);
    }
    if (parsed.data.monthlyIncome != null && parsed.data.monthlyExpenses != null) {
      const surplus = Math.max(0, parsed.data.monthlyIncome - parsed.data.monthlyExpenses);
      budgetLines.push(`Estimated monthly disposable surplus: $${surplus.toFixed(2)}`);
    }
    if (parsed.data.customPrompt?.trim()) {
      budgetLines.push(`User request: ${parsed.data.customPrompt.trim()}`);
    }

    const systemPrompt = `You are Goalify AI, an expert personal finance and smart savings coach for university students, young employees, and ambitious savers.
Analyze the user's ACTUAL financial goals and savings data below, and return ONLY a valid JSON object matching this exact schema:
{
  "summary": "2-3 sentence executive summary grounded in the user's actual dollar amounts and goals",
  "recommendedWeeklySavings": number,
  "recommendedMonthlySavings": number,
  "estimatedTimeSavedDays": integer (non-negative whole number of days saved by adopting your optimized plan across active goals),
  "goalStrategies": [
    {
      "goalId": "exact goal id string from input",
      "goalName": "exact goal name string from input",
      "currentPaceDate": "YYYY-MM-DD or null",
      "optimizedPaceDate": "YYYY-MM-DD or null",
      "suggestedWeeklyAmount": number,
      "suggestedMonthlyAmount": number,
      "actionTip": "specific, practical 1-2 sentence recommendation for this exact goal"
    }
  ],
  "accelerationTips": [
    "3 to 5 specific, actionable tips referencing the user's real numbers and explaining how to reach their goals faster"
  ]
}

Rules:
- Base every number on the real goals provided. Never invent fake goals.
- If the user has 0 goals, return goalStrategies: [], realistic starter weekly/monthly amounts based on their income/expenses (or $50/week and $215/month if not provided), estimatedTimeSavedDays: 0, and practical onboarding tips.
- Keep suggested weekly and monthly amounts realistic for students and young employees.
- All dates must be YYYY-MM-DD format or null.
- Never use emojis.`;

    const userPrompt = [contextText, ...budgetLines].join("\n\n");

    const completion = await openai.chat.completions.create({
      model: "gpt-6.1-sol",
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      throw new Error("AI assistant returned an empty response");
    }

    const parsedJson = JSON.parse(rawContent) as Record<string, unknown>;
    const rawStrategies = Array.isArray(parsedJson["goalStrategies"])
      ? (parsedJson["goalStrategies"] as Record<string, unknown>[])
      : [];

    const validResponse = GenerateSavingsPlanResponse.parse({
      summary:
        typeof parsedJson["summary"] === "string"
          ? parsedJson["summary"]
          : "Here is your personalized Goalify savings plan based on your active financial goals.",
      recommendedWeeklySavings: roundCurrency(
        Math.max(0, Number(parsedJson["recommendedWeeklySavings"]) || 0),
      ),
      recommendedMonthlySavings: roundCurrency(
        Math.max(0, Number(parsedJson["recommendedMonthlySavings"]) || 0),
      ),
      estimatedTimeSavedDays: Math.max(
        0,
        Math.round(Number(parsedJson["estimatedTimeSavedDays"]) || 0),
      ),
      goalStrategies: rawStrategies.map((s) => ({
        goalId: String(s["goalId"] ?? ""),
        goalName: String(s["goalName"] ?? "Goal"),
        currentPaceDate: typeof s["currentPaceDate"] === "string" ? s["currentPaceDate"] : null,
        optimizedPaceDate:
          typeof s["optimizedPaceDate"] === "string" ? s["optimizedPaceDate"] : null,
        suggestedWeeklyAmount: roundCurrency(
          Math.max(0, Number(s["suggestedWeeklyAmount"]) || 0),
        ),
        suggestedMonthlyAmount: roundCurrency(
          Math.max(0, Number(s["suggestedMonthlyAmount"]) || 0),
        ),
        actionTip: String(s["actionTip"] ?? "Maintain consistent weekly deposits."),
      })),
      accelerationTips: Array.isArray(parsedJson["accelerationTips"])
        ? parsedJson["accelerationTips"].map((t) => String(t)).slice(0, 6)
        : [],
      generatedAt: new Date().toISOString(),
    });

    res.json(validResponse);
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Failed to generate AI savings plan");
    res.status(500).json({ error: "Failed to generate personalized savings plan. Please try again." });
  }
});

router.get("/assistant/messages", async (req, res): Promise<void> => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("goalify_ai_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) {
      req.log.error({ err: error }, "Failed to load assistant messages from Supabase");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    const messages = ((data ?? []) as SupabaseMessageRow[]).map((row) => ({
      id: row.id,
      role: row.role === "user" ? ("user" as const) : ("assistant" as const),
      content: row.content,
      createdAt: row.created_at,
    }));

    res.json(ListAssistantMessagesResponse.parse(messages));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error listing assistant messages");
    res.status(500).json({ error: "Failed to load assistant messages" });
  }
});

router.post("/assistant/chat", async (req, res): Promise<void> => {
  const parsed = SendAssistantMessageBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid assistant chat payload");
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Message cannot be empty" });
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const [
      { data: goalsData, error: goalsErr },
      { data: contribsData },
      { data: historyData },
    ] = await Promise.all([
      supabase.from("goalify_goals").select("*").order("created_at", { ascending: false }),
      supabase
        .from("goalify_contributions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("goalify_ai_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    if (goalsErr) {
      req.log.error({ err: goalsErr }, "Failed to fetch goals for AI chat");
      res.status(500).json({ error: `Database error: ${goalsErr.message}` });
      return;
    }

    const goals = ((goalsData ?? []) as SupabaseGoalRow[]).map(formatGoalRow);
    const contextText = formatGoalsContextForAI(
      goals,
      (contribsData ?? []) as SupabaseContributionRow[],
    );

    const focusedGoal = parsed.data.goalId
      ? goals.find((g) => g.id === parsed.data.goalId)
      : undefined;

    const userText = parsed.data.message.trim();
    const userNow = new Date().toISOString();

    const { data: savedUserMsg, error: userSaveErr } = await supabase
      .from("goalify_ai_messages")
      .insert({
        role: "user",
        content: userText,
        created_at: userNow,
      })
      .select("*")
      .single();

    if (userSaveErr || !savedUserMsg) {
      req.log.error({ err: userSaveErr }, "Failed to save user chat message");
      res.status(500).json({ error: `Database error: ${userSaveErr?.message ?? "Save failed"}` });
      return;
    }

    const priorMessages = ((historyData ?? []) as SupabaseMessageRow[])
      .reverse()
      .map((m) => ({
        role: m.role === "user" ? ("user" as const) : ("assistant" as const),
        content: m.content,
      }));

    const systemPrompt = `You are Goalify AI, a smart, encouraging, and practical financial goal assistant built for university students, young employees, and everyday savers.

Always ground your advice in the user's ACTUAL financial goals and savings data below:
${contextText}
${focusedGoal ? `\nThe user is currently focused on their goal: "${focusedGoal.name}".` : ""}

Guidelines:
- Cite exact goal names, saved amounts, remaining amounts, and estimated dates when helpful.
- Offer concrete weekly and monthly savings adjustments and explain how much faster they can reach their target.
- Keep responses clear, well-structured, concise, and easy to scan using plain text and simple hyphen bullets (do not use markdown bold asterisks ** or markdown pipe tables).
- Never fabricate goals or data that is not listed above.
- Never use emojis.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-6.1-sol",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        ...priorMessages,
        { role: "user", content: userText },
      ],
    });

    const assistantText =
      completion.choices[0]?.message?.content?.trim() ||
      "I analyzed your goals, but could not generate a response right now. Please try asking again.";

    const assistantNow = new Date().toISOString();
    const { data: savedAssistantMsg, error: assistantSaveErr } = await supabase
      .from("goalify_ai_messages")
      .insert({
        role: "assistant",
        content: assistantText,
        created_at: assistantNow,
      })
      .select("*")
      .single();

    if (assistantSaveErr || !savedAssistantMsg) {
      req.log.error({ err: assistantSaveErr }, "Failed to save assistant reply");
      res.status(500).json({ error: `Database error: ${assistantSaveErr?.message ?? "Save failed"}` });
      return;
    }

    const userRow = savedUserMsg as SupabaseMessageRow;
    const assistantRow = savedAssistantMsg as SupabaseMessageRow;

    res.json(
      SendAssistantMessageResponse.parse({
        userMessage: {
          id: userRow.id,
          role: "user",
          content: userRow.content,
          createdAt: userRow.created_at,
        },
        assistantMessage: {
          id: assistantRow.id,
          role: "assistant",
          content: assistantRow.content,
          createdAt: assistantRow.created_at,
        },
      }),
    );
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error in AI assistant chat");
    res.status(500).json({ error: "Failed to get response from Goalify AI Assistant" });
  }
});

router.delete("/assistant/messages", async (req, res): Promise<void> => {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("goalify_ai_messages")
      .delete()
      .not("id", "is", null);

    if (error) {
      req.log.error({ err: error }, "Failed to clear assistant messages");
      res.status(500).json({ error: `Database error: ${error.message}` });
      return;
    }

    res.json(ClearAssistantMessagesResponse.parse({ cleared: true }));
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Unexpected error clearing assistant messages");
    res.status(500).json({ error: "Failed to clear conversation history" });
  }
});

export default router;
