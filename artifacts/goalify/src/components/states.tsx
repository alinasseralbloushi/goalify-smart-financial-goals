import { Button } from "@/components/ui/button";
import { RotateCw, CloudOff } from "lucide-react";
import { errMsg } from "@/lib/goal-utils";

export function Skel({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-secondary/80 ${className}`} />;
}

export function ErrorState({ error, onRetry, title = "We couldn't load this" }: { error: unknown; onRetry: () => void; title?: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-destructive/30 bg-card p-10 text-center flex flex-col items-center" data-testid="state-error">
      <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive grid place-items-center mb-4"><CloudOff /></div>
      <h3 className="font-display text-xl font-bold">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm">{errMsg(error)}</p>
      <Button variant="outline" className="mt-5 rounded-xl" onClick={onRetry} data-testid="button-retry"><RotateCw size={15} className="mr-1.5" />Try again</Button>
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">{title}</h1>
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  );
}
