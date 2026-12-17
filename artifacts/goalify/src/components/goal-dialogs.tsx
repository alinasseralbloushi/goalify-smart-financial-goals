import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateGoal, useUpdateGoal, useDeleteGoal, useAddContribution,
  getGetDashboardSummaryQueryKey, getListGoalsQueryKey, getGetGoalQueryKey, getListContributionsQueryKey,
  type Goal,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, AlertCircle } from "lucide-react";
import { CATEGORIES, CATEGORY_META, errMsg, fmt, type Category } from "@/lib/goal-utils";

export function useInvalidateGoal() {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    qc.invalidateQueries({ queryKey: getListGoalsQueryKey() });
    if (id) {
      qc.invalidateQueries({ queryKey: getGetGoalQueryKey(id) });
      qc.invalidateQueries({ queryKey: getListContributionsQueryKey(id) });
    }
  };
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-destructive mt-1">{msg}</p>;
}

export function ApiError({ msg }: { msg: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" data-testid="text-api-error">
      <AlertCircle size={16} className="mt-0.5 shrink-0" /> {msg}
    </div>
  );
}

type FormState = { name: string; category: Category; targetAmount: string; currentSavings: string; contributionAmount: string; contributionFrequency: "weekly" | "monthly"; notes: string };
const empty: FormState = { name: "", category: "tech", targetAmount: "", currentSavings: "0", contributionAmount: "", contributionFrequency: "monthly", notes: "" };

export function GoalFormDialog({ open, onOpenChange, goal, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; goal?: Goal; onSaved?: (g: Goal) => void }) {
  const [f, setF] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const invalidate = useInvalidateGoal();
  const { toast } = useToast();
  const pending = create.isPending || update.isPending;
  const apiError = create.error || update.error;

  useEffect(() => {
    if (!open) return;
    create.reset(); update.reset(); setErrors({});
    setF(goal ? {
      name: goal.name, category: goal.category as Category, targetAmount: String(goal.targetAmount), currentSavings: String(goal.currentSavings),
      contributionAmount: String(goal.contributionAmount), contributionFrequency: goal.contributionFrequency, notes: goal.notes ?? "",
    } : empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    const t = Number(f.targetAmount), c = Number(f.currentSavings), a = Number(f.contributionAmount);
    if (!f.name.trim()) er.name = "Give your goal a name.";
    else if (f.name.length > 120) er.name = "Keep it under 120 characters.";
    if (!f.targetAmount || !isFinite(t) || t < 1) er.targetAmount = "Target must be at least $1.";
    if (f.currentSavings === "" || !isFinite(c) || c < 0) er.currentSavings = "Can't be negative.";
    if (!f.contributionAmount || !isFinite(a) || a < 1) er.contributionAmount = "Contribution must be at least $1.";
    if (f.notes.length > 500) er.notes = "Notes max 500 characters.";
    setErrors(er);
    if (Object.keys(er).length) return;
    const data = { name: f.name.trim(), category: f.category, targetAmount: t, currentSavings: c, contributionAmount: a, contributionFrequency: f.contributionFrequency, notes: f.notes.trim() || null };
    const done = (g: Goal) => {
      invalidate(g.id);
      toast({ title: goal ? "Goal updated" : "Goal created", description: `${g.name} is on track.` });
      onOpenChange(false);
      onSaved?.(g);
    };
    if (goal) update.mutate({ id: goal.id, data }, { onSuccess: done });
    else create.mutate({ data }, { onSuccess: done });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{goal ? "Edit goal" : "New savings goal"}</DialogTitle>
          <DialogDescription>{goal ? "Adjust the numbers. Estimates recalculate instantly." : "Name the thing. Set the number. We'll map the path."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="g-name">Goal name</Label>
            <Input id="g-name" className="mt-1.5" placeholder="e.g. MacBook Air M3" value={f.name} onChange={(e) => set("name", e.target.value)} data-testid="input-goal-name" />
            <FieldError msg={errors.name} />
          </div>
          <div>
            <Label>Category</Label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {CATEGORIES.map((c) => {
                const M = CATEGORY_META[c]; const on = f.category === c;
                return (
                  <button type="button" key={c} onClick={() => set("category", c)} data-testid={`button-category-${c}`}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition-all ${on ? "border-primary bg-primary/8 text-primary scale-[1.02]" : "border-border text-muted-foreground hover:border-primary/40"}`}>
                    <M.icon size={16} style={{ color: on ? undefined : M.color }} />{M.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="g-target">Target ($)</Label>
              <Input id="g-target" type="number" inputMode="decimal" min={1} className="mt-1.5 num" value={f.targetAmount} onChange={(e) => set("targetAmount", e.target.value)} data-testid="input-goal-target" />
              <FieldError msg={errors.targetAmount} />
            </div>
            <div>
              <Label htmlFor="g-current">Already saved ($)</Label>
              <Input id="g-current" type="number" inputMode="decimal" min={0} className="mt-1.5 num" value={f.currentSavings} onChange={(e) => set("currentSavings", e.target.value)} data-testid="input-goal-current" />
              <FieldError msg={errors.currentSavings} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="g-contrib">Contribution ($)</Label>
              <Input id="g-contrib" type="number" inputMode="decimal" min={1} className="mt-1.5 num" value={f.contributionAmount} onChange={(e) => set("contributionAmount", e.target.value)} data-testid="input-goal-contribution" />
              <FieldError msg={errors.contributionAmount} />
            </div>
            <div>
              <Label>Frequency</Label>
              <Select value={f.contributionFrequency} onValueChange={(v) => set("contributionFrequency", v as "weekly" | "monthly")}>
                <SelectTrigger className="mt-1.5" data-testid="select-goal-frequency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="g-notes">Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Textarea id="g-notes" rows={3} className="mt-1.5" placeholder="Why this matters, which model, deadline..." value={f.notes} onChange={(e) => set("notes", e.target.value)} data-testid="input-goal-notes" />
            <FieldError msg={errors.notes} />
          </div>
          {apiError && <ApiError msg={errMsg(apiError)} />}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} data-testid="button-cancel-goal">Cancel</Button>
            <Button type="submit" disabled={pending} className="rounded-xl px-5" data-testid="button-save-goal">
              {pending && <Loader2 className="animate-spin mr-1" size={16} />}{goal ? "Save changes" : "Create goal"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DepositForm({ goal, onDone, compact = false }: { goal: Goal; onDone?: () => void; compact?: boolean }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const add = useAddContribution();
  const invalidate = useInvalidateGoal();
  const { toast } = useToast();
  const quick = [goal.contributionAmount, 25, 50, 100].filter((v, i, a) => v > 0 && a.indexOf(v) === i).slice(0, 4);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!amount || !isFinite(n) || n < 0.01) { setErr("Enter an amount greater than $0."); return; }
    if (note.length > 240) { setErr("Note max 240 characters."); return; }
    setErr("");
    add.mutate({ id: goal.id, data: { amount: Math.round(n * 100) / 100, note: note.trim() || null } }, {
      onSuccess: (r) => {
        invalidate(goal.id);
        setAmount(""); setNote("");
        toast({ title: `${fmt(n)} deposited`, description: `${r.goal.name} is now ${r.goal.progressPercent.toFixed(1)}% funded.` });
        onDone?.();
      },
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button type="button" key={q} onClick={() => setAmount(String(q))} data-testid={`button-quick-${q}`}
            className="num text-xs px-3 py-1.5 rounded-full border border-border hover:border-primary hover:text-primary transition-colors">+{fmt(q)}</button>
        ))}
      </div>
      <div className={compact ? "grid grid-cols-1 gap-2" : "grid sm:grid-cols-[1fr_1.4fr] gap-2"}>
        <Input type="number" inputMode="decimal" min={0.01} step="0.01" placeholder="Amount ($)" className="num" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-deposit-amount" />
        <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-deposit-note" />
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
      {add.error && <ApiError msg={errMsg(add.error)} />}
      <Button type="submit" disabled={add.isPending} className="w-full rounded-xl" data-testid="button-submit-deposit">
        {add.isPending && <Loader2 className="animate-spin mr-1" size={16} />}Log deposit
      </Button>
    </form>
  );
}

export function DepositDialog({ goal, open, onOpenChange }: { goal: Goal | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Log a deposit</DialogTitle>
          <DialogDescription>{goal ? `${goal.name} — ${fmt(goal.remainingAmount)} to go` : ""}</DialogDescription>
        </DialogHeader>
        {goal && <DepositForm goal={goal} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

export function DeleteGoalDialog({ goal, open, onOpenChange, onDeleted }: { goal: Goal | null; open: boolean; onOpenChange: (o: boolean) => void; onDeleted?: () => void }) {
  const del = useDeleteGoal();
  const invalidate = useInvalidateGoal();
  const { toast } = useToast();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl">Delete "{goal?.name}"?</AlertDialogTitle>
          <AlertDialogDescription>This removes the goal and its full deposit history. It can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        {del.error && <ApiError msg={errMsg(del.error)} />}
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="button-cancel-delete">Keep it</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={del.isPending} data-testid="button-confirm-delete"
            onClick={(e) => {
              e.preventDefault();
              if (!goal) return;
              del.mutate({ id: goal.id }, {
                onSuccess: () => { invalidate(); toast({ title: "Goal deleted" }); onOpenChange(false); onDeleted?.(); },
              });
            }}>
            {del.isPending && <Loader2 className="animate-spin mr-1" size={16} />}Delete goal
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
