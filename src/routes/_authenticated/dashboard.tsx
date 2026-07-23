import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { dashboardStats } from "@/lib/history.functions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
  head: () => ({
    meta: [
      { title: "Dashboard · Autopilot" },
      { name: "description", content: "Overview of your Autopilot projects and deployments." },
    ],
  }),
});

function StatCard({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="blueprint-panel rounded-lg p-5">
      <div className="mono-label">{label}</div>
      <div className={`mt-2 font-display text-4xl font-bold ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

function DashboardPage() {
  const fn = useServerFn(dashboardStats);
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => fn({}),
  });

  const totals = data?.totals ?? { projects: 0, deployments: 0, successful: 0, failed: 0 };
  const recent = data?.recent ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            High-level overview of your Autopilot projects.
          </p>
        </div>
        <Link
          to="/deploy"
          className="rounded-md bg-primary px-4 py-2 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Deploy new project →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="total projects" value={isLoading ? "—" : totals.projects} />
        <StatCard label="total deployments" value={isLoading ? "—" : totals.deployments} />
        <StatCard
          label="successful"
          value={isLoading ? "—" : totals.successful}
          tone="text-[var(--success)]"
        />
        <StatCard
          label="failed"
          value={isLoading ? "—" : totals.failed}
          tone="text-destructive"
        />
      </div>

      <section className="blueprint-panel rounded-lg p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="mono-label">recent deployments</h2>
          <Link to="/history" className="mono-label text-[var(--accent)] hover:underline">
            view all →
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No deployments yet. <Link to="/deploy" className="text-[var(--accent)] underline">Deploy your first project</Link>.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left">
                  <th className="mono-label py-2">repo</th>
                  <th className="mono-label py-2">platform</th>
                  <th className="mono-label py-2">status</th>
                  <th className="mono-label py-2">live url</th>
                  <th className="mono-label py-2">date</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r: any) => (
                  <tr key={r.id} className="border-b border-border/40">
                    <td className="py-2 font-mono text-xs">{r.repo}</td>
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
      </section>
    </div>
  );
}
