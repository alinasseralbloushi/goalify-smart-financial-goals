import { Link, useLocation } from "wouter";
import { LayoutDashboard, Target, Bot } from "lucide-react";
import { motion } from "framer-motion";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/assistant", label: "AI Coach", icon: Bot },
];

function isActive(loc: string, href: string) {
  return href === "/" ? loc === "/" : loc.startsWith(href);
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" data-testid="link-logo">
      <div className="relative w-9 h-9 rounded-xl bg-accent grid place-items-center">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="hsl(226 72% 14%)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 17l5-5 4 4 7-8" /><path d="M15 8h5v5" /></svg>
      </div>
      <span className={`font-display text-xl font-bold ${light ? "text-white" : "text-foreground"}`}>Goalify</span>
    </Link>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [loc] = useLocation();
  return (
    <div className="min-h-[100dvh] flex">
      <aside className="hidden md:flex w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground fixed inset-y-0 left-0 p-5 grid-lines">
        <Logo light />
        <p className="mt-2 text-xs text-sidebar-foreground/60 pl-1">Smart financial goals</p>
        <nav className="mt-10 flex flex-col gap-1">
          {NAV.map((n) => {
            const active = isActive(loc, n.href);
            return (
              <Link key={n.href} href={n.href} data-testid={`link-nav-${n.label.toLowerCase().replace(" ", "-")}`}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${active ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/75 hover:text-white hover:bg-sidebar-accent"}`}>
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-sidebar-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <n.icon size={18} className="relative" />
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-2xl bg-sidebar-accent/80 p-4 text-xs leading-relaxed text-sidebar-foreground/80">
          <p className="font-semibold text-white text-sm mb-1">Small deposits compound.</p>
          Logging even $15 a week keeps your completion date honest.
        </div>
      </aside>

      <header className="md:hidden fixed top-0 inset-x-0 z-40 h-14 px-4 flex items-center bg-sidebar">
        <Logo light />
      </header>

      <main className="flex-1 md:ml-64 pt-14 md:pt-0 pb-24 md:pb-0 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-10">{children}</div>
      </main>

      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl bg-sidebar p-1.5 flex shadow-xl shadow-primary/20">
        {NAV.map((n) => {
          const active = isActive(loc, n.href);
          return (
            <Link key={n.href} href={n.href} data-testid={`link-mobile-${n.label.toLowerCase().replace(" ", "-")}`}
              className={`relative flex-1 flex flex-col items-center gap-0.5 py-2 rounded-xl text-[11px] font-medium ${active ? "text-sidebar-primary-foreground" : "text-sidebar-foreground/70"}`}>
              {active && <motion.span layoutId="mnav-pill" className="absolute inset-0 rounded-xl bg-sidebar-primary" />}
              <n.icon size={18} className="relative" />
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
