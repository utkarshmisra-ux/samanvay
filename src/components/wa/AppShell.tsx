import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Bell, Bot, Briefcase, Compass, CalendarRange, ChevronLeft, ChevronsLeft, ChevronsRight, LayoutDashboard, ListChecks,
  LogOut, Menu, RotateCcw, Settings, ShieldAlert, Sparkles, Store,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useStore, useWeddingData } from "@/lib/store";
import { signOutFromSupabase } from "@/lib/auth";
import { computeAlerts } from "@/lib/logic";
import { daysUntil, fmt } from "@/lib/dates";
import { Logo } from "./ui";
import { useGo, useWorkspace, type Page } from "./workspace";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type Item = { label: string; icon: typeof Bell; page: Page | "portfolio" | "settings" };

export function AppShell({ children }: { children: ReactNode }) {
  const { role, weddingId } = useWorkspace();
  const session = useStore((s) => s.supabaseSession ?? s.session);
  const cloudSession = useStore((s) => s.supabaseSession);
  const plannerWeddings = useStore((s) => s.weddings).filter((w) => w.owner === "planner");
  const { wedding, tasks, vendors } = useWeddingData(weddingId);
  const alerts = weddingId ? computeAlerts(tasks, vendors) : [];
  const go = useGo();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px)").matches) setCollapsed(true);
  }, []);

  const wsItems: Item[] = [
    { label: role === "planner" ? "Wedding Dashboard" : "Dashboard", icon: LayoutDashboard, page: "dashboard" },
    { label: "Timeline", icon: CalendarRange, page: "timeline" },
    { label: "Tasks", icon: ListChecks, page: "tasks" },
    { label: "Vendors", icon: Store, page: "vendors" },
    { label: "Discover Vendors", icon: Compass, page: "discover" },
    { label: "Smart Alerts", icon: ShieldAlert, page: "alerts" },
    { label: "AI Assistant", icon: Bot, page: "assistant" },
  ];
  const items: Item[] = [
    ...(role === "planner" ? [{ label: "Wedding Portfolio", icon: Briefcase, page: "portfolio" as const }] : []),
    ...(weddingId ? wsItems : []),
    { label: "Profile & Settings", icon: Settings, page: "settings" },
  ];

  const base = role === "couple" ? "/app" : weddingId ? `/planner/${weddingId}` : "/planner";
  const isActive = (p: Item["page"]) => {
    if (p === "portfolio") return pathname === "/planner" || pathname === "/planner/" || pathname.startsWith("/planner/new");
    if (p === "settings") return pathname.endsWith("/settings");
    if (p === "dashboard") return pathname === base || pathname === `${base}/`;
    return pathname.startsWith(`${base}/${p}`);
  };
  const open = (p: Item["page"]) => {
    setMoreOpen(false);
    if (p === "portfolio") return navigate({ to: "/planner" });
    if (p === "settings") {
      if (role === "planner" && weddingId) return navigate({ to: "/planner/$weddingId/settings", params: { weddingId } });
      return navigate({ to: role === "couple" ? "/app/settings" : "/planner/settings" });
    }
    go(p);
  };

  const logout = async () => {
    try {
    if (cloudSession) await signOutFromSupabase();
    useStore.getState().setSupabaseSession(null);
    useStore.getState().logout();
    toast.success("Signed out");
    navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign out");
    }
  };
  const reset = () => {
    useStore.getState().resetDemo();
    toast.success("Demo data reset");
    navigate({ to: role === "couple" ? "/app" : "/planner" });
  };

  const NavList = ({ compact }: { compact?: boolean }) => (
    <nav className="flex flex-col gap-1">
      {items.map((it) => (
        <button
          key={it.page}
          onClick={() => open(it.page)}
          title={compact ? it.label : undefined}
          className={cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isActive(it.page) ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60",
            compact && "justify-center px-0",
          )}
        >
          <it.icon className="size-4 shrink-0" />
          {!compact && <span className="truncate">{it.label}</span>}
          {!compact && it.page === "alerts" && alerts.length > 0 && (
            <span className="ml-auto rounded-full bg-destructive px-1.5 text-[10px] text-destructive-foreground">{alerts.length}</span>
          )}
        </button>
      ))}
    </nav>
  );

  const mobileItems = wsItems.filter((i) => ["dashboard", "timeline", "tasks", "vendors"].includes(i.page));

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop / tablet sidebar */}
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-sidebar p-3 transition-all md:flex", collapsed ? "w-[72px]" : "w-64")}>
        <div className={cn("mb-6 flex items-center px-2 pt-2", collapsed ? "justify-center" : "justify-between")}>
          <Link to="/" aria-label="Samanvay home">{collapsed ? <Logo className="[&>span:last-child]:hidden" /> : <Logo />}</Link>
        </div>
        <NavList compact={collapsed} />
        <div className="mt-auto">
          {!collapsed && wedding && (
            <div className="mb-3 rounded-xl bg-primary p-4 text-primary-foreground">
              <p className="text-xs opacity-80">{role === "planner" ? "Client wedding" : "Your wedding"}</p>
              <p className="font-display text-lg font-semibold">{wedding.coupleNames}</p>
              <p className="text-xs opacity-80">{daysUntil(wedding.date)} days to go</p>
            </div>
          )}
          <button onClick={() => setCollapsed((c) => !c)} className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs text-muted-foreground hover:bg-sidebar-accent/60" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Collapse</>}
          </button>
        </div>
      </aside>

      <div className={cn("transition-all", collapsed ? "md:pl-[72px]" : "md:pl-64")}>
        {/* Header */}
        <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <Link to="/" className="md:hidden" aria-label="Home"><Logo className="[&>span:last-child]:hidden" /></Link>
            {role === "planner" && weddingId && (
              <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/planner" })} className="hidden sm:inline-flex">
                <ChevronLeft className="size-4" /> Back to Portfolio
              </Button>
            )}
            <div className="min-w-0 flex-1">
              {role === "planner" && weddingId ? (
                <Select value={weddingId} onValueChange={(v) => navigate({ to: "/planner/$weddingId", params: { weddingId: v } })}>
                  <SelectTrigger className="h-9 w-full max-w-[260px] border-none bg-transparent px-1 font-display text-lg font-semibold shadow-none" aria-label="Switch wedding">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {plannerWeddings.map((w) => <SelectItem key={w.id} value={w.id}>{w.coupleNames} · {w.location}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : wedding ? (
                <div className="truncate">
                  <span className="font-display text-lg font-semibold">{wedding.coupleNames}</span>
                  <span className="ml-2 hidden text-sm text-muted-foreground sm:inline">{fmt(wedding.date)} · {wedding.location}</span>
                </div>
              ) : (
                <span className="font-display text-lg font-semibold">{role === "planner" ? "Planner Studio" : "Samanvay"}</span>
              )}
            </div>
            {weddingId && (
              <Button variant="ghost" size="icon" className="relative" onClick={() => go("alerts")} aria-label={`${alerts.length} alerts`}>
                <Bell className="size-5" />
                {alerts.length > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-destructive" />}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="grid size-9 place-items-center rounded-full bg-rose text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Profile menu">
                  {session?.name?.[0] ?? "?"}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p>{session?.name}</p>
                  <p className="text-xs font-normal text-muted-foreground">{role === "planner" ? "Wedding Planner" : "Couple"} · {cloudSession ? "Cloud" : "demo"}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => open("settings")}><Settings className="size-4" /> Settings</DropdownMenuItem>
                {!cloudSession && <DropdownMenuItem onClick={reset}><RotateCcw className="size-4" /> Reset demo data</DropdownMenuItem>}
                <DropdownMenuItem onClick={logout}><LogOut className="size-4" /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-6 md:px-8 md:pb-12">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
        {weddingId ? mobileItems.map((it) => (
          <button key={it.page} onClick={() => open(it.page)} className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[11px]", isActive(it.page) ? "text-primary" : "text-muted-foreground")}>
            <it.icon className="size-5" />{it.label.replace("Wedding ", "")}
          </button>
        )) : (
          <>
            <button onClick={() => open("portfolio")} className={cn("col-span-2 flex flex-col items-center gap-0.5 py-2.5 text-[11px]", isActive("portfolio") ? "text-primary" : "text-muted-foreground")}><Briefcase className="size-5" />Portfolio</button>
            <button onClick={() => open("settings")} className={cn("col-span-2 flex flex-col items-center gap-0.5 py-2.5 text-[11px]", isActive("settings") ? "text-primary" : "text-muted-foreground")}><Settings className="size-5" />Settings</button>
          </>
        )}
        <button onClick={() => setMoreOpen(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] text-muted-foreground"><Menu className="size-5" />More</button>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader><SheetTitle className="font-display text-2xl">Menu</SheetTitle></SheetHeader>
          <div className="px-4 pb-6"><NavList /></div>
        </SheetContent>
      </Sheet>

      {/* Floating assistant */}
      {weddingId && !pathname.endsWith("/assistant") && (
        <button
          onClick={() => go("assistant")}
          className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lift transition-transform hover:scale-105 md:bottom-6 md:right-6"
          aria-label="Open Samanvay Assistant"
        >
          <Sparkles className="size-4" /><span className="hidden sm:inline">Ask Samanvay</span>
        </button>
      )}
    </div>
  );
}
