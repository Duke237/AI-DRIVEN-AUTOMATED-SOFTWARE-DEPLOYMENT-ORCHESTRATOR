import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
  head: () => ({
    meta: [
      { title: "Settings · Autopilot" },
      { name: "description", content: "Preferences and account controls for Autopilot." },
    ],
  }),
});

function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { dark, toggle } = useTheme();

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 6) return setMsg("Password must be at least 6 characters.");
    if (pw !== pw2) return setMsg("Passwords don't match.");
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) throw error;
      setMsg("Password updated.");
      setPw("");
      setPw2("");
    } catch (e: any) {
      setMsg(`Error: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  }

  async function signOutEverywhere() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Preferences and account controls.</p>
      </div>

      <section className="blueprint-panel space-y-3 rounded-lg p-6">
        <h2 className="font-display text-lg font-semibold">Appearance</h2>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm">Dark mode</div>
            <div className="mono-label">currently: {dark ? "dark" : "light"}</div>
          </div>
          <button
            onClick={toggle}
            className="rounded-md border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
          >
            toggle
          </button>
        </div>
      </section>

      <section className="blueprint-panel space-y-3 rounded-lg p-6">
        <h2 className="font-display text-lg font-semibold">Account</h2>
        <div className="mono-label">signed in as</div>
        <div className="font-mono text-sm">{user?.email}</div>
      </section>

      <form className="blueprint-panel space-y-3 rounded-lg p-6" onSubmit={updatePassword}>
        <h2 className="font-display text-lg font-semibold">Change password</h2>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="new password"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <input
          type="password"
          value={pw2}
          onChange={(e) => setPw2(e.target.value)}
          placeholder="confirm new password"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        {msg && <p className="font-mono text-xs text-muted-foreground">{msg}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-primary px-4 py-2 font-display text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Updating…" : "Update password"}
        </button>
      </form>

      <section className="rounded-lg border border-destructive/40 p-6">
        <h2 className="font-display text-lg font-semibold text-destructive">Danger zone</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign out of your Autopilot session on this browser.
        </p>
        <button
          onClick={signOutEverywhere}
          className="mt-3 rounded-md border border-destructive px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10"
        >
          Log out
        </button>
      </section>
    </div>
  );
}
