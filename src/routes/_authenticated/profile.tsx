import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getProfile, updateProfile } from "@/lib/history.functions";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Profile · Autopilot" },
      { name: "description", content: "Manage your Autopilot profile." },
    ],
  }),
});

function ProfilePage() {
  const { user } = useAuth();
  const fnGet = useServerFn(getProfile);
  const fnUpdate = useServerFn(updateProfile);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["profile"], queryFn: () => fnGet() });

  const [fullName, setFullName] = useState("");
  const [gh, setGh] = useState("");
  const [avatar, setAvatar] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      setFullName((data as any).full_name ?? "");
      setGh((data as any).github_username ?? "");
      setAvatar((data as any).avatar_url ?? "");
    }
  }, [data]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await fnUpdate({
        data: {
          full_name: fullName || null,
          github_username: gh || null,
          avatar_url: avatar || null,
        },
      });
      setMsg("Profile saved.");
      qc.invalidateQueries({ queryKey: ["profile"] });
    } catch (e: any) {
      setMsg(`Error: ${e?.message ?? e}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Profile</h1>
        <p className="text-sm text-muted-foreground">Your account and public profile details.</p>
      </div>

      <form className="blueprint-panel space-y-4 rounded-lg p-6" onSubmit={save}>
        <div className="flex items-center gap-4">
          <div
            className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-border bg-muted bg-cover bg-center"
            style={{ backgroundImage: avatar ? `url(${avatar})` : undefined }}
          />
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-semibold">
              {fullName || user?.email}
            </div>
            <div className="mono-label truncate">{user?.email}</div>
          </div>
        </div>

        <div>
          <label className="mono-label mb-1 block">full name</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mono-label mb-1 block">github username</label>
          <input
            value={gh}
            onChange={(e) => setGh(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mono-label mb-1 block">avatar url</label>
          <input
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="https://…"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>

        {msg && <p className="font-mono text-xs text-muted-foreground">{msg}</p>}

        <button
          type="submit"
          disabled={saving || isLoading}
          className="rounded-md bg-primary px-4 py-2 font-display text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
    </div>
  );
}
