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
  generateRenderYaml,
  applyFix,
  rerunTests,
} from "@/lib/pipeline.functions";
import { saveDeployment } from "@/lib/history.functions";

export const Route = createFileRoute("/_authenticated/deploy")({
  component: Autopilot,
  head: () => ({
    meta: [
      { title: "Deploy New Project · Autopilot" },
      { name: "description", content: "Analyze, review, build, deploy, and verify any GitHub repository." },
    ],
  }),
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
      className={`blueprint-panel fade-in-up rounded-lg p-5 transition-all ${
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
  const strokes = "stroke-foreground/70";
  switch (variant) {
    case "repo":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <g className="iso-float">
              <path d="M20 30 L60 10 L100 30 L60 50 Z" />
              <path d="M20 30 L20 60 L60 80 L60 50" className="iso-dash" />
              <path d="M100 30 L100 60 L60 80" className="iso-dash" />
              <circle cx="60" cy="30" r="3" fill="currentColor" className="iso-pulse" />
            </g>
          </g>
        </svg>
      );
    case "review":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <rect x="20" y="15" width="80" height="60" className="iso-dash" />
            <line x1="30" y1="30" x2="90" y2="30" />
            <line x1="30" y1="40" x2="70" y2="40" />
            <line x1="30" y1="50" x2="85" y2="50" />
            <line x1="30" y1="60" x2="60" y2="60" />
            <circle cx="95" cy="20" r="4" fill="var(--accent)" className="iso-pulse" />
          </g>
        </svg>
      );
    case "build":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <rect x="15" y="35" width="30" height="30" />
            <rect x="50" y="20" width="30" height="45" className="iso-dash" />
            <rect x="85" y="45" width="20" height="20" />
            <path d="M45 50 L50 50 M80 50 L85 50" />
            <circle cx="65" cy="42" r="2" fill="var(--accent)" className="iso-pulse" />
          </g>
        </svg>
      );
    case "deploy":
      return (
        <svg viewBox="0 0 120 90" className="h-24 w-full">
          <g fill="none" strokeWidth="1" className={strokes}>
            <g className="iso-spin" style={{ transformOrigin: "60px 45px" }}>
              <circle cx="60" cy="45" r="25" className="iso-dash" />
            </g>
            <path d="M60 20 L60 70 M35 45 L85 45" />
            <circle cx="60" cy="45" r="4" fill="var(--accent)" className="iso-pulse" />
          </g>
        </svg>
      );
  }
}

function PipelineLogo() {
  // Pipeline flow with a GitHub node — the platform's identity.
  return (
    <svg viewBox="0 0 40 32" className="h-8 w-10 text-foreground">
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        {/* pipeline segments */}
        <path d="M2 16 H10" />
        <path d="M18 16 H24" strokeDasharray="2 2" />
        <path d="M32 16 H38" />
        {/* nodes */}
        <rect x="10" y="12" width="8" height="8" rx="1.5" />
        <rect x="24" y="12" width="8" height="8" rx="1.5" fill="var(--accent)" stroke="var(--accent)" />
        {/* GitHub cat mark inside first node */}
        <path
          d="M14 15.4c-.9 0-1.5.6-1.5 1.4 0 .6.4 1.1 1 1.3v.6h1v-.6c.6-.2 1-.7 1-1.3 0-.8-.6-1.4-1.5-1.4Z"
          fill="currentColor"
          stroke="none"
        />
        {/* deploy rocket dot */}
        <circle cx="28" cy="16" r="1.6" fill="var(--background)" stroke="var(--background)" />
      </g>
    </svg>
  );
}

function useDarkMode() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("autopilot-theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("autopilot-theme", dark ? "dark" : "light");
  }, [dark]);
  return { dark, toggle: () => setDark((d) => !d) };
}

const RENDER_ENV_DOC = `# ── Autopilot · Render env vars (copy/paste as-is into
#     Render → your service → Environment) ──────────────────
#
# Required. Server-side key for the Lovable AI Gateway (code review + fixes).
LOVABLE_API_KEY=

# Optional. Personal access token used as the server-wide default when
# opening pull requests. If unset, users are prompted for their own token
# in the UI when they click "Approve & apply".
#   Scope: classic \`repo\`, or fine-grained: Contents R/W + Pull requests R/W
GITHUB_TOKEN=

# Optional. HMAC secret used by /api/public/webhooks/github to verify
# incoming push / pull_request events for auto-redeploy. Must match the
# "Secret" field on your GitHub webhook.
GITHUB_WEBHOOK_SECRET=

# ── Runtime · these are also set by render.yaml, keep them here as a
#     safety net so the service starts even without the blueprint ─────
NODE_VERSION=20
NODE_ENV=production
NITRO_PRESET=node-server
PORT=10000
`;

function RenderDeployGuide() {
  const [copied, setCopied] = useState<"env" | null>(null);
  return (
    <Panel title="deploy autopilot itself on render · zero-fail guide">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.3fr_1fr]">
        <div>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground marker:text-[var(--accent)]">
            <li>
              Push this repository to GitHub (the <code className="font-mono">render.yaml</code> at the
              repo root is already valid — no <code className="font-mono">routes:</code> block).
            </li>
            <li>
              On <a className="text-[var(--accent)] underline" href="https://dashboard.render.com/select-repo?type=blueprint" target="_blank" rel="noreferrer">Render → New → Blueprint</a>,
              pick the repo. Render reads <code className="font-mono">render.yaml</code> and creates the
              web service.
            </li>
            <li>
              Open the service → <b>Environment</b> → paste the block on the right. Only fill{" "}
              <code className="font-mono">LOVABLE_API_KEY</code> to get started; the others are optional.
            </li>
            <li>
              Save. Render builds with{" "}
              <code className="font-mono">NITRO_PRESET=node-server npm install && ... npm run build</code>{" "}
              and starts <code className="font-mono">node .output/server/index.mjs</code>. Health check
              hits <code className="font-mono">/</code>.
            </li>
            <li>
              After first deploy, copy your live URL and paste the webhook{" "}
              <code className="font-mono">/api/public/webhooks/github</code> into GitHub → repo → Settings → Webhooks.
              Every push auto-redeploys.
            </li>
          </ol>
          <div className="mono-label mt-4">build command</div>
          <code className="mt-1 block break-all rounded bg-muted px-2 py-1.5 font-mono text-xs">
            NITRO_PRESET=node-server npm install --include=dev --no-audit --no-fund && NITRO_PRESET=node-server npm run build
          </code>
          <div className="mono-label mt-3">start command</div>
          <code className="mt-1 block break-all rounded bg-muted px-2 py-1.5 font-mono text-xs">
            node .output/server/index.mjs
          </code>
          <div className="mono-label mt-3">health check</div>
          <code className="mt-1 block break-all rounded bg-muted px-2 py-1.5 font-mono text-xs">
            /
          </code>
        </div>
        <div>
          <div className="mono-label mb-2">environment variables · copy/paste</div>
          <pre className="max-h-96 overflow-auto rounded bg-foreground/95 p-3 font-mono text-[11px] leading-snug text-background">
            {RENDER_ENV_DOC}
          </pre>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(RENDER_ENV_DOC);
                setCopied("env");
                setTimeout(() => setCopied(null), 1500);
              }}
              className="rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
            >
              {copied === "env" ? "copied ✓" : "copy .env block"}
            </button>
            <button
              onClick={() => {
                const blob = new Blob([RENDER_ENV_DOC], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "autopilot.render.env";
                a.click();
              }}
              className="rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
            >
              download
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Autopilot() {
  const { dark, toggle } = useDarkMode();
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
  const [renderYaml, setRenderYaml] = useState<{ yaml: string; notes: string[] } | null>(null);
  const [fixResults, setFixResults] = useState<Record<number, any>>({});
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);
  const [testRun, setTestRun] = useState<any>(null);
  const [ghToken, setGhToken] = useState<string>("");
  const [tokenPromptIdx, setTokenPromptIdx] = useState<number | null>(null);
  const [tokenError, setTokenError] = useState<string>("");

  const fnAnalyze = useServerFn(analyzeRepo);
  const fnReview = useServerFn(reviewCode);
  const fnFixes = useServerFn(proposeFixes);
  const fnBuild = useServerFn(planBuild);
  const fnDocker = useServerFn(generateDockerfile);
  const fnPlatform = useServerFn(selectPlatform);
  const fnHealth = useServerFn(healthCheck);
  const fnReport = useServerFn(generateReport);
  const fnAutoDeploy = useServerFn(autoDeploy);
  const fnRenderYaml = useServerFn(generateRenderYaml);
  const fnApplyFix = useServerFn(applyFix);
  const fnRerunTests = useServerFn(rerunTests);

  const logsRef = useRef<HTMLDivElement>(null);
  const [logs, setLogs] = useState<string[]>([]);
  function log(m: string) {
    setLogs((l) => [...l, `[${new Date().toISOString().slice(11, 19)}] ${m}`]);
  }
  useEffect(() => {
    logsRef.current?.scrollTo({ top: logsRef.current.scrollHeight });
  }, [logs]);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/public/webhooks/github`
      : "/api/public/webhooks/github";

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
    setRenderYaml(null);
    setFixResults({});
    setTestRun(null);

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
      log("Proposing safe fixes (awaiting your approval to apply)…");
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

      log("Generating render.yaml blueprint (validated schema)…");
      const ry = await fnRenderYaml({ data: { repo, detection: a.detection, buildPlan: b } });
      setRenderYaml(ry);
      log(`render.yaml ready (${ry.notes[0]})`);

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
            renderYaml: ry.yaml,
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

  async function approveFix(idx: number, fx: any, tokenOverride?: string) {
    setApplyingIdx(idx);
    setTokenError("");
    try {
      log(`Applying fix: ${fx.issueTitle}…`);
      const token = tokenOverride ?? ghToken;
      const res = await fnApplyFix({
        data: { repo, fix: fx, ...(token ? { githubToken: token } : {}) },
      });
      if ((res as any).needsToken) {
        setTokenPromptIdx(idx);
        setTokenError((res as any).message || "GitHub token required.");
        log(`Needs GitHub token to apply fix: ${fx.issueTitle}`);
        return;
      }
      setTokenPromptIdx(null);
      setFixResults((r) => ({ ...r, [idx]: res }));
      log(res.applied ? `Fix applied → ${res.prUrl ?? res.branch ?? "committed"}` : `Fix prepared: ${res.message}`);
      if (buildPlan && res.applied) {
        log("Re-running tests…");
        const t = await fnRerunTests({ data: { detection: analysis.detection, buildPlan } });
        setTestRun(t);
        log(`Tests: ${t.verdict} (${t.command})`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log(`ERROR applying fix: ${msg}`);
    } finally {
      setApplyingIdx(null);
    }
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <PipelineLogo />
            <div className="min-w-0">
              <div className="truncate font-display text-lg font-bold leading-none">Autopilot</div>
              <div className="mono-label leading-none">ai deployment pipeline</div>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-3 text-sm sm:gap-4">
            <a
              href="https://github.com"
              className="text-muted-foreground hover:text-foreground"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            <button
              onClick={toggle}
              className="rounded-md border border-border px-2 py-1.5 font-mono text-xs hover:bg-muted"
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
            >
              {dark ? "☀ light" : "☾ dark"}
            </button>
            <span className="mono-label">v1.1</span>
          </nav>
        </div>
      </header>

      {/* Hero + Input */}
      <section className="mx-auto max-w-7xl px-6 pb-8 pt-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <div className="mono-label mb-4">analyze → review → approve → fix → build → deploy → verify</div>
            <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">
              From a repository
              <br />
              to a live URL,
              <br />
              <span className="text-[var(--accent)]">automatically.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base text-muted-foreground">
              Autopilot inspects any public GitHub repository, runs an AI code review, proposes fixes
              you approve one-by-one, generates a validated Render blueprint + Dockerfile, and keeps
              the live URL in sync on every push.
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
                  {testRun && (
                    <div className="mt-3 rounded border border-[var(--success)]/40 bg-[var(--success)]/10 p-2 font-mono text-xs">
                      Last test run: {testRun.verdict} · {testRun.command}
                    </div>
                  )}
                </Panel>
              )}
            </div>
          )}

          {/* Fixes — approval workflow */}
          {fixes && fixes.fixes.length > 0 && (
            <Panel title={`ai-proposed fixes · approve to apply · ${fixes.fixes.length}`} active={stage === "fixes"}>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {fixes.fixes.map((fx: any, i: number) => {
                  const res = fixResults[i];
                  return (
                    <div key={i} className="dashed-frame rounded-md p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-semibold">{fx.issueTitle}</span>
                        <span className="mono-label">{fx.action}</span>
                        {fx.safe && (
                          <span className="rounded-sm bg-[var(--success)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-white">safe</span>
                        )}
                      </div>
                      <div className="mono-label mt-1">{fx.file}</div>
                      <p className="mt-2 text-sm text-muted-foreground">{fx.description}</p>
                      <details className="mt-2">
                        <summary className="mono-label cursor-pointer">show diff</summary>
                        <pre className="mt-2 max-h-64 overflow-auto rounded bg-foreground/95 p-3 font-mono text-[11px] leading-snug text-background">
                          {fx.diff}
                        </pre>
                      </details>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {!res ? (
                          <>
                            <button
                              onClick={() => approveFix(i, fx)}
                              disabled={applyingIdx === i}
                              className="rounded-md bg-[var(--success)] px-3 py-1.5 font-display text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
                            >
                              {applyingIdx === i ? "Applying…" : "✓ Approve & apply"}
                            </button>
                            <button
                              onClick={() => setFixResults((r) => ({ ...r, [i]: { applied: false, mode: "skipped", message: "Skipped by user." } }))}
                              className="rounded-md border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
                            >
                              Skip
                            </button>
                          </>
                        ) : (
                          <div className="w-full rounded border border-border bg-muted/40 p-2 font-mono text-xs">
                            <span className={res.applied ? "text-[var(--success)]" : "text-muted-foreground"}>
                              {res.applied ? "✓ applied" : res.mode === "skipped" ? "· skipped" : "◈ prepared"}
                            </span>{" "}
                            {res.message}
                            {res.prUrl && (
                              <a href={res.prUrl} target="_blank" rel="noreferrer" className="ml-2 text-[var(--accent)] underline">
                                open PR ↗
                              </a>
                            )}
                            {res.patch && !res.prUrl && (
                              <button
                                onClick={() => {
                                  const blob = new Blob([res.patch], { type: "text/plain" });
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement("a");
                                  a.href = url;
                                  a.download = `${fx.file.replace(/[/\\]/g, "_")}.patch`;
                                  a.click();
                                }}
                                className="ml-2 rounded border border-border px-2 py-0.5 text-[11px] hover:bg-background"
                              >
                                download patch
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {tokenPromptIdx === i && !res && (
                        <div className="mt-3 rounded-md border border-[var(--accent)]/50 bg-[var(--accent)]/5 p-3">
                          <div className="mono-label mb-1 text-[var(--accent)]">github token required</div>
                          <p className="text-xs text-muted-foreground">
                            {tokenError || "Provide a token with `repo` scope to open a PR."}{" "}
                            <a
                              href="https://github.com/settings/tokens/new?scopes=repo&description=Autopilot"
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--accent)] underline"
                            >
                              Create one →
                            </a>
                          </p>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                            <input
                              type="password"
                              value={ghToken}
                              onChange={(e) => setGhToken(e.target.value)}
                              placeholder="ghp_… or github_pat_…"
                              className="flex-1 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus:border-foreground"
                              autoFocus
                            />
                            <button
                              onClick={() => approveFix(i, fx, ghToken)}
                              disabled={!ghToken || applyingIdx === i}
                              className="rounded-md bg-[var(--accent)] px-3 py-2 font-display text-xs font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-40"
                            >
                              {applyingIdx === i ? "Applying…" : "Apply with token"}
                            </button>
                            <button
                              onClick={() => { setTokenPromptIdx(null); setTokenError(""); }}
                              className="rounded-md border border-border px-3 py-2 font-mono text-xs hover:bg-muted"
                            >
                              Cancel
                            </button>
                          </div>
                          <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                            Sent once per request over HTTPS to open the PR. Not stored on the server.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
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

          {/* Render blueprint — validated to avoid the "routes only on static" error */}
          {renderYaml && (
            <Panel title="render.yaml · validated blueprint" active={stage === "platform"}>
              <p className="mb-2 text-sm text-muted-foreground">
                {renderYaml.notes[0]} Commit this file at the repo root, then click{" "}
                <span className="font-mono">Deploy to Render</span> — the blueprint will validate cleanly.
              </p>
              <pre className="max-h-96 overflow-auto rounded bg-foreground/95 p-4 font-mono text-xs leading-relaxed text-background">
                {renderYaml.yaml}
              </pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => navigator.clipboard.writeText(renderYaml.yaml)}
                  className="rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
                >
                  copy
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([renderYaml.yaml], { type: "text/yaml" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "render.yaml";
                    a.click();
                  }}
                  className="rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
                >
                  download render.yaml
                </button>
              </div>
            </Panel>
          )}

      {/* Deploy-Autopilot-on-Render guide — copy/paste ready */}
      {analysis && <RenderDeployGuide />}

          {/* Auto-redeploy on push */}
          {analysis && (
            <Panel title="auto-redeploy on push · always in sync" active={stage === "deploy"}>
              <p className="text-sm text-muted-foreground">
                Add this webhook to your repository (Settings → Webhooks → Add webhook). Every push
                to the default branch and every merged PR will trigger a redeploy so your live URL
                stays in sync — no clicking required.
              </p>
              <div className="mt-3 space-y-2 font-mono text-xs">
                <KV k="payload url" v={<code className="break-all">{webhookUrl}</code>} />
                <KV k="content type" v="application/json" />
                <KV k="events" v="push, pull_request (merged)" />
                <KV k="secret" v="GITHUB_WEBHOOK_SECRET (server env)" />
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(webhookUrl)}
                className="mt-3 rounded border border-border px-3 py-1.5 font-mono text-xs hover:bg-muted"
              >
                copy webhook URL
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
                      ? "Your repository is running in a live environment. Every push auto-redeploys via the webhook above."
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
          <div className="mono-label">powered by autopilot ai</div>
        </div>
      </footer>
    </div>
  );
}
