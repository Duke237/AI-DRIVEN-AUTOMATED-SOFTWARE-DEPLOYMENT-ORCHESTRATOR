import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { PipelineLogo } from "@/components/pipeline-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/use-auth";

const searchSchema = z.object({
  mode: z.enum(["login", "signup"]).default("login").optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => searchSchema.parse(s),
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in · Autopilot" },
      { name: "description", content: "Sign in or create your Autopilot account to deploy projects." },
    ],
  }),
});

function AuthPage() {
  const { mode = "login" } = useSearch({ from: "/auth" });
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [isSignup, setIsSignup] = useState(mode === "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => setIsSignup(mode === "signup"), [mode]);
  useEffect(() => {
    if (!authLoading && user) navigate({ to: "/dashboard" });
  }, [authLoading, user, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    setBusy(true);
    try {
      if (isSignup) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        setOk("Account created. Redirecting…");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e: any) {
      setErr(e?.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <PipelineLogo />
            <div className="font-display text-lg font-bold">Autopilot</div>
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="blueprint-panel rounded-lg p-6">
            <div className="mb-4">
              <div className="mono-label">{isSignup ? "create account" : "welcome back"}</div>
              <h1 className="mt-1 font-display text-2xl font-bold">
                {isSignup ? "Sign up for Autopilot" : "Log in to Autopilot"}
              </h1>
            </div>
            <form onSubmit={submit} className="space-y-3">
              {isSignup && (
                <div>
                  <label className="mono-label mb-1 block">full name</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-foreground"
                    autoComplete="name"
                  />
                </div>
              )}
              <div>
                <label className="mono-label mb-1 block">email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-foreground"
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="mono-label mb-1 block">password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-foreground"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                />
              </div>
              {err && (
                <div className="rounded border border-destructive/40 bg-destructive/10 p-2 font-mono text-xs text-destructive">
                  {err}
                </div>
              )}
              {ok && (
                <div className="rounded border border-[var(--success)]/40 bg-[var(--success)]/10 p-2 font-mono text-xs text-[var(--success)]">
                  {ok}
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-md bg-primary px-4 py-2.5 font-display text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
              </button>
            </form>
            <div className="mt-4 text-center text-sm text-muted-foreground">
              {isSignup ? (
                <>
                  Already have an account?{" "}
                  <Link to="/auth" search={{ mode: "login" }} className="text-[var(--accent)] underline">
                    Log in
                  </Link>
                </>
              ) : (
                <>
                  New to Autopilot?{" "}
                  <Link to="/auth" search={{ mode: "signup" }} className="text-[var(--accent)] underline">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
