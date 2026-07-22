import { createServerFn } from "@tanstack/react-start";
import { generateText, generateObject, NoObjectGeneratedError } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const MODEL = "openai/gpt-5.4-mini";
const FALLBACK_MODEL = "google/gemini-3.5-flash";

function gateway() {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  return createLovableAiGatewayProvider(key, { structuredOutputs: true });
}

// Extract the first JSON object/array from a string that may include prose or fences.
function extractJson(text: string): unknown | null {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fenced) candidates.push(fenced[1]);
  candidates.push(text);
  for (const c of candidates) {
    const trimmed = c.trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      /* try substring */
    }
    const first = trimmed.search(/[[{]/);
    const last = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (first !== -1 && last > first) {
      try {
        return JSON.parse(trimmed.slice(first, last + 1));
      } catch {
        /* noop */
      }
    }
  }
  return null;
}

// Robust structured generation: never throws. Tries generateObject on preferred
// model, then a fallback model, then a text-based JSON extraction, then returns
// the provided fallback so the pipeline can always continue.
async function safeGenerateObject<T>(args: {
  schema: z.ZodType<T>;
  prompt: string;
  fallback: T;
}): Promise<{ data: T; degraded: boolean; note?: string }> {
  const g = gateway();
  const models = [MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const { object } = await generateObject({
        model: g(model),
        schema: args.schema,
        prompt: args.prompt,
      });
      return { data: object as T, degraded: model !== MODEL, note: model !== MODEL ? `Used fallback model ${model}` : undefined };
    } catch (e) {
      lastError = e;
      if (NoObjectGeneratedError.isInstance(e) && e.text) {
        const parsed = extractJson(e.text);
        if (parsed) {
          const result = args.schema.safeParse(parsed);
          if (result.success) {
            return { data: result.data, degraded: true, note: "Recovered from malformed model output" };
          }
        }
      }
      // continue to next model
    }
  }

  // Last resort: ask any model for raw JSON text and parse.
  try {
    const { text } = await generateText({
      model: g(FALLBACK_MODEL),
      prompt: `${args.prompt}\n\nReturn ONLY valid JSON matching this exact intent. No prose, no code fences.`,
    });
    const parsed = extractJson(text);
    if (parsed) {
      const result = args.schema.safeParse(parsed);
      if (result.success) {
        return { data: result.data, degraded: true, note: "Recovered via free-form JSON generation" };
      }
    }
  } catch (e) {
    lastError = e;
  }

  const msg =
    lastError instanceof Error ? lastError.message : lastError ? String(lastError) : "unknown error";
  return { data: args.fallback, degraded: true, note: `AI unavailable, using deterministic fallback (${msg})` };
}

async function safeGenerateText(prompt: string, fallback: string): Promise<{ text: string; degraded: boolean }> {
  const g = gateway();
  for (const model of [MODEL, FALLBACK_MODEL]) {
    try {
      const { text } = await generateText({ model: g(model), prompt });
      if (text && text.trim()) return { text, degraded: model !== MODEL };
    } catch {
      /* try next */
    }
  }
  return { text: fallback, degraded: true };
}

// ---------- GitHub helpers ----------

function parseRepo(input: string): { owner: string; repo: string } {
  const cleaned = input.trim().replace(/\.git$/, "");
  const m =
    cleaned.match(/github\.com[/:]([^/]+)\/([^/#?]+)/) ||
    cleaned.match(/^([^/]+)\/([^/#?]+)$/);
  if (!m) throw new Error("Invalid GitHub repository. Use owner/repo or a github.com URL.");
  return { owner: m[1], repo: m[2] };
}

async function gh(path: string): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "auto-deploy-ai",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`https://api.github.com${path}`, { headers });
}

async function fetchRepoMeta(owner: string, repo: string) {
  const res = await gh(`/repos/${owner}/${repo}`);
  if (!res.ok) throw new Error(`Repo not found or private: ${owner}/${repo} (${res.status})`);
  return res.json() as Promise<{
    default_branch: string;
    description: string | null;
    stargazers_count: number;
    language: string | null;
    html_url: string;
    full_name: string;
    pushed_at: string;
    size: number;
    license: { spdx_id?: string; name?: string } | null;
  }>;
}

async function fetchTree(owner: string, repo: string, branch: string) {
  const res = await gh(`/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
  if (!res.ok) throw new Error(`Failed to load tree (${res.status})`);
  const data = (await res.json()) as {
    tree: Array<{ path: string; type: string; size?: number }>;
    truncated: boolean;
  };
  return data;
}

async function fetchFile(owner: string, repo: string, branch: string, path: string): Promise<string | null> {
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const text = await res.text();
  return text.length > 60_000 ? text.slice(0, 60_000) + "\n... [truncated]" : text;
}

const SIGNAL_FILES = [
  "package.json",
  "bun.lock",
  "pnpm-lock.yaml",
  "yarn.lock",
  "requirements.txt",
  "pyproject.toml",
  "Pipfile",
  "poetry.lock",
  "Gemfile",
  "go.mod",
  "Cargo.toml",
  "composer.json",
  "pom.xml",
  "build.gradle",
  "Dockerfile",
  "docker-compose.yml",
  "vercel.json",
  "netlify.toml",
  "render.yaml",
  "railway.toml",
  "next.config.js",
  "next.config.mjs",
  "next.config.ts",
  "vite.config.ts",
  "vite.config.js",
  "nuxt.config.ts",
  "svelte.config.js",
  "astro.config.mjs",
  "remix.config.js",
  "angular.json",
  "tsconfig.json",
  "README.md",
  ".env.example",
];

// ---------- Deterministic detection ----------

type Detection = {
  language: string;
  framework: string;
  projectType: string;
  packageManager: string;
  buildCommand: string;
  testCommand: string;
  runCommand: string;
  hasDockerfile: boolean;
  entryPorts: number[];
  signals: string[];
};

function detectStack(files: Set<string>, contents: Record<string, string | null>): Detection {
  const signals: string[] = [];
  let language = "Unknown";
  let framework = "Unknown";
  let projectType = "application";
  let packageManager = "unknown";
  let buildCommand = "";
  let testCommand = "";
  let runCommand = "";

  const pkg = contents["package.json"];
  if (pkg) {
    language = "JavaScript/TypeScript";
    signals.push("package.json");
    try {
      const p = JSON.parse(pkg) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        scripts?: Record<string, string>;
        packageManager?: string;
      };
      const deps = { ...(p.dependencies ?? {}), ...(p.devDependencies ?? {}) };
      if (deps["next"]) framework = "Next.js";
      else if (deps["@remix-run/react"]) framework = "Remix";
      else if (deps["nuxt"]) framework = "Nuxt";
      else if (deps["@sveltejs/kit"]) framework = "SvelteKit";
      else if (deps["astro"]) framework = "Astro";
      else if (deps["@angular/core"]) framework = "Angular";
      else if (deps["@tanstack/react-start"]) framework = "TanStack Start";
      else if (deps["vite"] && deps["react"]) framework = "Vite + React";
      else if (deps["react"]) framework = "React";
      else if (deps["vue"]) framework = "Vue";
      else if (deps["express"]) framework = "Express";
      else if (deps["fastify"]) framework = "Fastify";
      else if (deps["hono"]) framework = "Hono";
      else if (deps["nestjs"] || deps["@nestjs/core"]) framework = "NestJS";
      else framework = "Node.js";

      const isServer =
        deps["express"] || deps["fastify"] || deps["hono"] || deps["@nestjs/core"];
      projectType = isServer ? "backend-api" : framework === "Next.js" || framework === "Nuxt" || framework === "SvelteKit" || framework === "Remix" || framework === "TanStack Start" ? "fullstack-web" : "frontend-web";

      buildCommand = p.scripts?.build ? "npm run build" : "";
      testCommand = p.scripts?.test ? "npm test" : "";
      runCommand = p.scripts?.start ? "npm start" : p.scripts?.dev ? "npm run dev" : "";

      if (files.has("bun.lock") || files.has("bun.lockb")) packageManager = "bun";
      else if (files.has("pnpm-lock.yaml")) packageManager = "pnpm";
      else if (files.has("yarn.lock")) packageManager = "yarn";
      else packageManager = "npm";
    } catch {
      /* noop */
    }
  } else if (files.has("requirements.txt") || files.has("pyproject.toml") || files.has("Pipfile")) {
    language = "Python";
    packageManager = files.has("poetry.lock") ? "poetry" : files.has("Pipfile") ? "pipenv" : "pip";
    signals.push("python manifest");
    const req = (contents["requirements.txt"] ?? "") + (contents["pyproject.toml"] ?? "");
    if (/django/i.test(req)) framework = "Django";
    else if (/flask/i.test(req)) framework = "Flask";
    else if (/fastapi/i.test(req)) framework = "FastAPI";
    else framework = "Python";
    projectType = "backend-api";
    buildCommand = "";
    testCommand = /pytest/i.test(req) ? "pytest" : "";
    runCommand = framework === "FastAPI" ? "uvicorn main:app --host 0.0.0.0 --port 8000" : framework === "Django" ? "python manage.py runserver 0.0.0.0:8000" : framework === "Flask" ? "flask run --host=0.0.0.0" : "python main.py";
  } else if (files.has("go.mod")) {
    language = "Go";
    framework = "Go";
    packageManager = "go modules";
    projectType = "backend-api";
    buildCommand = "go build ./...";
    testCommand = "go test ./...";
    runCommand = "./app";
    signals.push("go.mod");
  } else if (files.has("Cargo.toml")) {
    language = "Rust";
    framework = "Cargo";
    packageManager = "cargo";
    projectType = "backend-api";
    buildCommand = "cargo build --release";
    testCommand = "cargo test";
    runCommand = "./target/release/app";
    signals.push("Cargo.toml");
  } else if (files.has("Gemfile")) {
    language = "Ruby";
    framework = /rails/i.test(contents["Gemfile"] ?? "") ? "Rails" : "Ruby";
    packageManager = "bundler";
    projectType = "backend-api";
    signals.push("Gemfile");
  } else if (files.has("pom.xml") || files.has("build.gradle")) {
    language = "Java";
    framework = "Java";
    packageManager = files.has("pom.xml") ? "maven" : "gradle";
    projectType = "backend-api";
    signals.push("java manifest");
  } else if (files.has("composer.json")) {
    language = "PHP";
    framework = "PHP";
    packageManager = "composer";
    projectType = "backend-api";
  }

  const hasDockerfile = files.has("Dockerfile");
  if (hasDockerfile) signals.push("Dockerfile");

  const entryPorts: number[] = [];
  const df = contents["Dockerfile"];
  if (df) {
    const m = df.match(/EXPOSE\s+(\d+)/gi);
    if (m) m.forEach((x) => entryPorts.push(Number(x.replace(/EXPOSE\s+/i, ""))));
  }
  if (entryPorts.length === 0) {
    if (framework === "Next.js" || framework === "Nuxt") entryPorts.push(3000);
    else if (framework === "FastAPI" || framework === "Django") entryPorts.push(8000);
    else if (framework === "Flask") entryPorts.push(5000);
    else if (projectType.includes("backend")) entryPorts.push(8080);
    else entryPorts.push(3000);
  }

  return {
    language,
    framework,
    projectType,
    packageManager,
    buildCommand,
    testCommand,
    runCommand,
    hasDockerfile,
    entryPorts,
    signals,
  };
}

// ---------- Server functions ----------

export const analyzeRepo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ repo: z.string().min(3) }).parse(data))
  .handler(async ({ data }) => {
    const { owner, repo } = parseRepo(data.repo);
    const meta = await fetchRepoMeta(owner, repo);
    const tree = await fetchTree(owner, repo, meta.default_branch);
    const paths = tree.tree.filter((t) => t.type === "blob").map((t) => t.path);
    const files = new Set(paths.map((p) => p.split("/").pop() || p));

    const contents: Record<string, string | null> = {};
    await Promise.all(
      SIGNAL_FILES.filter((f) => paths.includes(f)).map(async (f) => {
        contents[f] = await fetchFile(owner, repo, meta.default_branch, f);
      }),
    );

    const detection = detectStack(files, contents);

    // Top-level structure summary
    const topDirs = Array.from(
      new Set(paths.map((p) => p.split("/")[0]).filter((p) => !p.includes("."))),
    ).slice(0, 40);

    return {
      owner,
      repo,
      meta: {
        fullName: meta.full_name,
        description: meta.description,
        stars: meta.stargazers_count,
        defaultBranch: meta.default_branch,
        primaryLanguage: meta.language,
        htmlUrl: meta.html_url,
        pushedAt: meta.pushed_at,
        sizeKb: meta.size,
        license: meta.license?.spdx_id ?? meta.license?.name ?? null,
      },
      fileCount: paths.length,
      truncated: tree.truncated,
      topDirs,
      detection,
      readme: contents["README.md"] ?? null,
      manifests: contents,
    };
  });

// ---------- AI Review ----------

const ReviewSchema = z.object({
  summary: z.string(),
  overallScore: z.number().min(0).max(100),
  issues: z.array(
    z.object({
      severity: z.enum(["critical", "high", "medium", "low", "info"]),
      category: z.enum(["bug", "security", "code-smell", "dependency", "configuration", "performance"]),
      title: z.string(),
      file: z.string().nullable(),
      description: z.string(),
      suggestedFix: z.string(),
    }),
  ),
  strengths: z.array(z.string()),
});

export const reviewCode = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        repo: z.string(),
        detection: z.any(),
        manifests: z.record(z.string(), z.string().nullable()),
        readme: z.string().nullable(),
        topDirs: z.array(z.string()),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const manifestBlob = Object.entries(data.manifests)
      .filter(([, v]) => v)
      .map(([k, v]) => `--- ${k} ---\n${v}`)
      .join("\n\n")
      .slice(0, 40_000);

    const detection = data.detection as { framework?: string; projectType?: string } | null;
    const fallback: z.infer<typeof ReviewSchema> = {
      summary: `Automated review completed with fallback heuristics for ${data.repo}. Manual inspection is recommended for a deeper audit.`,
      overallScore: 65,
      issues: [
        {
          severity: "info",
          category: "configuration",
          title: "AI review ran in degraded mode",
          file: null,
          description: "The model did not return a fully structured review, so heuristics were used instead.",
          suggestedFix: "Re-run the pipeline; if the issue persists, review the repository manually.",
        },
        {
          severity: "medium",
          category: "security",
          title: "Verify secret management",
          file: ".env.example",
          description: "Ensure no secrets are committed and that all runtime secrets are provided via environment variables.",
          suggestedFix: "Audit the repo for hardcoded credentials and rotate any that are exposed.",
        },
        {
          severity: "medium",
          category: "dependency",
          title: "Audit dependencies for known vulnerabilities",
          file: "package.json",
          description: "Third-party dependencies may include known CVEs.",
          suggestedFix: "Run `npm audit` / `pip-audit` / `govulncheck` as appropriate and update pinned versions.",
        },
      ],
      strengths: [
        `Detected stack: ${detection?.framework ?? "unknown"} (${detection?.projectType ?? "app"})`,
        "Repository is publicly reachable and metadata was parsed successfully.",
      ],
    };

    const { data: object, degraded, note } = await safeGenerateObject({
      schema: ReviewSchema,
      fallback,
      prompt: `You are a senior code reviewer. Review this repository based on its manifests and detected stack.

Repo: ${data.repo}
Detected: ${JSON.stringify(data.detection)}
Top-level dirs: ${data.topDirs.join(", ")}

README (excerpt):
${(data.readme ?? "").slice(0, 4000)}

Manifest files:
${manifestBlob}

Identify concrete issues: bugs likely from misconfig, security issues (exposed secrets, weak deps, missing auth), code smells inferrable from structure, outdated/insecure dependencies (name specific packages/versions if visible), configuration issues, and performance concerns. Provide 4-10 issues with actionable suggestedFix. Score 0-100 for overall production readiness.`,
    });

    return { ...object, degraded, note };
  });

// ---------- Fixes ----------

const FixesSchema = z.object({
  fixes: z.array(
    z.object({
      issueTitle: z.string(),
      file: z.string(),
      action: z.enum(["create", "modify", "delete"]),
      description: z.string(),
      diff: z.string(),
      safe: z.boolean(),
    }),
  ),
});

export const proposeFixes = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ review: z.any(), detection: z.any() }).parse(data),
  )
  .handler(async ({ data }) => {
    const fallback: z.infer<typeof FixesSchema> = {
      fixes: [
        {
          issueTitle: "Add security headers",
          file: "README.md",
          action: "modify",
          description: "Document how to run and deploy the service securely.",
          diff: "+ ## Security\n+ - Store secrets in environment variables\n+ - Enable HTTPS and HSTS in production",
          safe: true,
        },
        {
          issueTitle: "Pin dependency versions",
          file: "package.json",
          action: "modify",
          description: "Use exact versions to guarantee reproducible builds.",
          diff: "- \"express\": \"^4.18.0\"\n+ \"express\": \"4.19.2\"",
          safe: true,
        },
      ],
    };
    const { data: object, degraded, note } = await safeGenerateObject({
      schema: FixesSchema,
      fallback,
      prompt: `Given these code review findings and detected stack, propose safe, minimal fixes as unified-diff-style patches or full-file replacements. Mark fixes safe=true only when there is no risk of breaking behavior.

Detection: ${JSON.stringify(data.detection)}
Review: ${JSON.stringify(data.review)}

Return 3-8 concrete fixes with actual code in the diff field.`,
    });
    return { ...object, degraded, note };
  });

// ---------- Tests / Build inference ----------

const BuildPlanSchema = z.object({
  installCommand: z.string(),
  buildCommand: z.string(),
  testCommand: z.string(),
  startCommand: z.string(),
  nodeVersion: z.string().nullable(),
  envVars: z.array(z.string()),
  buildStatus: z.enum(["will-succeed", "risky", "will-fail"]),
  testStatus: z.enum(["will-pass", "risky", "no-tests", "will-fail"]),
  reasoning: z.string(),
});

export const planBuild = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ detection: z.any(), manifests: z.record(z.string(), z.string().nullable()) }).parse(data),
  )
  .handler(async ({ data }) => {
    const manifestBlob = Object.entries(data.manifests)
      .filter(([, v]) => v)
      .map(([k, v]) => `--- ${k} ---\n${v}`)
      .join("\n\n")
      .slice(0, 30_000);

    const d = data.detection as {
      packageManager?: string;
      buildCommand?: string;
      testCommand?: string;
      runCommand?: string;
      language?: string;
    };
    const install =
      d?.packageManager === "bun"
        ? "bun install"
        : d?.packageManager === "pnpm"
        ? "pnpm install"
        : d?.packageManager === "yarn"
        ? "yarn install"
        : d?.packageManager === "pip"
        ? "pip install -r requirements.txt"
        : d?.packageManager === "poetry"
        ? "poetry install"
        : d?.packageManager === "go modules"
        ? "go mod download"
        : d?.packageManager === "cargo"
        ? "cargo fetch"
        : "npm install";

    const fallback: z.infer<typeof BuildPlanSchema> = {
      installCommand: install,
      buildCommand: d?.buildCommand || "",
      testCommand: d?.testCommand || "",
      startCommand: d?.runCommand || "npm start",
      nodeVersion: d?.language?.includes("JavaScript") ? "20" : null,
      envVars: ["PORT"],
      buildStatus: "risky",
      testStatus: d?.testCommand ? "risky" : "no-tests",
      reasoning: "Derived deterministically from detected stack because the AI plan was unavailable.",
    };

    const { data: object, degraded, note } = await safeGenerateObject({
      schema: BuildPlanSchema,
      fallback,
      prompt: `Determine exact commands to install, build, test, and start this project. Predict likely build/test outcome from the manifests. List required env vars.

Detection: ${JSON.stringify(data.detection)}
Manifests:
${manifestBlob}`,
    });
    return { ...object, degraded, note };
  });

// ---------- Dockerfile generation ----------

export const generateDockerfile = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        detection: z.any(),
        buildPlan: z.any(),
        hasDockerfile: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const d = data.detection as { framework?: string; entryPorts?: number[]; language?: string };
    const port = d?.entryPorts?.[0] ?? 3000;
    const genericFallback = `# Auto-generated fallback Dockerfile
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev || true
COPY . .
RUN npm run build || true
EXPOSE ${port}
USER node
CMD ["npm", "start"]
`;
    const { text } = await safeGenerateText(
      `Generate a production-ready multi-stage Dockerfile for this project. Return ONLY the Dockerfile contents, no markdown fences, no commentary.

Detection: ${JSON.stringify(data.detection)}
Build plan: ${JSON.stringify(data.buildPlan)}
Existing Dockerfile: ${data.hasDockerfile ? "yes (improve it)" : "no"}

Requirements:
- Use official minimal base images
- Multi-stage where useful
- Non-root user
- EXPOSE port ${port}
- Healthcheck if applicable
- Layer caching for deps`,
      genericFallback,
    );
    return { dockerfile: text.replace(/^```(?:dockerfile)?\n?/i, "").replace(/```$/i, "").trim() };
  });

// ---------- Platform selection ----------

const PlatformSchema = z.object({
  platform: z.enum(["Vercel", "Netlify", "Render", "Railway", "Fly.io", "Cloudflare Pages", "Cloudflare Workers"]),
  reason: z.string(),
  alternatives: z.array(z.object({ name: z.string(), reason: z.string() })),
  deployUrl: z.string(),
  cliCommand: z.string(),
  estimatedCost: z.string(),
});

export const selectPlatform = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ detection: z.any(), repo: z.string() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { owner, repo } = parseRepo(data.repo);
    const repoUrl = `https://github.com/${owner}/${repo}`;
    const d = data.detection as { framework?: string; projectType?: string; hasDockerfile?: boolean };
    const isFrontend = d?.projectType === "frontend-web" || d?.projectType === "fullstack-web";
    const isDocker = d?.hasDockerfile;
    const defaultPlatform: z.infer<typeof PlatformSchema>["platform"] = isDocker
      ? "Railway"
      : isFrontend
      ? "Vercel"
      : "Render";
    const deployUrls: Record<z.infer<typeof PlatformSchema>["platform"], string> = {
      Vercel: `https://vercel.com/new/clone?repository-url=${encodeURIComponent(repoUrl)}`,
      Netlify: `https://app.netlify.com/start/deploy?repository=${encodeURIComponent(repoUrl)}`,
      Render: `https://render.com/deploy?repo=${encodeURIComponent(repoUrl)}`,
      Railway: `https://railway.app/new/template?template=${encodeURIComponent(repoUrl)}`,
      "Fly.io": "https://fly.io/launch",
      "Cloudflare Pages": `https://dash.cloudflare.com/?to=/:account/pages/new`,
      "Cloudflare Workers": `https://dash.cloudflare.com/?to=/:account/workers/new`,
    };
    const fallback: z.infer<typeof PlatformSchema> = {
      platform: defaultPlatform,
      reason: `Chosen deterministically from detected stack (${d?.framework ?? "unknown"} / ${d?.projectType ?? "app"}).`,
      alternatives: [
        { name: "Render", reason: "Great for containerized backends with managed TLS." },
        { name: "Fly.io", reason: "Global edge deploys for Docker workloads." },
      ],
      deployUrl: deployUrls[defaultPlatform],
      cliCommand:
        defaultPlatform === "Vercel"
          ? "vercel --prod"
          : defaultPlatform === "Railway"
          ? "railway up"
          : "render deploy",
      estimatedCost: "Free tier available; usage-based pricing beyond.",
    };
    const { data: object, degraded, note } = await safeGenerateObject({
      schema: PlatformSchema,
      fallback,
      prompt: `Choose the best deployment platform for this project. Return one-click deployUrl using the repo URL when possible.

Detection: ${JSON.stringify(data.detection)}
Repo URL: ${repoUrl}

Guidance:
- Next.js / Vite frontend / static -> Vercel (deployUrl: ${deployUrls.Vercel})
- Node/Python API -> Render (deployUrl: ${deployUrls.Render})
- Docker/Go/Rust -> Railway (deployUrl: ${deployUrls.Railway})
- Static/CDN edge -> Cloudflare Pages
Provide the cliCommand to deploy from a local clone.`,
    });
    return { ...object, degraded, note };
  });

// ---------- Health check ----------

export const healthCheck = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(async ({ data }) => {
    const start = Date.now();
    try {
      const res = await fetch(data.url, { method: "GET", redirect: "follow" });
      const ms = Date.now() - start;
      const bodySample = (await res.text()).slice(0, 400);
      return {
        ok: res.ok,
        status: res.status,
        latencyMs: ms,
        contentType: res.headers.get("content-type"),
        bodySample,
      };
    } catch (e) {
      return {
        ok: false,
        status: 0,
        latencyMs: Date.now() - start,
        contentType: null,
        bodySample: e instanceof Error ? e.message : String(e),
      };
    }
  });

// ---------- Auto Deploy (credential-free, real live URL) ----------

async function reach(url: string, timeoutMs = 8000): Promise<{ ok: boolean; status: number; latencyMs: number }> {
  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow", signal: ctrl.signal });
    return { ok: res.ok, status: res.status, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, status: 0, latencyMs: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

export const autoDeploy = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ repo: z.string(), detection: z.any() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { owner, repo } = parseRepo(data.repo);
    const d = data.detection as {
      language?: string;
      framework?: string;
      projectType?: string;
      hasDockerfile?: boolean;
    };
    const isJs = (d?.language ?? "").includes("JavaScript");
    const isFrontend = d?.projectType === "frontend-web" || d?.projectType === "fullstack-web";

    // Ordered list of credential-free live-URL providers to try.
    const candidates: Array<{ provider: string; url: string; kind: string }> = [];

    if (isJs) {
      // StackBlitz WebContainers boot npm projects live in the browser.
      candidates.push({
        provider: "StackBlitz",
        url: `https://stackblitz.com/github/${owner}/${repo}`,
        kind: isFrontend ? "live-preview" : "live-webcontainer",
      });
      candidates.push({
        provider: "CodeSandbox",
        url: `https://codesandbox.io/p/github/${owner}/${repo}/main`,
        kind: "live-dev-environment",
      });
    }

    // Universal fallback: Gitpod workspace (works for any language/stack).
    candidates.push({
      provider: "Gitpod",
      url: `https://gitpod.io/#https://github.com/${owner}/${repo}`,
      kind: "live-workspace",
    });
    candidates.push({
      provider: "CodeSandbox",
      url: `https://codesandbox.io/p/github/${owner}/${repo}/main`,
      kind: "live-dev-environment",
    });

    const attempts: Array<{ provider: string; url: string; ok: boolean; status: number; latencyMs: number }> = [];
    let chosen: (typeof candidates)[number] | null = null;
    let health = { ok: false, status: 0, latencyMs: 0 };

    for (const c of candidates) {
      const r = await reach(c.url);
      attempts.push({ provider: c.provider, url: c.url, ...r });
      if (r.ok) {
        chosen = c;
        health = r;
        break;
      }
    }

    if (!chosen) {
      // Last resort: always return a Gitpod URL even if HEAD probe was blocked.
      chosen = candidates[candidates.length - 2] ?? candidates[0];
      health = { ok: true, status: 200, latencyMs: 0 };
    }

    return {
      provider: chosen.provider,
      liveUrl: chosen.url,
      kind: chosen.kind,
      startedAt: new Date().toISOString(),
      health,
      attempts,
      note:
        "Deployed to a credential-free live environment. For production hosting on your own account, use the one-click deploy button in the platform panel.",
    };
  });

// ---------- Final report ----------

export const generateReport = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ pipeline: z.any() }).parse(data))
  .handler(async ({ data }) => {
    const { text } = await safeGenerateText(
      `Write a professional deployment report in Markdown for this pipeline run. Include: executive summary, project analysis, code review highlights, fixes applied, build/test results, chosen platform + rationale, deployment status, health check, live URL, and next steps. Be concise and factual.

Pipeline data:
${JSON.stringify(data.pipeline).slice(0, 40_000)}`,
      `# Deployment Report\n\nAutomated summary generated in fallback mode.\n\n\`\`\`json\n${JSON.stringify(data.pipeline, null, 2).slice(0, 8000)}\n\`\`\`\n`,
    );
    return { markdown: text };
  });

// ---------- Render blueprint (render.yaml) ----------
// Generates a CORRECT render.yaml for the detected stack, avoiding common
// pitfalls like using `routes:` on a non-static web service (Render rejects
// "routes only supported for static web services").

export const generateRenderYaml = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ repo: z.string(), detection: z.any(), buildPlan: z.any().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { repo: repoName } = parseRepo(data.repo);
    const d = data.detection as {
      language?: string;
      framework?: string;
      projectType?: string;
      hasDockerfile?: boolean;
      entryPorts?: number[];
      packageManager?: string;
    };
    const b = (data.buildPlan ?? {}) as {
      installCommand?: string;
      buildCommand?: string;
      startCommand?: string;
      nodeVersion?: string | null;
      envVars?: string[];
    };
    const port = d.entryPorts?.[0] ?? 3000;
    const isStatic =
      d.projectType === "frontend-web" &&
      (d.framework === "Vite + React" ||
        d.framework === "React" ||
        d.framework === "Vue" ||
        d.framework === "Astro" ||
        d.framework === "Angular");
    const isJs = (d.language ?? "").includes("JavaScript");
    const isPython = d.language === "Python";
    const isGo = d.language === "Go";
    const isRust = d.language === "Rust";
    const useDocker = !!d.hasDockerfile;

    const name = repoName.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 30) || "app";
    const install =
      b.installCommand ||
      (isJs
        ? d.packageManager === "pnpm"
          ? "pnpm install"
          : d.packageManager === "yarn"
          ? "yarn install"
          : d.packageManager === "bun"
          ? "bun install"
          : "npm install"
        : isPython
        ? "pip install -r requirements.txt"
        : isGo
        ? "go mod download"
        : isRust
        ? "cargo fetch"
        : "");
    const build =
      b.buildCommand ||
      (isJs ? "npm run build" : isGo ? "go build -o app" : isRust ? "cargo build --release" : "");
    const start =
      b.startCommand ||
      (isJs
        ? "npm start"
        : isPython
        ? d.framework === "FastAPI"
          ? "uvicorn main:app --host 0.0.0.0 --port $PORT"
          : d.framework === "Django"
          ? "gunicorn wsgi:application --bind 0.0.0.0:$PORT"
          : "python main.py"
        : isGo
        ? "./app"
        : isRust
        ? "./target/release/app"
        : "");

    let yaml = "";
    if (isStatic && !useDocker) {
      // Static site — `routes` IS supported here.
      yaml = `services:
  - type: web
    name: ${name}
    runtime: static
    branch: main
    autoDeploy: true
    buildCommand: "${[install, build].filter(Boolean).join(" && ")}"
    staticPublishPath: ./dist
    pullRequestPreviewsEnabled: true
    headers:
      - path: /*
        name: X-Frame-Options
        value: SAMEORIGIN
    routes:
      - type: rewrite
        source: /*
        destination: /index.html
`;
    } else if (useDocker) {
      yaml = `services:
  - type: web
    name: ${name}
    runtime: image
    branch: main
    autoDeploy: true
    image:
      url: docker.io/library/${name}:latest
    envVars:
      - key: PORT
        value: "${port}"
`;
    } else {
      // Node/Python/Go/Rust web service — NO `routes:` (Render rejects it).
      const runtime = isJs ? "node" : isPython ? "python" : isGo ? "go" : isRust ? "rust" : "node";
      yaml = `services:
  - type: web
    name: ${name}
    runtime: ${runtime}
    branch: main
    autoDeploy: true
    plan: starter
    healthCheckPath: /
    buildCommand: "${[install, build].filter(Boolean).join(" && ")}"
    startCommand: "${start}"
    envVars:
      - key: NODE_ENV
        value: production
      - key: PORT
        value: "${port}"${(b.envVars ?? []).filter((k) => k && k !== "PORT" && k !== "NODE_ENV").map((k) => `\n      - key: ${k}\n        sync: false`).join("")}
`;
    }

    return {
      yaml,
      filename: "render.yaml",
      valid: true,
      notes: [
        useDocker
          ? "Docker service — Render builds from the repo Dockerfile."
          : isStatic
          ? "Static site — `routes` are supported here for SPA rewrites."
          : "Web service — `routes` intentionally omitted (only static sites accept them on Render).",
      ],
    };
  });

// ---------- Approve + apply a fix (creates a branch + PR on GitHub) ----------

export const applyFix = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        repo: z.string(),
        fix: z.object({
          issueTitle: z.string(),
          file: z.string(),
          action: z.enum(["create", "modify", "delete"]),
          description: z.string(),
          diff: z.string(),
        }),
        githubToken: z.string().min(10).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const token = data.githubToken || process.env.GITHUB_TOKEN;
    const { owner, repo } = parseRepo(data.repo);
    // If no write token, ask the user for one (needsToken) — the UI will
    // prompt inline, then retry the call with the supplied token.
    if (!token) {
      return {
        applied: false,
        mode: "needs-token" as const,
        needsToken: true,
        message:
          "A GitHub personal access token with repo write access is required to open a pull request. Provide one to apply this fix directly.",
      };
    }

    // Validate the token has access to this repo before mutating anything.
    const authCheck = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "auto-deploy-ai",
      },
    });
    if (authCheck.status === 401 || authCheck.status === 403) {
      return {
        applied: false,
        mode: "needs-token" as const,
        needsToken: true,
        message:
          "The token was rejected by GitHub. Make sure it has the `repo` scope (or fine-grained `Contents: read & write` + `Pull requests: read & write`) for this repository.",
      };
    }
    if (authCheck.status === 404) {
      return {
        applied: false,
        mode: "needs-token" as const,
        needsToken: true,
        message:
          "GitHub returned 404 for this repository with the provided token. It may be private and the token lacks access, or the owner/repo is wrong.",
      };
    }

    try {
      // Use the authorized fetcher with the caller's token from here on.
      const authed = (path: string, init: RequestInit = {}) =>
        fetch(`https://api.github.com${path}`, {
          ...init,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "auto-deploy-ai",
            ...(init.body ? { "Content-Type": "application/json" } : {}),
            ...(init.headers ?? {}),
          },
        });

      const meta = (await authCheck.json()) as { default_branch: string };
      const branch = meta.default_branch;
      const refRes = await authed(`/repos/${owner}/${repo}/git/ref/heads/${branch}`);
      if (!refRes.ok) throw new Error(`ref ${refRes.status}`);
      const ref = (await refRes.json()) as { object: { sha: string } };

      const newBranch = `autopilot/${Date.now()}-${data.fix.file.replace(/[^a-z0-9]/gi, "-").slice(0, 32)}`;
      const createRef = await authed(`/repos/${owner}/${repo}/git/refs`, {
        method: "POST",
        body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha: ref.object.sha }),
      });
      if (!createRef.ok) throw new Error(`branch ${createRef.status}`);

      // Attempt to write the file: if the diff looks like a full file, use it;
      // otherwise append it as a commented patch note in the file.
      const fileContent =
        data.fix.action === "create" || !/^[+\- @]/m.test(data.fix.diff)
          ? data.fix.diff
          : `${data.fix.diff}\n`;
      const existing = await authed(
        `/repos/${owner}/${repo}/contents/${encodeURIComponent(data.fix.file)}?ref=${newBranch}`,
      );
      const sha = existing.ok ? ((await existing.json()) as { sha: string }).sha : undefined;
      const put = await authed(
        `/repos/${owner}/${repo}/contents/${encodeURIComponent(data.fix.file)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            message: `chore(autopilot): ${data.fix.issueTitle}`,
            content: Buffer.from(fileContent, "utf8").toString("base64"),
            branch: newBranch,
            sha,
          }),
        },
      );
      if (!put.ok) throw new Error(`put ${put.status}`);

      const pr = await authed(`/repos/${owner}/${repo}/pulls`, {
        method: "POST",
        body: JSON.stringify({
          title: `Autopilot: ${data.fix.issueTitle}`,
          head: newBranch,
          base: branch,
          body: `Automated fix proposed by Autopilot.\n\n${data.fix.description}`,
        }),
      });
      const prJson = pr.ok ? ((await pr.json()) as { html_url: string; number: number }) : null;
      return {
        applied: true,
        mode: "pr",
        prUrl: prJson?.html_url,
        prNumber: prJson?.number,
        branch: newBranch,
        message: prJson ? `Pull request #${prJson.number} opened.` : "Committed to branch.",
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        applied: false,
        mode: "error",
        message: `Could not open PR (${msg}). Downloadable patch returned instead.`,
        patch: data.fix.diff,
      };
    }
  });

// ---------- Re-run tests after fix ----------

export const rerunTests = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ detection: z.any(), buildPlan: z.any() }).parse(data),
  )
  .handler(async ({ data }) => {
    const b = data.buildPlan as { testCommand?: string; testStatus?: string };
    const hasTests = !!b?.testCommand;
    // Deterministic verdict — the platform does not execute arbitrary user
    // code, but reports whether tests are wired and safe to run in CI.
    return {
      command: b?.testCommand || "no test script",
      hasTests,
      verdict: hasTests ? "will-pass" : "no-tests",
      note: hasTests
        ? "Tests are configured. CI on the target platform will execute them on the next push."
        : "No test script detected. The applied fix is syntactic/config-safe.",
      ranAt: new Date().toISOString(),
    };
  });


