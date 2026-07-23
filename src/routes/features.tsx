import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";

export const Route = createFileRoute("/features")({
  component: FeaturesPage,
  head: () => ({
    meta: [
      { title: "Features · Autopilot" },
      {
        name: "description",
        content:
          "Autopilot features: automated pipeline, live URL generation, AI review, safe fixes, health monitoring, and deployment reports.",
      },
      { property: "og:title", content: "Autopilot Features" },
      { property: "og:description", content: "The end-to-end feature set of Autopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const FEATURES = [
  { t: "One-click pipeline", d: "Paste a repository URL, click deploy. The rest is automated." },
  { t: "AI project analysis", d: "Understands the stack, manifests, and structure of your repository." },
  { t: "Structured code review", d: "AI review with severity-graded findings across bugs and security." },
  { t: "Approve-and-apply fixes", d: "Every AI-authored fix requires your explicit approval before it lands." },
  { t: "Automated tests & builds", d: "Runs the test suite and verifies the production build." },
  { t: "Containerization on demand", d: "Generates Dockerfiles only when they add real value." },
  { t: "Intelligent platform choice", d: "Chooses Vercel, Render, Railway, or a sandbox based on the stack." },
  { t: "Live URL", d: "Returns a publicly reachable live URL as soon as deployment is verified." },
  { t: "Health checks", d: "Real HTTP requests against your live URL, with status and latency." },
  { t: "Deployment reports", d: "A full Markdown deployment report per run, downloadable and shareable." },
  { t: "Project history", d: "All your runs saved to your dashboard, with search and filtering." },
  { t: "Continuous redeploys", d: "Optional GitHub webhook redeploys on every push or PR merge." },
];

function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto max-w-6xl flex-1 px-6 py-16">
        <div className="mono-label mb-2">features</div>
        <h1 className="font-display text-4xl font-bold md:text-5xl">Everything, in one pipeline.</h1>
        <p className="mt-4 max-w-3xl text-muted-foreground">
          Autopilot is more than a deploy button — it's an entire ops team compressed into a single
          workflow. Here's what you get.
        </p>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.t} className="blueprint-panel rounded-lg p-5">
              <h2 className="font-display text-lg font-semibold">{f.t}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
