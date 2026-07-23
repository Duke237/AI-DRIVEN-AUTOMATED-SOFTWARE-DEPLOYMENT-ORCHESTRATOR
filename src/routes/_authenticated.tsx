import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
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
  { to: "/chatbot", label: "AI Chatbot", icon: "✦" },
  { to: "/profile", label: "Profile", icon: "◉" },
  { to: "/settings", label: "Settings", icon: "⚙" },
];

function AuthenticatedLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", search: { mode: "login" } });
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const Sidebar = ({ onNav }: { onNav?: () => void }) => (
    <>
      <div className="border-b border-border/60 px-4 py-4">
        <Link to="/" onClick={onNav} className="flex items-center gap-2">
          <PipelineLogo className="h-7 w-9" />
          <div>
            <div className="font-display text-sm font-bold leading-none">Autopilot</div>
            <div className="mono-label leading-none">dashboard</div>
          </div>
        </Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {SIDE.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            onClick={onNav}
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
        <div className="mb-2 truncate px-3 text-xs text-muted-foreground" title={user!.email ?? ""}>
          {user!.email}
        </div>
        <button
          onClick={() => {
            onNav?.();
            signOut();
          }}
          className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted"
        >
          Log out
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border/60 md:flex md:flex-col">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fade-in-up fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border/60 bg-background md:hidden">
            <Sidebar onNav={() => setMobileOpen(false)} />
          </aside>
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/60 bg-background/90 px-4 py-2.5 backdrop-blur md:hidden">
          <button
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-md border border-border p-2 hover:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/dashboard" className="flex items-center gap-2">
            <PipelineLogo className="h-6 w-8" />
            <div className="font-display text-sm font-bold">Autopilot</div>
          </Link>
          <ThemeToggle />
        </header>
        <div className="sticky top-0 z-20 hidden items-center justify-end gap-2 border-b border-border/60 bg-background/85 px-6 py-2 backdrop-blur md:flex">
          <ThemeToggle />
        </div>
        <main className="flex-1 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
