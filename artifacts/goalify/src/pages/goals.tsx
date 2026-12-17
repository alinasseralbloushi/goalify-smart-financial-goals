import { useMemo, useState } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useListGoals, type Goal } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, Pencil, Trash2, PiggyBank, CheckCircle2, CalendarClock, Target } from "lucide-react";
import { ProgressBar } from "@/components/progress";
import { Skel, ErrorState, PageHeader } from "@/components/states";
import { GoalFormDialog, DepositDialog, DeleteGoalDialog } from "@/components/goal-dialogs";
import { CATEGORIES, CATEGORY_META, CategoryIcon, catMeta, fmt, fmtDate } from "@/lib/goal-utils";

type StatusFilter = "all" | "active" | "completed";

export default function Goals() {
  const goals = useListGoals();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [depositing, setDepositing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);

  const list = useMemo(() => (goals.data ?? []).filter((g) =>
    (cat === "all" || g.category === cat) && (status === "all" || g.status === status) && g.name.toLowerCase().includes(q.toLowerCase())
  ), [goals.data, cat, status, q]);

  return (
    <div>
      <PageHeader eyebrow="Goals" title="Everything you're saving for">
        <Button onClick={() => setCreateOpen(true)} className="rounded-xl" data-testid="button-create-goal"><Plus size={16} className="mr-1" />New goal</Button>
      </PageHeader>

      <div className="flex flex-col lg:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search goals" className="pl-9 rounded-xl bg-card" data-testid="input-search-goals" />
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-secondary w-fit">
          {(["all", "active", "completed"] as StatusFilter[]).map((s) => (
            <button key={s} onClick={() => setStatus(s)} data-testid={`button-status-${s}`}
              className={`relative px-3.5 py-1.5 text-sm rounded-lg capitalize font-medium ${status === s ? "text-primary-foreground" : "text-secondary-foreground/70"}`}>
              {status === s && <motion.span layoutId="status-pill" className="absolute inset-0 rounded-lg bg-primary" />}
              <span className="relative">{s}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-5 -mx-1 px-1">
        {["all", ...CATEGORIES].map((c) => (
          <button key={c} onClick={() => setCat(c)} data-testid={`button-filter-${c}`}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm border transition-colors ${cat === c ? "bg-sidebar text-white border-sidebar" : "bg-card hover:border-primary/40"}`}>
            {c === "all" ? "All categories" : CATEGORY_META[c as keyof typeof CATEGORY_META].label}
          </button>
        ))}
      </div>

      {goals.isLoading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <Skel key={i} className="h-56" />)}</div>
      ) : goals.isError ? (
        <ErrorState error={goals.error} onRetry={() => goals.refetch()} />
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card/60 p-12 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-secondary text-primary grid place-items-center mb-4"><Target /></div>
          <h3 className="font-display text-xl font-bold">{goals.data?.length ? "No goals match those filters" : "Your first goal starts here"}</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-5">{goals.data?.length ? "Try a different category or search." : "A car, a laptop, a flight home. Name it and we'll chart the path."}</p>
          {goals.data?.length ? (
            <Button variant="outline" className="rounded-xl" onClick={() => { setQ(""); setCat("all"); setStatus("all"); }} data-testid="button-clear-filters">Clear filters</Button>
          ) : (
            <Button className="rounded-xl" onClick={() => setCreateOpen(true)} data-testid="button-empty-create-goal"><Plus size={16} className="mr-1" />Create goal</Button>
          )}
        </div>
      ) : (
        <motion.div layout className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <AnimatePresence>
            {list.map((g, i) => (
              <motion.article key={g.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, scale: 0.96 }}
                className="group relative rounded-3xl border bg-card p-5 hover:shadow-lg hover:shadow-primary/8 hover:-translate-y-0.5 transition-[transform,box-shadow]" data-testid={`card-goal-${g.id}`}>
                <div className="flex items-start gap-3">
                  <CategoryIcon category={g.category} size={44} />
                  <div className="flex-1 min-w-0">
                    <Link href={`/goals/${g.id}`} className="font-display text-lg font-bold leading-tight hover:text-primary line-clamp-1" data-testid={`link-goal-detail-${g.id}`}>{g.name}</Link>
                    <p className="text-xs text-muted-foreground mt-0.5">{catMeta(g.category).label} · {fmt(g.contributionAmount)}/{g.contributionFrequency === "weekly" ? "wk" : "mo"}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground" data-testid={`button-menu-${g.id}`}><MoreHorizontal size={18} /></button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditing(g)} data-testid={`button-edit-${g.id}`}><Pencil size={14} className="mr-2" />Edit</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleting(g)} className="text-destructive" data-testid={`button-delete-${g.id}`}><Trash2 size={14} className="mr-2" />Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-5 flex items-end justify-between">
                  <div>
                    <div className="num text-2xl font-semibold">{fmt(g.currentSavings)}</div>
                    <div className="text-xs text-muted-foreground">of <span className="num">{fmt(g.targetAmount)}</span></div>
                  </div>
                  {g.status === "completed" ? (
                    <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-accent text-accent-foreground"><CheckCircle2 size={13} />Reached</span>
                  ) : (
                    <span className="num text-sm font-semibold text-primary">{g.progressPercent.toFixed(1)}%</span>
                  )}
                </div>
                <div className="mt-3"><ProgressBar value={g.progressPercent} delay={0.15 + i * 0.04} color={g.status === "completed" ? "hsl(72 85% 50%)" : undefined} /></div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground flex items-center gap-1"><CalendarClock size={12} />{g.status === "completed" ? "Done" : fmtDate(g.estimatedCompletionDate)}</span>
                  {g.status === "active" && (
                    <Button size="sm" variant="secondary" className="rounded-lg" onClick={() => setDepositing(g)} data-testid={`button-deposit-${g.id}`}><PiggyBank size={14} className="mr-1" />Deposit</Button>
                  )}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <GoalFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <GoalFormDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} goal={editing ?? undefined} />
      <DepositDialog goal={depositing} open={!!depositing} onOpenChange={(o) => !o && setDepositing(null)} />
      <DeleteGoalDialog goal={deleting} open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} />
    </div>
  );
}
