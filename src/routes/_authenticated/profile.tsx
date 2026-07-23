import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Upload, Loader2, Trash2 } from "lucide-react";
import { getProfile, updateProfile } from "@/lib/history.functions";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Profile · Autopilot" },
      { name: "description", content: "Manage your Autopilot profile and avatar." },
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
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (data) {
      setFullName((data as any).full_name ?? "");
      setGh((data as any).github_username ?? "");
      setAvatar((data as any).avatar_url ?? "");
    }
  }, [data]);

  async function refreshSignedUrl(path: string) {
    const { data: s, error } = await supabase.storage
      .from("avatars")
      .createSignedUrl(path, 60 * 60 * 24 * 365);
    if (error) throw new Error(error.message);
    return s.signedUrl;
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      setErr("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErr("Image must be under 5 MB.");
      return;
    }
    setErr(null);
    setMsg(null);
    setUploading(true);
    try {
      const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw new Error(upErr.message);
      const url = await refreshSignedUrl(path);
      await fnUpdate({ data: { avatar_url: url } });
      setAvatar(url);
      qc.invalidateQueries({ queryKey: ["profile"] });
      setMsg("Avatar updated.");
    } catch (e: any) {
      setErr(e?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function removeAvatar() {
    setErr(null);
    setMsg(null);
    try {
      await fnUpdate({ data: { avatar_url: null } });
      setAvatar("");
      qc.invalidateQueries({ queryKey: ["profile"] });
      setMsg("Avatar removed.");
    } catch (e: any) {
      setErr(e?.message ?? "Failed to remove avatar");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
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
      setErr(e?.message ?? String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Profile</h1>
        <p className="text-sm text-muted-foreground">Your account and public profile details.</p>
      </div>

      <form className="blueprint-panel space-y-5 rounded-lg p-5 md:p-6" onSubmit={save}>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div
            className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-muted bg-cover bg-center"
            style={{ backgroundImage: avatar ? `url(${avatar})` : undefined }}
          >
            {!avatar && (
              <div className="flex h-full w-full items-center justify-center font-display text-2xl text-muted-foreground">
                {(fullName || user?.email || "?").slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-lg font-semibold">
              {fullName || user?.email}
            </div>
            <div className="mono-label truncate">{user?.email}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-40"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? "Uploading…" : "Upload avatar"}
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={removeAvatar}
                  className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onFile}
              />
            </div>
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
            placeholder="https://… (or use Upload avatar above)"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>

        {msg && <p className="font-mono text-xs text-emerald-600">{msg}</p>}
        {err && <p className="font-mono text-xs text-destructive">{err}</p>}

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
