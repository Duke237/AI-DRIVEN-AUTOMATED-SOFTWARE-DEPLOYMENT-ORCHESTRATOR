import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About · Autopilot" },
      {
        name: "description",
        content:
          "Autopilot is an AI-powered software deployment platform that automates the end-to-end pipeline from repository to a live URL.",
      },
      { property: "og:title", content: "About Autopilot" },
      { property: "og:description", content: "The AI-powered deployment platform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto max-w-4xl flex-1 px-6 py-16">
        <div className="mono-label mb-2">about</div>
        <h1 className="font-display text-4xl font-bold md:text-5xl">
          Software gets built. Autopilot ships it.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Autopilot is an AI-powered software development and deployment platform designed to
          transform any software repository into a tested, built, deployed, and verified
          application — publicly accessible at a live URL.
        </p>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="blueprint-panel rounded-lg p-6">
            <h2 className="font-display text-xl font-semibold">What we do</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              We orchestrate an intelligent pipeline: analysis, code review, safe fix suggestions,
              automated testing, build verification, containerization, intelligent platform
              selection, deployment, and health verification — all in one flow.
            </p>
          </div>
          <div className="blueprint-panel rounded-lg p-6">
            <h2 className="font-display text-xl font-semibold">Why it matters</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Modern software delivery is filled with repetitive, error-prone steps. Autopilot
              removes them so teams can focus on the product, not the pipeline.
            </p>
          </div>
        </div>
        <div className="mt-10">
          <h2 className="font-display text-2xl font-semibold">Built by hance noubia</h2>
          <p className="mt-2 text-muted-foreground">
            Autopilot is developed and maintained by hance noubia. The mission is simple: make
            deployment feel like nothing more than a button click, backed by a fleet of AI agents.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
