import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

// GitHub push/PR webhook — triggers auto-redeploy of the live URL.
// Configure in the target repo: Settings → Webhooks → Payload URL =
//   https://<this-host>/api/public/webhooks/github
// Content type: application/json, Secret: GITHUB_WEBHOOK_SECRET.
export const Route = createFileRoute("/api/public/webhooks/github")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const secret = process.env.GITHUB_WEBHOOK_SECRET;
        if (secret) {
          const sig = request.headers.get("x-hub-signature-256") ?? "";
          const expected =
            "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
          const a = Buffer.from(sig);
          const b = Buffer.from(expected);
          if (a.length !== b.length || !timingSafeEqual(a, b)) {
            return new Response("Invalid signature", { status: 401 });
          }
        }
        const event = request.headers.get("x-github-event") ?? "unknown";
        let payload: any = {};
        try {
          payload = JSON.parse(raw);
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        // Only redeploy on push to default branch or on merged PR.
        const isPush =
          event === "push" &&
          payload.ref &&
          payload.repository?.default_branch &&
          payload.ref === `refs/heads/${payload.repository.default_branch}`;
        const isMergedPr =
          event === "pull_request" &&
          payload.action === "closed" &&
          payload.pull_request?.merged === true;

        if (!isPush && !isMergedPr) {
          return Response.json({ ok: true, skipped: true, event });
        }

        const fullName = payload.repository?.full_name as string | undefined;
        if (!fullName) return new Response("Missing repository", { status: 400 });

        // Stateless "redeploy" — for credential-free live envs (StackBlitz /
        // CodeSandbox / Gitpod) the URL rebuilds on visit, so a HEAD ping is
        // enough to warm the workspace. For Render/Vercel, the platform's
        // native auto-deploy handles the rebuild; this endpoint records it.
        const urls = [
          `https://stackblitz.com/github/${fullName}`,
          `https://codesandbox.io/p/github/${fullName}/main`,
          `https://gitpod.io/#https://github.com/${fullName}`,
        ];
        await Promise.allSettled(
          urls.map((u) =>
            fetch(u, { method: "GET", redirect: "follow" }).catch(() => null),
          ),
        );
        console.log(`[webhook] redeploy triggered for ${fullName} (${event})`);
        return Response.json({
          ok: true,
          event,
          repo: fullName,
          redeployedAt: new Date().toISOString(),
        });
      },
      GET: async () =>
        Response.json({
          ok: true,
          hint: "POST GitHub webhook events (push, pull_request) here.",
        }),
    },
  },
});
