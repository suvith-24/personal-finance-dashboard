import {
  ArrowRight,
  Bell,
  ChartColumn,
  Download,
  type LucideIcon,
  MonitorSmartphone,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

const features: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Wallet,
    title: "Effortless tracking",
    description:
      "Log income and expenses in seconds, organise them with categories and find any transaction with search, filters and sorting.",
  },
  {
    icon: ChartColumn,
    title: "Interactive analytics",
    description:
      "See monthly cash flow, spending by category and trends over time with charts that respond to your data.",
  },
  {
    icon: Bell,
    title: "Budgets & alerts",
    description: "Set monthly limits per category and get warned before you overspend, not after.",
  },
  {
    icon: Download,
    title: "Reports & CSV export",
    description:
      "Generate a clear monthly report and export it to CSV for your accountant or spreadsheet.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    description:
      "Passwords are hashed with bcrypt, sessions are signed and every query is scoped to your account.",
  },
  {
    icon: MonitorSmartphone,
    title: "Works everywhere",
    description:
      "A responsive interface with light and dark themes that feels at home on desktop and mobile.",
  },
];

/** Static, decorative chart for the hero preview (heights in %). */
const previewBars = [
  { income: 70, expense: 52 },
  { income: 74, expense: 61 },
  { income: 68, expense: 47 },
  { income: 82, expense: 58 },
  { income: 77, expense: 66 },
  { income: 90, expense: 54 },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <Button variant="ghost" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="hidden sm:inline-flex">
              <Link href="/register">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-40 -z-10 mx-auto h-[28rem] max-w-4xl rounded-full bg-primary/15 blur-3xl"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
            <div className="space-y-6">
              <Badge>{siteConfig.tagline}</Badge>
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                Know exactly where your money goes.
              </h1>
              <p className="max-w-xl text-lg text-muted-foreground">{siteConfig.description}</p>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" asChild>
                  <Link href="/register">
                    Create free account
                    <ArrowRight />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/login">Explore the demo</Link>
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                A demo account with a year of sample data is included.
              </p>
            </div>

            <ProductPreview />
          </div>
        </section>

        <section id="features" className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                Everything you need to stay on top of your finances
              </h2>
              <p className="mt-3 text-muted-foreground">
                Built to be fast, focused and genuinely useful every day.
              </p>
            </div>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, description }) => (
                <li key={title} className="rounded-xl border bg-card p-6 shadow-xs">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <span>{siteConfig.name}</span>
          <span>Built with Next.js, Prisma and PostgreSQL.</span>
        </div>
      </footer>
    </div>
  );
}

function ProductPreview() {
  return (
    <div
      aria-hidden="true"
      className="relative rounded-2xl border bg-card p-5 shadow-2xl shadow-primary/10"
    >
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Income", value: "$6,420", tone: "text-success" },
          { label: "Expenses", value: "$4,180", tone: "text-destructive" },
          { label: "Saved", value: "34.9%", tone: "text-primary" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-lg border bg-background/60 p-3">
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p className={`mt-1 text-lg font-semibold tabular-nums ${kpi.tone}`}>{kpi.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-lg border bg-background/60 p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Cash flow</span>
          <span>Last 6 months</span>
        </div>
        <div className="mt-4 flex h-40 items-end gap-3">
          {previewBars.map((bar, index) => (
            <div key={index} className="flex h-full flex-1 items-end gap-1">
              <div
                className="flex-1 rounded-t-sm bg-success/80"
                style={{ height: `${bar.income}%` }}
              />
              <div
                className="flex-1 rounded-t-sm bg-destructive/70"
                style={{ height: `${bar.expense}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 space-y-2.5 rounded-lg border bg-background/60 p-4">
        {[
          { name: "Groceries", pct: 72, tone: "bg-primary" },
          { name: "Dining out", pct: 91, tone: "bg-warning" },
          { name: "Transport", pct: 38, tone: "bg-success" },
        ].map((budget) => (
          <div key={budget.name} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span>{budget.name}</span>
              <span className="text-muted-foreground tabular-nums">{budget.pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${budget.tone}`}
                style={{ width: `${budget.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
