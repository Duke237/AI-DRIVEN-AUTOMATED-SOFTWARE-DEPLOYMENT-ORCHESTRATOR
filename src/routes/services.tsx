import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";

export const Route = createFileRoute("/services")({
  component: ServicesPage,
  head: () => ({
    meta: [
      { title: "Services · Autopilot" },
      {
        name: "description",
        content:
          "Autopilot's services: AI analysis, code review, fixes, testing, build verification, containerization, deployment, and health monitoring.",
      },
      { property: "og:title", content: "Autopilot Services" },
      { property: "og:description", content: "The full AI deployment service catalogue." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const SERVICES = [
  { t: "AI Project Analysis", d: "Deep inspection of your repository structure, manifests, and dependencies." },
  { t: "Framework & Language Detection", d: "Automatic detection of language, framework, and package manager." },
  { t: "AI Code Review", d: "Severity-tagged findings for bugs, security issues, and code smells." },
  { t: "Safe Fix Suggestions", d: "Minimal, reversible AI-authored patches, applied only on your approval." },
  { t: "Automated Testing", d: "Detects and runs your test suite, capturing verdicts and diagnostics." },
  { t: "Build Verification", d: "Predicts install/build/start commands and validates the build." },
  { t: "Containerization", d: "Production-ready multi-stage Dockerfiles when the target benefits from it." },
  { t: "Intelligent Deployment", d: "Selects the best platform for the stack and deploys automatically." },
  { t: "Health Monitoring", d: "Real HTTP health checks on the deployed live URL." },
  { t: "AI Deployment Reports", d: "A downloadable, shareable Markdown report of every run." },
];

function ServicesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto max-w-6xl flex-1 px-6 py-16">
        <div className="mono-label mb-2">services</div>
        <h1 className="font-display text-4xl font-bold md:text-5xl">
          A full-stack automation service.
        </h1>
        <p className="mt-4 max-w-3xl text-muted-foreground">
          Every service Autopilot offers runs inside a single, coordinated pipeline. You get all of
          it, or the subset your project actually needs — decided automatically.
        </p>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <article key={s.t} className="rounded-lg border border-border/70 p-5">
              <div className="mono-label">service {String(i + 1).padStart(2, "0")}</div>
              <h2 className="mt-1 font-display text-lg font-semibold">{s.t}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
