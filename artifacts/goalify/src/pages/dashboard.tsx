import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { useGetDashboardSummary, useListGoals } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Plus, ArrowUpRight, Database, Flag, CalendarClock, Wallet, TrendingUp, Bot } from "lucide-react";
import { ProgressBar, ProgressRing } from "@/components/progress";
import { Skel, ErrorState } from "@/components/states";
import { GoalFormDialog } from "@/components/goal-dialogs";
import { CategoryIcon, catMeta, fmt, fmtDate, fromNow } from "@/lib/goal-utils";

const rise = { hidden: { opacity: 0, y: 16 }, show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } }) };

export default function Dashboard() {
  const summary = useGetDashboardSummary();
  const goals = useListGoals();
  const [createOpen, setCreateOpen] = useState(false);
  const s = summary.data;

  if (summary.isLoading) {
    return (
      <div className="space-y-5">
        <Skel className="h-10 w-64" />
        <Skel className="h-64" />
        <div className="grid sm:grid-cols-3 gap-4"><Skel className="h-28" /><Skel className="h-28" /><Skel className="h-28" /></div>
        <div className="grid lg:grid-cols-[1.5fr_1fr] gap-5"><Skel className="h-80" /><Skel className="h-80" /></div>
      </div>
    );
  }
  if (summary.isError || !s) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} title="Dashboard unavailable" />;

  const activeGoals = (goals.data ?? []).filter((g) => g.status === "active").sort((a, b) => b.progressPercent - a.progressPercent);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <motion.div initial="hidden" animate="show" custom={0} variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-sm text-muted-foreground">{greet}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">Your money, with direction.</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-full border ${s.databaseConnected ? "border-emerald-600/25 bg-emerald-600/8 text-emerald-700" : "border-destructive/30 bg-destructive/8 text-destructive"}`} data-testid="status-database">
            <span className="relative flex w-2 h-2">
              {s.databaseConnected && <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-60" />}
              <span className={`relative w-2 h-2 rounded-full ${s.databaseConnected ? "bg-emerald-500" : "bg-destructive"}`} />
            </span>
            <Database size={13} />{s.databaseProvider} {s.databaseConnected ? "connected" : "offline"}
          </div>
          <Button onClick={() => setCreateOpen(true)} className="rounded-xl" data-testid="button-new-goal"><Plus size={16} className="mr-1" />New goal</Button>
        </div>
      </motion.div>

      {/* Hero */}
      <motion.section initial="hidden" animate="show" custom={1} variants={rise} className="hero-card relative rounded-3xl overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-0 grid-lines opacity-60" />
        <div className="relative grid md:grid-cols-[auto_1fr] gap-8 items-center">
          <ProgressRing value={s.overallProgressPercent} size={176}>
            <div>
              <div className="num text-4xl font-semibold" data-testid="text-overall-progress">{s.overallProgressPercent.toFixed(1)}%</div>
              <div className="text-[11px] uppercase tracking-widest text-white/60 mt-1">funded</div>
            </div>
          </ProgressRing>
          <div>
            <p className="text-white/65 text-sm">Total saved across {s.totalGoals} {s.totalGoals === 1 ? "goal" : "goals"}</p>
            <div className="num text-5xl sm:text-6xl font-semibold mt-1" data-testid="text-total-saved">{fmt(s.totalSaved)}</div>
            <p className="text-white/65 mt-1 text-sm">of <span className="num text-white">{fmt(s.totalTarget)}</span> targeted</p>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { l: "Remaining", v: fmt(s.totalRemaining), id: "remaining" },
                { l: "Per month", v: fmt(s.projectedMonthlySavings), id: "monthly" },
                { l: "Per week", v: fmt(s.projectedWeeklySavings), id: "weekly" },
                { l: "Completed", v: `${s.completedGoals}/${s.totalGoals}`, id: "completed" },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-white/8 border border-white/10 px-3.5 py-3 backdrop-blur-sm">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">{x.l}</div>
                  <div className="num text-lg font-semibold mt-0.5" data-testid={`text-${x.id}`}>{x.v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      {/* Next milestone */}
      {s.nextMilestoneGoal && (
        <motion.div initial="hidden" animate="show" custom={2} variants={rise}>
          <Link href={`/goals/${s.nextMilestoneGoal.id}`} data-testid="link-next-milestone"
            className="group mt-5 flex items-center gap-4 rounded-2xl border bg-card p-4 sm:p-5 hover:border-primary/40 transition-colors">
            <div className="w-11 h-11 rounded-xl bg-accent grid place-items-center text-accent-foreground shrink-0"><Flag size={20} /></div>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Next milestone</p>
              <p className="font-semibold truncate">{s.nextMilestoneGoal.name} <span className="text-muted-foreground font-normal">— {fmt(s.nextMilestoneGoal.remainingAmount)} to go, est. {fmtDate(s.nextMilestoneGoal.estimatedCompletionDate)}</span></p>
            </div>
            <ArrowUpRight className="text-muted-foreground group-hover:text-primary group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </motion.div>
      )}

      <div className="mt-6 grid lg:grid-cols-[1.55fr_1fr] gap-5">
        {/* Goals progress */}
        <motion.section initial="hidden" animate="show" custom={3} variants={rise} className="rounded-3xl border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold">Active goals</h2>
            <Link href="/goals" className="text-sm text-primary font-medium hover:underline" data-testid="link-all-goals">View all</Link>
          </div>
          {goals.isLoading ? (
            <div className="space-y-3"><Skel className="h-16" /><Skel className="h-16" /><Skel className="h-16" /></div>
          ) : goals.isError ? (
            <ErrorState error={goals.error} onRetry={() => goals.refetch()} />
          ) : activeGoals.length === 0 ? (
            <div className="text-center py-10">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-secondary grid place-items-center text-primary mb-3"><TrendingUp /></div>
              <p className="font-display text-lg font-bold">Nothing in motion yet</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">Pick the first thing you're saving for.</p>
              <Button onClick={() => setCreateOpen(true)} className="rounded-xl" data-testid="button-empty-create"><Plus size={16} className="mr-1" />Create a goal</Button>
            </div>
          ) : (
            <div className="space-y-1">
              {activeGoals.slice(0, 6).map((g, i) => (
                <Link key={g.id} href={`/goals/${g.id}`} data-testid={`link-goal-${g.id}`} className="block rounded-2xl p-3 -mx-3 hover:bg-secondary/60 transition-colors">
                  <div className="flex items-center gap-3">
                    <CategoryIcon category={g.category} size={38} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="font-semibold truncate">{g.name}</span>
                        <span className="num text-muted-foreground shrink-0">{fmt(g.currentSavings)} / {fmt(g.targetAmount)}</span>
                      </div>
                      <div className="mt-2"><ProgressBar value={g.progressPercent} height={8} delay={0.2 + i * 0.07} /></div>
                      <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5">
                        <span className="num">{g.progressPercent.toFixed(1)}%</span>
                        <span className="flex items-center gap-1"><CalendarClock size={11} />{fmtDate(g.estimatedCompletionDate, "MMM yyyy")}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </motion.section>

        <div className="space-y-5">
          {/* Category breakdown */}
          <motion.section initial="hidden" animate="show" custom={4} variants={rise} className="rounded-3xl border bg-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold mb-4">By category</h2>
            {s.categoryBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">Categories appear once you add goals.</p>
            ) : (
              <>
                <div className="flex h-3 rounded-full overflow-hidden bg-muted mb-4">
                  {s.categoryBreakdown.map((c) => (
                    <motion.div key={c.category} initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ width: `${s.totalSaved ? (c.totalSaved / s.totalSaved) * 100 : 0}%`, background: catMeta(c.category).color }} />
                  ))}
                </div>
                <ul className="space-y-2.5">
                  {s.categoryBreakdown.map((c) => (
                    <li key={c.category} className="flex items-center gap-3 text-sm" data-testid={`row-category-${c.category}`}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: catMeta(c.category).color }} />
                      <span className="flex-1">{catMeta(c.category).label} <span className="text-muted-foreground">· {c.goalCount}</span></span>
                      <span className="num text-muted-foreground">{fmt(c.totalSaved)} <span className="opacity-60">/ {fmt(c.totalTarget)}</span></span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </motion.section>

          {/* Recent */}
          <motion.section initial="hidden" animate="show" custom={5} variants={rise} className="rounded-3xl border bg-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold mb-4">Recent deposits</h2>
            {s.recentContributions.length === 0 ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground"><Wallet size={18} />No deposits logged yet.</div>
            ) : (
              <ul className="space-y-3">
                {s.recentContributions.slice(0, 6).map((c) => (
                  <li key={c.id} data-testid={`row-recent-${c.id}`}>
                    <Link href={`/goals/${c.goalId}`} className="flex items-center gap-3 group">
                      <div className="w-9 h-9 rounded-xl bg-accent/40 text-accent-foreground grid place-items-center shrink-0"><Plus size={15} /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate group-hover:text-primary">{c.goalName}</p>
                        <p className="text-xs text-muted-foreground truncate">{c.note || fromNow(c.createdAt)}</p>
                      </div>
                      <span className="num text-sm font-semibold text-emerald-700">+{fmt(c.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.section>

          <motion.div initial="hidden" animate="show" custom={6} variants={rise}>
            <Link href="/assistant" data-testid="link-assistant-cta" className="flex items-center gap-3 rounded-3xl bg-accent text-accent-foreground p-5 hover:-translate-y-0.5 transition-transform">
              <Bot />
              <div className="flex-1"><p className="font-display font-bold">Ask your AI coach</p><p className="text-xs opacity-75">Get a plan to finish sooner.</p></div>
              <ArrowUpRight />
            </Link>
          </motion.div>
        </div>
      </div>

      <GoalFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
