import { Link } from "@tanstack/react-router";
import { PipelineLogo } from "./pipeline-logo";
import { ThemeToggle } from "./theme-toggle";
import { useAuth } from "@/hooks/use-auth";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/services", label: "Services" },
  { to: "/features", label: "Features" },
  { to: "/contact", label: "Contact Us" },
];

export function SiteHeader() {
  const { user, loading } = useAuth();
  return (
    <header className="border-b border-border/60 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <PipelineLogo />
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-bold leading-none">Autopilot</div>
            <div className="mono-label leading-none">ai deployment pipeline</div>
          </div>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeProps={{ className: "text-foreground bg-muted" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="rounded px-3 py-1.5 hover:text-foreground hover:bg-muted"
            >
              {n.label}
            </Link>
          ))}
          <span className="mx-1 h-5 w-px bg-border" />
          {!loading && user ? (
            <Link
              to="/dashboard"
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                Login
              </Link>
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Sign Up
              </Link>
            </>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-6">
        <div className="mono-label">autopilot · ai-powered deployment pipeline</div>
        <div className="mono-label">powered by autopilot ai · by hance noubia</div>
      </div>
    </footer>
  );
}
