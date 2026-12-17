import { motion } from "framer-motion";

export function ProgressBar({ value, color, height = 10, delay = 0 }: { value: number; color?: string; height?: number; delay?: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="w-full rounded-full bg-muted overflow-hidden" style={{ height }}>
      <motion.div
        className="h-full rounded-full relative overflow-hidden bar-shine origin-left"
        style={{ width: `${v}%`, background: color ?? "linear-gradient(90deg, hsl(224 82% 48%), hsl(205 90% 55%))" }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay }}
      />
    </div>
  );
}

export function ProgressRing({ value, size = 160, stroke = 12, track = "hsl(0 0% 100% / .14)", color = "hsl(72 90% 60%)", children }: { value: number; size?: number; stroke?: number; track?: string; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c - (v / 100) * c }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
