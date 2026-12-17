import { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { motion } from "framer-motion";
import { useGetGoal, getGetGoalQueryKey, useListContributions, getListContributionsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Pencil, Trash2, CalendarClock, Repeat, Wallet, Target, PiggyBank, StickyNote } from "lucide-react";
import { ProgressRing } from "@/components/progress";
import { Skel, ErrorState } from "@/components/states";
import { GoalFormDialog, DeleteGoalDialog, DepositForm } from "@/components/goal-dialogs";
import { CategoryIcon, catMeta, fmt, fmt2, fmtDate } from "@/lib/goal-utils";

export default function GoalDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id ?? "";
  const [, navigate] = useLocation();
  const detail = useGetGoal(id, { query: { enabled: !!id, queryKey: getGetGoalQueryKey(id) } });
  const contribs = useListContributions(id, { query: { enabled: !!id, queryKey: getListContributionsQueryKey(id) } });
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  if (detail.isLoading) return <div className="space-y-5"><Skel className="h-8 w-40" /><Skel className="h-72" /><div className="grid md:grid-cols-2 gap-5"><Skel className="h-64" /><Skel className="h-64" /></div></div>;
  if (detail.isError || !detail.data) return (
    <div>
      <Link href="/goals" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-5" data-testid="link-back"><ArrowLeft size={15} />Back to goals</Link>
      <ErrorState error={detail.error} onRetry={() => detail.refetch()} title="Goal not found" />
    </div>
  );

  const g = detail.data.goal;
  const history = contribs.data ?? detail.data.contributions;
  const per = g.contributionFrequency === "weekly" ? "week" : "month";
  const meta = catMeta(g.category);

  const metrics = [
    { icon: Wallet, l: "Saved", v: fmt2(g.currentSavings) },
    { icon: Target, l: "Remaining", v: fmt2(g.remainingAmount) },
    { icon: Repeat, l: `Per ${per}`, v: fmt2(g.contributionAmount) },
    { icon: CalendarClock, l: "Est. completion", v: g.status === "completed" ? "Reached" : fmtDate(g.estimatedCompletionDate) },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <Link href="/goals" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground" data-testid="link-back"><ArrowLeft size={15} />Goals</Link>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setEditOpen(true)} data-testid="button-edit-goal"><Pencil size={14} className="mr-1" />Edit</Button>
          <Button variant="outline" size="sm" className="rounded-lg text-destructive hover:text-destructive" onClick={() => setDelOpen(true)} data-testid="button-delete-goal"><Trash2 size={14} className="mr-1" />Delete</Button>
        </div>
      </div>

      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="hero-card relative rounded-3xl overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-0 grid-lines opacity-60" />
        <div className="relative flex flex-col md:flex-row gap-8 md:items-center">
          <div className="flex-1">
            <div className="flex items-center gap-2 text-white/70 text-sm"><span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />{meta.label}{g.status === "completed" && <span className="ml-2 px-2 py-0.5 rounded-full bg-accent text-accent-foreground text-xs font-semibold">Completed</span>}</div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold mt-2" data-testid="text-goal-name">{g.name}</h1>
            <p className="mt-4 text-white/70">
              <span className="num text-3xl text-white font-semibold">{fmt(g.currentSavings)}</span> of <span className="num">{fmt(g.targetAmount)}</span>
            </p>
            {g.status === "active" && g.estimatedPeriodsRemaining != null && (
              <p className="mt-2 text-sm text-white/65">About <span className="num text-accent">{g.estimatedPeriodsRemaining}</span> more {per}ly deposits at your current pace.</p>
            )}
          </div>
          <ProgressRing value={g.progressPercent} size={168}>
            <div><div className="num text-3xl font-semibold" data-testid="text-goal-progress">{g.progressPercent.toFixed(1)}%</div><div className="text-[11px] uppercase tracking-widest text-white/60">complete</div></div>
          </ProgressRing>
        </div>
      </motion.section>

      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((m, i) => (
          <motion.div key={m.l} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1 + i * 0.05 } }} className="rounded-2xl border bg-card p-4">
            <m.icon size={16} className="text-primary" />
            <div className="text-xs text-muted-foreground mt-2">{m.l}</div>
            <div className="num text-lg font-semibold">{m.v}</div>
          </motion.div>
        ))}
      </div>

      <div className="mt-5 grid lg:grid-cols-[1fr_1.3fr] gap-5">
        <div className="space-y-5">
          {g.status === "active" ? (
            <section className="rounded-3xl border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-4"><CategoryIcon category={g.category} size={36} /><h2 className="font-display text-xl font-bold">Quick deposit</h2></div>
              <DepositForm goal={g} compact />
            </section>
          ) : (
            <section className="rounded-3xl bg-accent text-accent-foreground p-6">
              <h2 className="font-display text-2xl font-bold">Goal reached.</h2>
              <p className="text-sm opacity-80 mt-1">You funded {fmt(g.targetAmount)}. Time to pick the next one.</p>
              <Button className="mt-4 rounded-xl bg-sidebar text-white hover:bg-sidebar/90" onClick={() => navigate("/goals")} data-testid="button-next-goal">Back to goals</Button>
            </section>
          )}
          <section className="rounded-3xl border bg-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold flex items-center gap-2"><StickyNote size={16} className="text-primary" />Notes</h2>
            <p className="text-sm text-muted-foreground mt-2 whitespace-pre-wrap" data-testid="text-goal-notes">{g.notes || "No notes yet. Add context in Edit."}</p>
            <p className="text-xs text-muted-foreground mt-4">Created {fmtDate(g.createdAt)} · Updated {fmtDate(g.updatedAt)}</p>
          </section>
        </div>

        <section className="rounded-3xl border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold">Contribution history</h2>
            <span className="text-xs text-muted-foreground">{history.length} deposits</span>
          </div>
          {contribs.isLoading ? (
            <div className="space-y-2"><Skel className="h-12" /><Skel className="h-12" /><Skel className="h-12" /></div>
          ) : contribs.isError ? (
            <ErrorState error={contribs.error} onRetry={() => contribs.refetch()} />
          ) : history.length === 0 ? (
            <div className="text-center py-10">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-secondary text-primary grid place-items-center mb-3"><PiggyBank /></div>
              <p className="font-semibold">No deposits yet</p>
              <p className="text-sm text-muted-foreground">Your first one sets the rhythm.</p>
            </div>
          ) : (
            <ol className="relative border-l-2 border-secondary ml-2 space-y-4">
              {history.map((c, i) => (
                <motion.li key={c.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.03 } }} className="pl-5 relative" data-testid={`row-contribution-${c.id}`}>
                  <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-primary ring-4 ring-card" />
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{c.note || "Deposit"}</p>
                      <p className="text-xs text-muted-foreground">{fmtDate(c.createdAt, "MMM d, yyyy · h:mm a")}</p>
                    </div>
                    <span className="num font-semibold text-emerald-700 shrink-0">+{fmt2(c.amount)}</span>
                  </div>
                </motion.li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <GoalFormDialog open={editOpen} onOpenChange={setEditOpen} goal={g} />
      <DeleteGoalDialog goal={g} open={delOpen} onOpenChange={setDelOpen} onDeleted={() => navigate("/goals")} />
    </div>
  );
}
