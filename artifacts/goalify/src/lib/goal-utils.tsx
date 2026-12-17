import { Car, Laptop, Plane, GraduationCap, ShieldCheck, Home, Sparkles, Target, type LucideIcon } from "lucide-react";
import { format, formatDistanceToNowStrict, parseISO } from "date-fns";

export const CATEGORIES = ["car", "tech", "travel", "education", "emergency", "home", "lifestyle", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { label: string; icon: LucideIcon; color: string }> = {
  car: { label: "Car", icon: Car, color: "hsl(224 82% 48%)" },
  tech: { label: "Tech", icon: Laptop, color: "hsl(196 85% 46%)" },
  travel: { label: "Travel", icon: Plane, color: "hsl(18 88% 58%)" },
  education: { label: "Education", icon: GraduationCap, color: "hsl(262 60% 58%)" },
  emergency: { label: "Emergency", icon: ShieldCheck, color: "hsl(356 70% 55%)" },
  home: { label: "Home", icon: Home, color: "hsl(160 60% 38%)" },
  lifestyle: { label: "Lifestyle", icon: Sparkles, color: "hsl(330 65% 55%)" },
  other: { label: "Other", icon: Target, color: "hsl(222 18% 50%)" },
};

export function catMeta(c: string) {
  return CATEGORY_META[(c as Category)] ?? CATEGORY_META.other;
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const money2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmt = (n: number | null | undefined) => money.format(Number(n ?? 0));
export const fmt2 = (n: number | null | undefined) => money2.format(Number(n ?? 0));

export function fmtDate(d: string | null | undefined, pattern = "MMM d, yyyy") {
  if (!d) return "Not set";
  try { return format(parseISO(d), pattern); } catch { return d; }
}
export function fromNow(d: string) {
  try { return formatDistanceToNowStrict(parseISO(d), { addSuffix: true }); } catch { return d; }
}

export function errMsg(e: unknown): string {
  if (!e) return "Something went wrong.";
  const anyE = e as { data?: { error?: string }; message?: string };
  return anyE.data?.error ?? anyE.message ?? "Something went wrong.";
}

export function CategoryIcon({ category, size = 40 }: { category: string; size?: number }) {
  const m = catMeta(category);
  const Icon = m.icon;
  return (
    <div className="grid place-items-center rounded-xl shrink-0" style={{ width: size, height: size, background: `color-mix(in srgb, ${m.color} 14%, transparent)`, color: m.color }}>
      <Icon size={size * 0.48} strokeWidth={2} />
    </div>
  );
}
