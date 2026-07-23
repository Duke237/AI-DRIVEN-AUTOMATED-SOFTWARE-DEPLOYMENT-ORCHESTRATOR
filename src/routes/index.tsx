import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Autopilot — From repository to live URL, automatically" },
      {
        name: "description",
        content:
          "Autopilot is an AI-powered software development and deployment platform. Turn any GitHub repository into a tested, built, deployed, verified, publicly accessible application.",
      },
      { property: "og:title", content: "Autopilot — From repository to live URL, automatically" },
      {
        property: "og:description",
        content:
          "Autopilot is an AI-powered software development and deployment platform. Turn any GitHub repository into a tested, built, deployed, verified, publicly accessible application.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Autopilot — From repository to live URL, automatically" },
      { name: "twitter:description", content: "Autopilot is an AI-powered software development and deployment platform. Turn any GitHub repository into a tested, built, deployed, verified, publicly accessible application." },
    ],
  }),
});

function Landing() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Hero authed={!!user} />
        <WorkflowSection />
        <FeaturesSection />
        <BenefitsSection />
        <CTASection authed={!!user} />
      </main>
      <SiteFooter />
    </div>
  );
}

function Hero({ authed }: { authed: boolean }) {
  return (
    <section className="mx-auto max-w-7xl px-6 pb-8 pt-16">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <div className="mono-label mb-4">
            analyze → review → fix → build → containerize → deploy → verify → live url
          </div>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">
            From a repository
            <br />
            to a live URL,
            <br />
            <span className="text-[var(--accent)]">automatically.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base text-muted-foreground">
            Autopilot is an AI-powered platform that transforms any software repository into a
            tested, built, deployed, and verified application — publicly accessible at a live URL,
            with a full AI-generated deployment report you can download and share.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {authed ? (
              <Link
                to="/deploy"
                className="rounded-md bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Deploy a project →
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  search={{ mode: "signup" }}
                  className="rounded-md bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Get started free →
                </Link>
                <Link
                  to="/features"
                  className="rounded-md border border-border px-6 py-3 font-display text-sm font-semibold hover:bg-muted"
                >
                  See how it works
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="blueprint-panel rounded-lg p-6">
          <div className="mono-label mb-4">the autopilot pipeline</div>
          <ol className="space-y-2">
            {[
              "Repository ingest",
              "AI project analysis",
              "Framework & language detection",
              "AI code review",
              "Bug & security analysis",
              "Safe fix suggestions",
              "Automated testing",
              "Build verification",
              "Containerization (when required)",
              "Intelligent platform selection",
              "Automatic deployment",
              "Health verification",
              "Live URL",
              "AI-generated deployment report",
            ].map((s, i) => (
              <li key={s} className="flex items-baseline gap-3 border-b border-dashed border-border/60 py-1.5 text-sm">
                <span className="mono-label w-6 text-right">{String(i + 1).padStart(2, "0")}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section id="how" className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="mono-label mb-2">how it works</div>
        <h2 className="font-display text-3xl font-bold md:text-4xl">
          A single button. A complete pipeline.
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Paste a GitHub repository URL. Autopilot's AI agents inspect the codebase, review it for
          bugs and vulnerabilities, propose safe fixes for your approval, generate a build plan and
          Dockerfile when needed, choose the best deployment platform for the stack, deploy the
          application, verify it is live, and return a downloadable AI report — end to end.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              t: "Repository → Analysis",
              d: "Reads manifests, structure, and README to detect language, framework, entry ports, and project type.",
            },
            {
              t: "Analysis → AI Review",
              d: "Runs a structured AI code review to surface bugs, security issues, and code smells with severity levels.",
            },
            {
              t: "Review → Safe Fixes",
              d: "Proposes minimal, reversible patches — you approve each one before it lands in your repository.",
            },
            {
              t: "Fixes → Tests & Build",
              d: "Infers install, test, and build commands and verifies that the project compiles cleanly.",
            },
            {
              t: "Build → Containerization",
              d: "Generates a production-ready multi-stage Dockerfile when the target platform benefits from it.",
            },
            {
              t: "Container → Live URL",
              d: "Picks the best platform, deploys, health-checks the live endpoint, and returns the URL with a report.",
            },
          ].map((c) => (
            <div key={c.t} className="blueprint-panel rounded-lg p-5">
              <div className="mono-label">step</div>
              <h3 className="mt-1 font-display text-lg font-semibold">{c.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{c.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSection() {
  const items = [
    { t: "AI project analysis", d: "Deep-inspection of repository structure, manifests, and dependencies." },
    { t: "Framework detection", d: "Automatic detection of language, framework, package manager, and entry ports." },
    { t: "AI code review", d: "Structured review producing severity-tagged bugs, security issues, and smells." },
    { t: "Automated testing", d: "Infers the test command and runs it, capturing verdicts and diagnostics." },
    { t: "Build verification", d: "Predicts install/build/start commands and validates that the build succeeds." },
    { t: "Containerization", d: "Generates a Dockerfile only when the deployment target benefits from it." },
    { t: "Intelligent deployment", d: "Picks the best platform for the stack — Vercel, Render, Railway, or a sandbox." },
    { t: "Health monitoring", d: "Real HTTP health checks against the deployed live URL, with latency & status." },
    { t: "Live URL generation", d: "Returns a publicly reachable URL as soon as the deployment is verified." },
    { t: "AI deployment reports", d: "A complete Markdown report of the run — downloadable and shareable." },
  ];
  return (
    <section id="features" className="border-t border-border/60">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="mono-label mb-2">features</div>
        <h2 className="font-display text-3xl font-bold md:text-4xl">
          Everything the platform does — end to end.
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <div key={it.t} className="rounded-lg border border-border/70 p-5">
              <h3 className="font-display text-lg font-semibold">{it.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{it.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BenefitsSection() {
  const items = [
    "Reduces manual deployment work",
    "Simplifies the development-to-deployment process",
    "Reduces configuration errors",
    "Automates repetitive deployment tasks",
    "Provides continuous deployment feedback",
    "Automatically returns a live application URL",
  ];
  return (
    <section id="benefits" className="border-t border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="mono-label mb-2">benefits</div>
        <h2 className="font-display text-3xl font-bold md:text-4xl">Why teams use Autopilot.</h2>
        <ul className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((b) => (
            <li key={b} className="dashed-frame flex items-start gap-3 rounded-md p-4">
              <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
              <span className="text-sm">{b}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CTASection({ authed }: { authed: boolean }) {
  return (
    <section className="border-t border-border/60">
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="font-display text-3xl font-bold md:text-4xl">
          Ship what your repository was always meant to be.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
          Create a free account, connect a repository, and let Autopilot handle the rest.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to={authed ? "/deploy" : "/auth"}
            search={authed ? undefined : { mode: "signup" }}
            className="rounded-md bg-primary px-6 py-3 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {authed ? "Deploy a project →" : "Sign up free →"}
          </Link>
          <Link
            to="/contact"
            className="rounded-md border border-border px-6 py-3 font-display text-sm font-semibold hover:bg-muted"
          >
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}
