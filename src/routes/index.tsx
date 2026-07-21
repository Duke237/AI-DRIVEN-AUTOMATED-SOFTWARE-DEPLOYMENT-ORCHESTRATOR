import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useRef, useEffect } from "react";
import {
  analyzeRepo,
  reviewCode,
  proposeFixes,
  planBuild,
  generateDockerfile,
  selectPlatform,
  healthCheck,
  generateReport,
  autoDeploy,
} from "@/lib/pipeline.functions";

export const Route = createFileRoute("/")({
  component: Autopilot,
});

type Stage =
  | "idle"
  | "analyze"
  | "review"
  | "fixes"
  | "build"
  | "docker"
  | "platform"
  | "deploy"
  | "health"
  | "report"
  | "done";

const STAGES: { key: Stage; label: string; caption: string }[] = [
  { key: "analyze", label: "Analyze", caption: "Read repo · detect stack" },
  { key: "review", label: "Review", caption: "AI code review" },
  { key: "fixes", label: "Fixes", caption: "Propose safe patches" },
  { key: "build", label: "Build Plan", caption: "Install · test · build" },
  { key: "docker", label: "Containerize", caption: "Generate Dockerfile" },
  { key: "platform", label: "Platform", caption: "Choose deployment target" },
  { key: "deploy", label: "Deploy", caption: "Trigger deployment" },
  { key: "health", label: "Health", caption: "Verify live URL" },
  { key: "report", label: "Report", caption: "Compile summary" },
];

function StageDot({ state }: { state: "pending" | "active" | "done" | "error" }) {
  const color =
    state === "done"
      ? "bg-[var(--success)]"
      : state === "active"
        ? "bg-[var(--accent)] animate-pulse"
        : state === "error"
          ? "bg-destructive"
          : "bg-border";
  return <span className={`inline-block h-2 w-2 rounded-full ${color}`} />;
}

function Panel({
  title,
  right,
  children,
  active,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <section
      className={`blueprint-panel rounded-lg p-5 transition-all ${
        active ? "shadow-[0_0_0_2px_var(--accent)]" : ""
      }`}
    >
      <header className="mb-3 flex items-center justify-between">
        <h3 className="mono-label">{title}</h3>
        <div>{right}</div>
      </header>
      {children}
    </section>
  );
}

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-border/60 py-1.5 last:border-0">
      <span className="mono-label">{k}</span>
      <span className="text-right font-mono text-sm text-foreground">{v}</span>
    </div>
  );
}

function SeverityBadge({ s }: { s: string }) {
  const map: Record<string, string> = {
    critical: "bg-destructive text-destructive-foreground",
    high: "bg-[var(--accent)] text-accent-foreground",
    medium: "bg-[var(--warning)] text-black",
    low: "bg-[var(--info)] text-white",
    info: "bg-muted text-muted-foreground",
  };
  return (
    <span className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${map[s] ?? "bg-muted"}`}>
      {s}
    </span>
  );
}

function Isometric({ variant }: { variant: "repo" | "review" | "build" | "deploy" }) {
  // Minimal blueprint isometric svg per stage
  const strokes = "stroke-foreground/70";
  switch (variant) {
    case "repo":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <path d="M20 30 L60 10 L100 30 L60 50 Z" />
            <path d="M20 30 L20 60 L60 80 L60 50" strokeDasharray="3 3" />
            <path d="M100 30 L100 60 L60 80" strokeDasharray="3 3" />
            <circle cx="60" cy="30" r="3" fill="currentColor" />
          </g>
        </svg>
      );
    case "review":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <rect x="20" y="15" width="80" height="60" strokeDasharray="3 3" />
            <line x1="30" y1="30" x2="90" y2="30" />
            <line x1="30" y1="40" x2="70" y2="40" />
            <line x1="30" y1="50" x2="85" y2="50" />
            <line x1="30" y1="60" x2="60" y2="60" />
            <circle cx="95" cy="20" r="4" fill="var(--accent)" />
          </g>
        </svg>
      );
    case "build":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <rect x="15" y="35" width="30" height="30" />
            <rect x="50" y="20" width="30" height="45" strokeDasharray="3 3" />
            <rect x="85" y="45" width="20" height="20" />
            <path d="M45 50 L50 50 M80 50 L85 50" />
          </g>
        </svg>
      );
    case "deploy":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <circle cx="60" cy="45" r="25" strokeDasharray="3 3" />
            <path d="M60 20 L60 70 M35 45 L85 45" />
            <circle cx="60" cy="45" r="4" fill="var(--accent)" />
          </g>
        </svg>
      );
  }
}

function Autopilot() {
  const [repo, setRepo] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [liveUrl, setLiveUrl] = useState("");

  const [analysis, setAnalysis] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  const [fixes, setFixes] = useState<any>(null);
  const [buildPlan, setBuildPlan] = useState<any>(null);
  const [docker, setDocker] = useState<any>(null);
  const [platform, setPlatform] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [report, setReport] = useState<string>("");
  const [deployment, setDeployment] = useState<any>(null);
  const [autoDeploying, setAutoDeploying] = useState(false);

  const fnAnalyze = useServerFn(analyzeRepo);
  const fnReview = useServerFn(reviewCode);
  const fnFixes = useServerFn(proposeFixes);
  const fnBuild = useServerFn(planBuild);
  const fnDocker = useServerFn(generateDockerfile);
  const fnPlatform = useServerFn(selectPlatform);
  const fnHealth = useServerFn(healthCheck);
  const fnReport = useServerFn(generateReport);
  const fnAutoDeploy = useServerFn(autoDeploy);

  const logsRef = useRef<HTMLDivElement>(null);
  const [logs, setLogs] = useState<string[]>([]);
  function log(m: string) {
    setLogs((l) => [...l, `[${new Date().toISOString().slice(11, 19)}] ${m}`]);
  }
  useEffect(() => {
    logsRef.current?.scrollTo({ top: logsRef.current.scrollHeight });
  }, [logs]);

  async function run() {
    setError(null);
    setLogs([]);
    setAnalysis(null);
    setReview(null);
    setFixes(null);
    setBuildPlan(null);
    setDocker(null);
    setPlatform(null);
    setHealth(null);
    setReport("");
    setDeployment(null);
    setLiveUrl("");

    try {
      setStage("analyze");
      log(`Cloning metadata for ${repo}…`);
      const a = await fnAnalyze({ data: { repo } });
      setAnalysis(a);
      log(
        `Detected ${a.detection.language} · ${a.detection.framework} · ${a.detection.projectType} (${a.fileCount} files)`,
      );

      setStage("review");
      log("Running AI code review…");
      const r = await fnReview({
        data: {
          repo,
          detection: a.detection,
          manifests: a.manifests,
          readme: a.readme,
          topDirs: a.topDirs,
        },
      });
      setReview(r);
      log(`Review complete: ${r.issues.length} issues · score ${r.overallScore}/100`);

      setStage("fixes");
      log("Proposing safe fixes…");
      const f = await fnFixes({ data: { review: r, detection: a.detection } });
      setFixes(f);
      log(`${f.fixes.length} fixes proposed (${f.fixes.filter((x: any) => x.safe).length} safe)`);

      setStage("build");
      log("Inferring install/build/test plan…");
      const b = await fnBuild({ data: { detection: a.detection, manifests: a.manifests } });
      setBuildPlan(b);
      log(`Build: ${b.buildStatus} · Tests: ${b.testStatus}`);

      setStage("docker");
      log("Generating Dockerfile…");
      const d = await fnDocker({
        data: { detection: a.detection, buildPlan: b, hasDockerfile: a.detection.hasDockerfile },
      });
      setDocker(d);
      log(`Dockerfile generated (${d.dockerfile.split("\n").length} lines)`);

      setStage("platform");
      log("Selecting deployment platform…");
      const p = await fnPlatform({ data: { detection: a.detection, repo } });
      setPlatform(p);
      log(`Platform: ${p.platform}`);

      setStage("deploy");
      log(`Auto-deploying ${a.meta.fullName} to a live environment…`);
      const dep = await fnAutoDeploy({ data: { repo, detection: a.detection } });
      setDeployment(dep);
      setLiveUrl(dep.liveUrl);
      log(`Deployed via ${dep.provider} → ${dep.liveUrl}`);

      setStage("health");
      log(`Health-checking ${dep.liveUrl}…`);
      const h = await fnHealth({ data: { url: dep.liveUrl } });
      setHealth(h);
      log(`Health: ${h.ok ? "OK" : "FAIL"} · ${h.status} · ${h.latencyMs}ms`);

      setStage("report");
      log("Compiling AI deployment report…");
      const rep = await fnReport({
        data: {
          pipeline: {
            repo,
            analysis: a,
            review: r,
            fixes: f,
            buildPlan: b,
            docker: { dockerfile: d.dockerfile.slice(0, 4000) },
            platform: p,
            deployment: dep,
            liveUrl: dep.liveUrl,
            health: h,
          },
        },
      });
      setReport(rep.markdown);
      log("Report ready.");
      setStage("done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      log(`ERROR: ${msg}`);
    }
  }

  async function runAutoDeploy() {
    if (!analysis) return;
    setAutoDeploying(true);
    setError(null);
    try {
      log("Manual auto-deploy triggered…");
      const dep = await fnAutoDeploy({ data: { repo, detection: analysis.detection } });
      setDeployment(dep);
      setLiveUrl(dep.liveUrl);
      log(`Deployed via ${dep.provider} → ${dep.liveUrl}`);
      const h = await fnHealth({ data: { url: dep.liveUrl } });
      setHealth(h);
      log(`Health: ${h.ok ? "OK" : "FAIL"} · ${h.status} · ${h.latencyMs}ms`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      log(`ERROR: ${msg}`);
    } finally {
      setAutoDeploying(false);
    }
  }

  async function runHealthCheck() {
    if (!liveUrl) return;
    log(`Health-checking ${liveUrl}…`);
    const h = await fnHealth({ data: { url: liveUrl } });
    setHealth(h);
    log(`Health: ${h.ok ? "OK" : "FAIL"} · ${h.status} · ${h.latencyMs}ms`);
  }


  const stageIdx = STAGES.findIndex((s) => s.key === stage);
  const stageState = (i: number): "pending" | "active" | "done" | "error" => {
    if (stage === "done") return "done";
    if (error && i === stageIdx) return "error";
    if (i < stageIdx) return "done";
    if (i === stageIdx) return "active";
    return "pending";
  };
  const running = stage !== "idle" && stage !== "done" && !error;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-border/60 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 32 32" className="h-7 w-7">
              <g fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="4" y="4" width="24" height="24" strokeDasharray="2 2" />
                <path d="M10 16 L16 10 L22 16 L16 22 Z" fill="currentColor" />
              </g>
            </svg>
            <div>
              <div className="font-display text-lg font-bold leading-none">Autopilot</div>
              <div className="mono-label leading-none">ai deployment pipeline</div>
            </div>
          </div>
          <nav className="flex items-center gap-6 text-sm">
            <a
              href="https://github.com"
              className="text-muted-foreground hover:text-foreground"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            <span className="mono-label">v1.0</span>
          </nav>
        </div>
      </header>

      {/* Hero + Input */}
      <section className="mx-auto max-w-7xl px-6 pb-8 pt-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="mono-label mb-4">analyze → review → fix → build → deploy → verify → report</div>
            <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">
              From a repository
              <br />
              to a live URL,
              <br />
              <span className="text-[var(--accent)]">automatically.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base text-muted-foreground">
              Autopilot inspects any public GitHub repository, runs an AI code review, generates a
              production Dockerfile, chooses the right hosting platform, and verifies the live
              deployment — end to end.
            </p>

            <div className="mt-8 dashed-frame rounded-lg p-5">
              <label className="mono-label mb-2 block">github repository</label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  placeholder="owner/repo or https://github.com/owner/repo"
                  className="flex-1 rounded-md border border-input bg-background px-3 py-2.5 font-mono text-sm outline-none focus:border-foreground"
                  disabled={running}
                />
                <button
                  onClick={run}
                  disabled={!repo || running}
                  className="rounded-md bg-primary px-5 py-2.5 font-display text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
                >
                  {running ? "Running…" : "Run pipeline"}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {["vercel/next.js", "expressjs/express", "tiangolo/fastapi", "gin-gonic/gin"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setRepo(s)}
                    className="rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs text-muted-foreground hover:text-foreground"
                    disabled={running}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pipeline visual */}
          <div className="blueprint-panel rounded-lg p-6">
            <div className="mono-label mb-4">pipeline · {stage}</div>
            <ol className="space-y-3">
              {STAGES.map((s, i) => {
                const st = stageState(i);
                return (
                  <li key={s.key} className="flex items-center gap-3">
                    <StageDot state={st} />
                    <div className="flex flex-1 items-baseline justify-between gap-2 border-b border-dashed border-border/60 pb-2">
                      <div>
                        <div className="font-display text-sm font-semibold">{s.label}</div>
                        <div className="mono-label">{s.caption}</div>
                      </div>
                      <span className="mono-label">
                        {st === "done" ? "ok" : st === "active" ? "run" : st === "error" ? "err" : "—"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {error && (
              <div className="mt-4 rounded border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                {error}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Logs */}
      {logs.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pb-8">
          <Panel title="live log">
            <div
              ref={logsRef}
              className="max-h-48 overflow-y-auto rounded bg-foreground/95 p-3 font-mono text-xs leading-relaxed text-background"
            >
              {logs.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </Panel>
        </section>
      )}

      {/* Results grid */}
      {(analysis || review || buildPlan || docker || platform || health || report) && (
        <section className="mx-auto max-w-7xl space-y-6 px-6 pb-16">
          {analysis && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Panel title="project analysis" active={stage === "analyze"}>
                <Isometric variant="repo" />
                <div className="mt-3 space-y-0.5">
                  <KV k="repo" v={analysis.meta.fullName} />
                  <KV k="language" v={analysis.detection.language} />
                  <KV k="framework" v={analysis.detection.framework} />
                  <KV k="type" v={analysis.detection.projectType} />
                  <KV k="package mgr" v={analysis.detection.packageManager} />
                  <KV k="files" v={analysis.fileCount} />
                  <KV k="stars" v={analysis.meta.stars} />
                  <KV k="license" v={analysis.meta.license ?? "—"} />
                  <KV k="branch" v={analysis.meta.defaultBranch} />
                  <KV k="port" v={analysis.detection.entryPorts.join(", ")} />
                </div>
              </Panel>

              {review && (
                <Panel title="ai code review" active={stage === "review"}>
                  <Isometric variant="review" />
                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <div className="mono-label">score</div>
                      <div className="font-display text-3xl font-bold">{review.overallScore}<span className="text-muted-foreground text-lg">/100</span></div>
                    </div>
                    <div className="text-right">
                      <div className="mono-label">issues</div>
                      <div className="font-display text-3xl font-bold">{review.issues.length}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{review.summary}</p>
                  <div className="mt-4 space-y-2">
                    {review.issues.slice(0, 4).map((iss: any, i: number) => (
                      <div key={i} className="rounded border border-border/70 p-2">
                        <div className="flex items-center gap-2">
                          <SeverityBadge s={iss.severity} />
                          <span className="mono-label">{iss.category}</span>
                        </div>
                        <div className="mt-1 text-sm font-semibold">{iss.title}</div>
                        {iss.file && <div className="mono-label">{iss.file}</div>}
                      </div>
                    ))}
                    {review.issues.length > 4 && (
                      <div className="mono-label text-center">+{review.issues.length - 4} more</div>
                    )}
                  </div>
                </Panel>
              )}

              {buildPlan && (
                <Panel title="build & test plan" active={stage === "build"}>
                  <Isometric variant="build" />
                  <div className="mt-3 space-y-0.5">
                    <KV k="install" v={<code className="text-xs">{buildPlan.installCommand}</code>} />
                    <KV k="build" v={<code className="text-xs">{buildPlan.buildCommand}</code>} />
                    <KV k="test" v={<code className="text-xs">{buildPlan.testCommand || "—"}</code>} />
                    <KV k="start" v={<code className="text-xs">{buildPlan.startCommand}</code>} />
                    <KV k="node" v={buildPlan.nodeVersion ?? "—"} />
                    <KV
                      k="build status"
                      v={<SeverityBadge s={buildPlan.buildStatus === "will-succeed" ? "info" : buildPlan.buildStatus === "risky" ? "medium" : "critical"} />}
                    />
                    <KV
                      k="tests"
                      v={<SeverityBadge s={buildPlan.testStatus === "will-pass" ? "info" : buildPlan.testStatus === "no-tests" ? "info" : "medium"} />}
                    />
                  </div>
                  {buildPlan.envVars?.length > 0 && (
                    <div className="mt-3">
                      <div className="mono-label mb-1">required env</div>
                      <div className="flex flex-wrap gap-1">
                        {buildPlan.envVars.map((e: string) => (
                          <code key={e} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{e}</code>
                        ))}
                      </div>
                    </div>
                  )}
                </Panel>
              )}
            </div>
          )}

          {fixes && fixes.fixes.length > 0 && (
            <Panel title={`ai-proposed fixes · ${fixes.fixes.length}`} active={stage === "fixes"}>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {fixes.fixes.map((fx: any, i: number) => (
                  <details key={i} className="dashed-frame rounded-md p-3 open:bg-muted/40">
                    <summary className="cursor-pointer">
                      <span className="font-display text-sm font-semibold">{fx.issueTitle}</span>
                      <span className="mono-label ml-2">{fx.action}</span>
                      {fx.safe && (
                        <span className="ml-2 rounded-sm bg-[var(--success)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-white">safe</span>
                      )}
                      <div className="mono-label mt-1">{fx.file}</div>
                    </summary>
                    <p className="mt-2 text-sm text-muted-foreground">{fx.description}</p>
                    <pre className="mt-2 max-h-64 overflow-auto rounded bg-foreground/95 p-3 font-mono text-[11px] leading-snug text-background">
                      {fx.diff}
                    </pre>
                  </details>
                ))}
              </div>
            </Panel>
          )}

          {docker && (
            <Panel title="generated dockerfile" active={stage === "docker"}>
              <pre className="max-h-96 overflow-auto rounded bg-foreground/95 p-4 font-mono text-xs leading-relaxed text-background">
                {docker.dockerfile}
              </pre>
              <button
                onClick={() => navigator.clipboard.writeText(docker.dockerfile)}
                className="mt-3 rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
              >
                copy dockerfile
              </button>
            </Panel>
          )}

          {analysis && (
            <Panel title="one-click auto deploy" active={stage === "deploy"}>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex-1">
                  <div className="font-display text-2xl font-bold">
                    {deployment ? `Live on ${deployment.provider}` : "Ready to deploy"}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {deployment
                      ? "Your repository is running in a live environment. No account or setup required."
                      : "Click Auto Deploy — we pick the best credential-free live host, boot the repo, and return the URL."}
                  </p>
                  {deployment && (
                    <a
                      href={deployment.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block break-all font-mono text-sm text-[var(--accent)] underline"
                    >
                      {deployment.liveUrl}
                    </a>
                  )}
                </div>
                <button
                  onClick={runAutoDeploy}
                  disabled={autoDeploying || running}
                  className="rounded-md bg-[var(--accent)] px-6 py-3 font-display text-base font-semibold text-accent-foreground shadow-lg transition hover:opacity-90 disabled:opacity-40"
                >
                  {autoDeploying ? "Deploying…" : deployment ? "Redeploy" : "Auto Deploy →"}
                </button>
              </div>
              {deployment && (
                <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                  <KV k="provider" v={deployment.provider} />
                  <KV k="kind" v={deployment.kind} />
                  <KV k="status" v={<span className="text-[var(--success)]">LIVE</span>} />
                  <KV k="started" v={new Date(deployment.startedAt).toLocaleTimeString()} />
                </div>
              )}
            </Panel>
          )}



          {platform && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Panel title="deployment platform" active={stage === "platform" || stage === "deploy"}>
                <Isometric variant="deploy" />
                <div className="mt-2 flex items-baseline justify-between">
                  <div className="font-display text-3xl font-bold">{platform.platform}</div>
                  <div className="mono-label">{platform.estimatedCost}</div>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{platform.reason}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={platform.deployUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-[var(--accent)] px-4 py-2 font-display text-sm font-semibold text-accent-foreground hover:opacity-90"
                  >
                    Deploy to {platform.platform} →
                  </a>
                  <button
                    onClick={() => navigator.clipboard.writeText(platform.cliCommand)}
                    className="rounded-md border border-border px-4 py-2 font-mono text-xs hover:bg-muted"
                  >
                    copy CLI
                  </button>
                </div>
                <div className="mono-label mt-4 mb-1">cli</div>
                <code className="block truncate rounded bg-muted px-2 py-1.5 font-mono text-xs">
                  {platform.cliCommand}
                </code>
                {platform.alternatives?.length > 0 && (
                  <div className="mt-4">
                    <div className="mono-label mb-1">alternatives</div>
                    <ul className="space-y-1">
                      {platform.alternatives.map((alt: any, i: number) => (
                        <li key={i} className="text-sm">
                          <span className="font-semibold">{alt.name}</span>{" "}
                          <span className="text-muted-foreground">— {alt.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Panel>

              <Panel title="live health check" active={stage === "health"}>
                <label className="mono-label mb-1 block">live url</label>
                <div className="flex gap-2">
                  <input
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://your-deployed-app.com"
                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus:border-foreground"
                  />
                  <button
                    onClick={runHealthCheck}
                    disabled={!liveUrl}
                    className="rounded-md border border-border px-3 py-2 font-mono text-xs hover:bg-muted disabled:opacity-40"
                  >
                    check
                  </button>
                </div>
                {health ? (
                  <div className="mt-4 space-y-0.5">
                    <KV
                      k="status"
                      v={
                        <span className={health.ok ? "text-[var(--success)]" : "text-destructive"}>
                          {health.ok ? "HEALTHY" : "UNHEALTHY"} · {health.status}
                        </span>
                      }
                    />
                    <KV k="latency" v={`${health.latencyMs} ms`} />
                    <KV k="content-type" v={health.contentType ?? "—"} />
                    <div className="mono-label mt-3 mb-1">response sample</div>
                    <pre className="max-h-40 overflow-auto rounded bg-muted p-2 font-mono text-[11px]">
                      {health.bodySample}
                    </pre>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Paste your deployment URL after the platform provisions it and we'll ping it live.
                  </p>
                )}
              </Panel>
            </div>
          )}

          {report && (
            <Panel title="ai deployment report" active={stage === "report" || stage === "done"}>
              <div className="prose prose-sm max-w-none whitespace-pre-wrap font-mono text-sm leading-relaxed text-foreground">
                {report}
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => {
                    const blob = new Blob([report], { type: "text/markdown" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${analysis?.meta.fullName.replace("/", "-") ?? "report"}-deployment.md`;
                    a.click();
                  }}
                  className="rounded-md bg-primary px-4 py-2 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Download report (.md)
                </button>
                <button
                  onClick={() => navigator.clipboard.writeText(report)}
                  className="rounded-md border border-border px-4 py-2 font-mono text-xs hover:bg-muted"
                >
                  copy
                </button>
              </div>
            </Panel>
          )}
        </section>
      )}

      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <div className="mono-label">autopilot · ai-powered deployment pipeline</div>
          <div className="mono-label">powered by lovable ai</div>
        </div>
      </footer>
    </div>
  );
}
