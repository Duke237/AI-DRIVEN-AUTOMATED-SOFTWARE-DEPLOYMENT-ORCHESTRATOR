import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { PipelineLogo } from "@/components/pipeline-logo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

const SIDE = [
  { to: "/dashboard", label: "Dashboard", icon: "▦" },
  { to: "/deploy", label: "Deploy New Project", icon: "▶" },
  { to: "/history", label: "Project History", icon: "◷" },
  { to: "/profile", label: "Profile", icon: "◉" },
  { to: "/settings", label: "Settings", icon: "⚙" },
];

function AuthenticatedLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", search: { mode: "login" } });
    }
  }, [loading, user, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 border-r border-border/60 md:flex md:flex-col">
        <div className="border-b border-border/60 px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <PipelineLogo className="h-7 w-9" />
            <div>
              <div className="font-display text-sm font-bold leading-none">Autopilot</div>
              <div className="mono-label leading-none">dashboard</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {SIDE.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              activeProps={{ className: "bg-muted text-foreground" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted hover:text-foreground"
            >
              <span className="font-mono text-xs opacity-70">{s.icon}</span>
              {s.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border/60 p-3">
          <div className="mb-2 truncate px-3 text-xs text-muted-foreground" title={user.email ?? ""}>
            {user.email}
          </div>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/" });
            }}
            className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border/60 px-4 py-3 md:hidden">
          <Link to="/dashboard" className="flex items-center gap-2">
            <PipelineLogo className="h-6 w-8" />
            <div className="font-display text-sm font-bold">Autopilot</div>
          </Link>
          <ThemeToggle />
        </header>
        <div className="hidden items-center justify-end gap-2 border-b border-border/60 px-6 py-2 md:flex">
          <ThemeToggle />
        </div>
        <main className="flex-1 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
