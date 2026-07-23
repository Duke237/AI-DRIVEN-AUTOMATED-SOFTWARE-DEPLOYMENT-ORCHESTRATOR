import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/site-header";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () => ({
    meta: [
      { title: "Contact · Autopilot" },
      {
        name: "description",
        content: "Get in touch with the Autopilot team for questions, feedback, or partnerships.",
      },
      { property: "og:title", content: "Contact Autopilot" },
      { property: "og:description", content: "Reach out to the Autopilot team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-16">
        <div className="mono-label mb-2">contact us</div>
        <h1 className="font-display text-4xl font-bold md:text-5xl">Let's talk.</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Questions, feedback, integrations, or partnerships — write to us and we'll get back to
          you.
        </p>
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="blueprint-panel rounded-lg p-6">
            <h2 className="font-display text-xl font-semibold">By email</h2>
            <p className="mt-2 text-sm text-muted-foreground">General enquiries and support:</p>
            <a
              className="mt-2 inline-block font-mono text-sm text-[var(--accent)] underline"
              href="mailto:hello@autopilot.dev"
            >
              hello@autopilot.dev
            </a>
            <h2 className="mt-6 font-display text-xl font-semibold">Maintainer</h2>
            <p className="mt-2 text-sm text-muted-foreground">Built and maintained by hance noubia.</p>
          </div>
          <form
            className="blueprint-panel space-y-3 rounded-lg p-6"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.target as HTMLFormElement;
              const fd = new FormData(form);
              const subject = encodeURIComponent(`Autopilot enquiry from ${fd.get("name") ?? "someone"}`);
              const body = encodeURIComponent(`${fd.get("message") ?? ""}\n\nReply to: ${fd.get("email") ?? ""}`);
              window.location.href = `mailto:hello@autopilot.dev?subject=${subject}&body=${body}`;
              setSent(true);
            }}
          >
            <div>
              <label className="mono-label mb-1 block">name</label>
              <input
                name="name"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mono-label mb-1 block">email</label>
              <input
                name="email"
                type="email"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mono-label mb-1 block">message</label>
              <textarea
                name="message"
                required
                rows={5}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-primary px-4 py-2.5 font-display text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {sent ? "Opened your mail app…" : "Send message"}
            </button>
          </form>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
