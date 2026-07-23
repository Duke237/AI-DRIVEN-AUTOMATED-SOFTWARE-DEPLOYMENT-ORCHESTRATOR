import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listDeployments } from "@/lib/history.functions";

export const Route = createFileRoute("/_authenticated/history")({
  component: HistoryPage,
  head: () => ({
    meta: [
      { title: "Project History · Autopilot" },
      { name: "description", content: "All your Autopilot deployment runs." },
    ],
  }),
});

function HistoryPage() {
  const fn = useServerFn(listDeployments);
  const { data, isLoading } = useQuery({ queryKey: ["history"], queryFn: () => fn() });
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");

  const rows = (data ?? []).filter((r: any) => {
    if (status !== "all" && r.status !== status) return false;
    if (q && !`${r.repo} ${r.project_name ?? ""} ${r.platform ?? ""}`.toLowerCase().includes(q.toLowerCase()))
      return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Project History</h1>
        <p className="text-sm text-muted-foreground">
          Every pipeline run you've triggered, most recent first.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by repo or platform…"
          className="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="all">all statuses</option>
          <option value="done">done</option>
          <option value="error">error</option>
        </select>
        <Link
          to="/deploy"
          className="ml-auto rounded-md bg-primary px-4 py-2 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Deploy new project →
        </Link>
      </div>

      <div className="blueprint-panel rounded-lg p-4">
        {isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No runs match your filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left">
                  <th className="mono-label py-2">repo</th>
                  <th className="mono-label py-2">stack</th>
                  <th className="mono-label py-2">platform</th>
                  <th className="mono-label py-2">status</th>
                  <th className="mono-label py-2">live url</th>
                  <th className="mono-label py-2">date</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r.id} className="border-b border-border/40">
                    <td className="py-2 font-mono text-xs">{r.repo}</td>
                    <td className="py-2 font-mono text-xs text-muted-foreground">
                      {[r.language, r.framework].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="py-2 font-mono text-xs">{r.platform ?? "—"}</td>
                    <td className="py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                          r.status === "done" && r.health_ok !== false
                            ? "bg-[var(--success)] text-white"
                            : r.status === "error" || r.health_ok === false
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-muted"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2 font-mono text-xs">
                      {r.live_url ? (
                        <a href={r.live_url} target="_blank" rel="noreferrer" className="text-[var(--accent)] underline">
                          open ↗
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 font-mono text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
