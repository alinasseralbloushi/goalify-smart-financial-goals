import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListGoals, useGenerateSavingsPlan, useListAssistantMessages, useClearAssistantMessages, useSendAssistantMessage,
  getListAssistantMessagesQueryKey, type SavingsPlanResponse,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bot, Send, Sparkles, Trash2, Loader2, Zap, CalendarCheck } from "lucide-react";
import { Skel, ErrorState, PageHeader } from "@/components/states";
import { ApiError } from "@/components/goal-dialogs";
import { errMsg, fmt, fmtDate } from "@/lib/goal-utils";

function PlanPanel() {
  const goals = useListGoals();
  const gen = useGenerateSavingsPlan();
  const [goalId, setGoalId] = useState("all");
  const [income, setIncome] = useState("");
  const [expenses, setExpenses] = useState("");
  const [prompt, setPrompt] = useState("");
  const [err, setErr] = useState("");
  const [plan, setPlan] = useState<SavingsPlanResponse | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const inc = income === "" ? null : Number(income);
    const exp = expenses === "" ? null : Number(expenses);
    if ((inc != null && (!isFinite(inc) || inc < 0)) || (exp != null && (!isFinite(exp) || exp < 0))) { setErr("Income and expenses must be zero or more."); return; }
    if (prompt.length > 500) { setErr("Prompt max 500 characters."); return; }
    setErr("");
    gen.mutate({ data: { goalId: goalId === "all" ? null : goalId, monthlyIncome: inc, monthlyExpenses: exp, customPrompt: prompt.trim() || null } }, { onSuccess: setPlan });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="rounded-3xl border bg-card p-5 sm:p-6 space-y-4" noValidate>
        <h2 className="font-display text-xl font-bold flex items-center gap-2"><Sparkles size={18} className="text-primary" />Build a savings plan</h2>
        <div>
          <Label>Focus goal</Label>
          <Select value={goalId} onValueChange={setGoalId}>
            <SelectTrigger className="mt-1.5" data-testid="select-plan-goal"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All active goals</SelectItem>
              {(goals.data ?? []).map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Monthly income</Label><Input type="number" min={0} className="mt-1.5 num" placeholder="Optional" value={income} onChange={(e) => setIncome(e.target.value)} data-testid="input-income" /></div>
          <div><Label>Monthly expenses</Label><Input type="number" min={0} className="mt-1.5 num" placeholder="Optional" value={expenses} onChange={(e) => setExpenses(e.target.value)} data-testid="input-expenses" /></div>
        </div>
        <div><Label>Anything specific?</Label><Textarea rows={2} className="mt-1.5" placeholder="I get paid biweekly and want the laptop before September." value={prompt} onChange={(e) => setPrompt(e.target.value)} data-testid="input-plan-prompt" /></div>
        {err && <p className="text-xs text-destructive">{err}</p>}
        {gen.error && <ApiError msg={errMsg(gen.error)} />}
        <Button type="submit" disabled={gen.isPending} className="w-full rounded-xl" data-testid="button-generate-plan">
          {gen.isPending ? <><Loader2 size={16} className="animate-spin mr-1" />Analyzing your goals</> : <><Zap size={16} className="mr-1" />Generate plan</>}
        </Button>
      </form>

      {gen.isPending && <div className="space-y-3"><Skel className="h-28" /><Skel className="h-40" /></div>}

      <AnimatePresence>
        {plan && !gen.isPending && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4" data-testid="panel-plan">
            <div className="hero-card rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute inset-0 grid-lines opacity-50" />
              <div className="relative">
                <p className="text-sm text-white/80 leading-relaxed">{plan.summary}</p>
                <div className="grid grid-cols-3 gap-2 mt-5">
                  {[{ l: "Weekly", v: fmt(plan.recommendedWeeklySavings) }, { l: "Monthly", v: fmt(plan.recommendedMonthlySavings) }, { l: "Days saved", v: String(plan.estimatedTimeSavedDays) }].map((x) => (
                    <div key={x.l} className="rounded-2xl bg-white/10 p-3"><div className="text-[11px] uppercase tracking-wider text-white/60">{x.l}</div><div className="num text-lg font-semibold">{x.v}</div></div>
                  ))}
                </div>
              </div>
            </div>
            {plan.goalStrategies.map((s) => (
              <div key={s.goalId} className="rounded-2xl border bg-card p-4" data-testid={`card-strategy-${s.goalId}`}>
                <div className="flex justify-between gap-2"><p className="font-semibold">{s.goalName}</p><span className="num text-sm text-primary">{fmt(s.suggestedMonthlyAmount)}/mo</span></div>
                <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground mt-1">
                  <span>Current pace: {fmtDate(s.currentPaceDate)}</span>
                  <span className="text-emerald-700 flex items-center gap-1"><CalendarCheck size={12} />Optimized: {fmtDate(s.optimizedPaceDate)}</span>
                </div>
                <p className="text-sm mt-2">{s.actionTip}</p>
              </div>
            ))}
            {plan.accelerationTips.length > 0 && (
              <div className="rounded-2xl bg-accent/30 border border-accent p-4">
                <p className="font-display font-bold mb-2">Ways to finish sooner</p>
                <ol className="space-y-1.5 text-sm list-decimal pl-5">{plan.accelerationTips.map((t, i) => <li key={i}>{t}</li>)}</ol>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Generated {fmtDate(plan.generatedAt, "MMM d, h:mm a")}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const STARTERS = ["Which goal should I prioritize?", "How can I hit my car goal 2 months early?", "Is my weekly pace realistic?"];

function ChatPanel() {
  const qc = useQueryClient();
  const goals = useListGoals();
  const msgs = useListAssistantMessages();
  const send = useSendAssistantMessage();
  const clear = useClearAssistantMessages();
  const [text, setText] = useState("");
  const [goalId, setGoalId] = useState("none");
  const [err, setErr] = useState("");
  const [pendingText, setPendingText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const count = msgs.data?.length ?? 0;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [count, send.isPending]);

  const submit = (msg: string) => {
    const m = msg.trim();
    if (!m) { setErr("Type a message first."); return; }
    if (m.length > 1000) { setErr("Keep it under 1000 characters."); return; }
    setErr(""); setPendingText(m); setText("");
    send.mutate({ data: { message: m, goalId: goalId === "none" ? null : goalId } }, {
      onSuccess: () => { qc.invalidateQueries({ queryKey: getListAssistantMessagesQueryKey() }); setPendingText(""); },
      onError: () => { setText(m); setPendingText(""); },
    });
  };

  return (
    <div className="rounded-3xl border bg-card flex flex-col h-[70dvh] min-h-[480px] lg:sticky lg:top-8">
      <div className="flex items-center gap-3 p-4 border-b">
        <div className="w-10 h-10 rounded-xl bg-sidebar text-sidebar-primary grid place-items-center"><Bot size={20} /></div>
        <div className="flex-1"><p className="font-display font-bold">Goalify coach</p><p className="text-xs text-muted-foreground">Grounded in your real goals</p></div>
        <Button variant="ghost" size="sm" disabled={!count || clear.isPending} data-testid="button-clear-chat"
          onClick={() => clear.mutate(undefined, { onSuccess: () => qc.invalidateQueries({ queryKey: getListAssistantMessagesQueryKey() }) })}>
          {clear.isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}<span className="ml-1 hidden sm:inline">Clear</span>
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {msgs.isLoading ? (
          <div className="space-y-3"><Skel className="h-14 w-3/4" /><Skel className="h-14 w-2/3 ml-auto" /><Skel className="h-20 w-4/5" /></div>
        ) : msgs.isError ? (
          <ErrorState error={msgs.error} onRetry={() => msgs.refetch()} />
        ) : count === 0 && !pendingText ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary text-primary grid place-items-center mb-3"><Sparkles /></div>
            <p className="font-display text-lg font-bold">Ask anything about your savings</p>
            <p className="text-sm text-muted-foreground mb-4">The coach sees your goals and deposits.</p>
            <div className="flex flex-col gap-2 w-full max-w-xs">
              {STARTERS.map((s, i) => <button key={s} onClick={() => submit(s)} data-testid={`button-starter-${i}`} className="text-sm text-left px-3.5 py-2 rounded-xl border hover:border-primary hover:text-primary transition-colors">{s}</button>)}
            </div>
          </div>
        ) : (
          <>
            {(msgs.data ?? []).map((m) => (
              <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`} data-testid={`msg-${m.role}-${m.id}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${m.role === "user" ? "bg-primary text-primary-foreground rounded-br-md" : "bg-secondary text-secondary-foreground rounded-bl-md"}`}>{m.content}</div>
              </motion.div>
            ))}
            {pendingText && (
              <>
                <div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm bg-primary/70 text-primary-foreground">{pendingText}</div></div>
                <div className="flex gap-1 px-4 py-3 rounded-2xl bg-secondary w-fit">
                  {[0, 1, 2].map((i) => <motion.span key={i} className="w-1.5 h-1.5 rounded-full bg-primary" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }} />)}
                </div>
              </>
            )}
          </>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(text); }} className="p-3 border-t space-y-2">
        {(err || send.error || clear.error) && <p className="text-xs text-destructive px-1" data-testid="text-chat-error">{err || errMsg(send.error || clear.error)}</p>}
        <div className="flex gap-2">
          <Select value={goalId} onValueChange={setGoalId}>
            <SelectTrigger className="w-32 sm:w-40 shrink-0 rounded-xl" data-testid="select-chat-goal"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">All goals</SelectItem>
              {(goals.data ?? []).map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask your coach..." className="rounded-xl" data-testid="input-chat-message" />
          <Button type="submit" size="icon" className="rounded-xl shrink-0" disabled={send.isPending} data-testid="button-send-message">
            {send.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function Assistant() {
  return (
    <div>
      <PageHeader eyebrow="AI Coach" title="A plan that knows your numbers" />
      <div className="grid lg:grid-cols-[1fr_1.15fr] gap-5 items-start">
        <PlanPanel />
        <ChatPanel />
      </div>
    </div>
  );
}
