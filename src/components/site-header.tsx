import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Github, Twitter, Linkedin, Mail } from "lucide-react";
import { PipelineLogo } from "./pipeline-logo";
import { ThemeToggle } from "./theme-toggle";
import { useAuth } from "@/hooks/use-auth";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/services", label: "Services" },
  { to: "/features", label: "Features" },
  { to: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3 sm:px-6">
        {/* Logo (left) */}
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <PipelineLogo />
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-bold leading-none">Autopilot</div>
            <div className="mono-label leading-none">ai deployment pipeline</div>
          </div>
        </Link>

        {/* Nav (centered) */}
        <nav className="hidden justify-center gap-1 text-sm md:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              activeProps={{ className: "text-foreground bg-muted" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="rounded-md px-4 py-2 font-medium hover:bg-muted hover:text-foreground"
            >
              {n.label}
            </Link>
          ))}
        </nav>

        {/* Auth (right) */}
        <div className="hidden items-center gap-2 md:flex">
          {!loading && user ? (
            <Link
              to="/dashboard"
              className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="rounded-md border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
              >
                Login
              </Link>
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90"
              >
                Sign Up
              </Link>
            </>
          )}
          <ThemeToggle />
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            aria-label="Open menu"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md border border-border p-2 hover:bg-muted"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fade-in-up border-t border-border/60 bg-background md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                activeOptions={{ exact: n.to === "/" }}
                activeProps={{ className: "text-foreground bg-muted" }}
                inactiveProps={{ className: "text-muted-foreground" }}
                className="rounded-md px-3 py-2.5 text-base font-medium hover:bg-muted hover:text-foreground"
              >
                {n.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2 border-t border-border/60 pt-3">
              {!loading && user ? (
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-md bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/auth"
                    search={{ mode: "login" }}
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-md border border-border px-4 py-2.5 text-center text-sm font-semibold"
                  >
                    Login
                  </Link>
                  <Link
                    to="/auth"
                    search={{ mode: "signup" }}
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-md bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <PipelineLogo />
              <div>
                <div className="font-display text-base font-bold leading-none">Autopilot</div>
                <div className="mono-label leading-none">ai deployment pipeline</div>
              </div>
            </div>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              From repository to live URL — automatically. An AI-powered platform that reviews,
              builds, deploys, and verifies your software end to end.
            </p>
          </div>

          <div>
            <div className="mono-label mb-3">navigate</div>
            <ul className="space-y-2 text-sm">
              {NAV.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className="text-muted-foreground hover:text-foreground">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="mono-label mb-3">product</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/features" className="text-muted-foreground hover:text-foreground">
                  AI code review
                </Link>
              </li>
              <li>
                <Link to="/features" className="text-muted-foreground hover:text-foreground">
                  Automatic deployment
                </Link>
              </li>
              <li>
                <Link to="/features" className="text-muted-foreground hover:text-foreground">
                  Health verification
                </Link>
              </li>
              <li>
                <Link to="/services" className="text-muted-foreground hover:text-foreground">
                  Deployment reports
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="mono-label mb-3">connect</div>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/contact" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground">
                  <Mail className="h-3.5 w-3.5" /> Contact us
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
                >
                  <Github className="h-3.5 w-3.5" /> GitHub
                </a>
              </li>
              <li>
                <a
                  href="https://twitter.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
                >
                  <Twitter className="h-3.5 w-3.5" /> Twitter
                </a>
              </li>
              <li>
                <a
                  href="https://linkedin.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
                >
                  <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-6 sm:flex-row">
          <div className="mono-label">© {year} autopilot · by hance noubia</div>
          <div className="mono-label">powered by autopilot ai</div>
        </div>
      </div>
    </footer>
  );
}
