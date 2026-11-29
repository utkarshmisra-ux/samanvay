import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BellRing, Bot, CalendarRange, GitBranch, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/wa/ui";
import hero from "@/assets/hero.svg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Samanvay — Your dream wedding, intelligently planned" },
      { name: "description", content: "Planning timelines, smart tasks, vendor tracking and proactive alerts for Indian multi-ceremony weddings — for couples and planners." },
      { property: "og:title", content: "Samanvay — Your wedding. Perfectly planned." },
      { property: "og:description", content: "From wedding planning chaos to one intelligent, organised timeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const BENEFITS = [
  { icon: CalendarRange, title: "Planning timelines", body: "A plan built backwards from your date — Engagement to Reception." },
  { icon: GitBranch, title: "Smart tasks", body: "Knows the menu waits on the caterer, and tells you what to unblock." },
  { icon: Store, title: "Vendor tracking", body: "Illustrative vendor contacts and reference tracking in one calm place." },
  { icon: BellRing, title: "Proactive alerts", body: "Overdue, blocked and at-risk items surface before they hurt." },
];

function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" asChild><Link to="/login">Log in</Link></Button>
          <Button asChild><Link to="/signup">Sign up</Link></Button>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-6 md:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-12">
        <div className="fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-gold" /> Your wedding. Perfectly planned.
          </p>
          <h1 className="mt-5 text-5xl font-semibold leading-[1.02] sm:text-6xl lg:text-7xl">
            Indian weddings are beautifully <em className="text-primary">complex</em>. Planning them shouldn't be.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Samanvay turns Haldi, Mehendi, Sangeet and the big day into one connected timeline — understanding which tasks depend on which, and what to do next.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild><Link to="/signup">Plan a Wedding <ArrowRight className="size-4" /></Link></Button>
            <Button size="lg" variant="outline" asChild><Link to="/signup" search={{ role: "vendor" }}>I'm a Wedding Vendor</Link></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Or <Link to="/login" className="underline">try a demo account</Link> — no sign-up needed.</p>
        </div>
        <div className="relative">
          <img src={hero} alt="Original plum and champagne ceremonial-arch illustration" width={1280} height={1536} className="aspect-[4/5] w-full rounded-3xl object-cover shadow-lift" />
          <div className="card-surface absolute -bottom-6 left-4 right-4 flex items-center gap-3 p-4 sm:left-auto sm:right-6 sm:w-72">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Bot className="size-5" /></span>
            <div className="text-sm">
              <p className="font-medium">Finalise wedding menu is blocked</p>
              <p className="text-xs text-muted-foreground">Confirm the caterer first — due in 4 days.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t bg-card/60">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
          <h2 className="max-w-2xl text-4xl font-semibold">From planning chaos to one intelligent, organised timeline.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b) => (
              <div key={b.title} className="card-surface p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><b.icon className="size-5" /></span>
                <h3 className="mt-4 text-2xl font-semibold">{b.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:justify-between md:px-8">
        <span>© Samanvay · Prototype with demo data</span>
        <span>Made for multi-ceremony Indian weddings</span>
      </footer>
    </div>
  );
}
