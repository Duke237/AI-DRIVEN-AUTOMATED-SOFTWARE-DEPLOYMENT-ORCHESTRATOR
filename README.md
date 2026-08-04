# Autopilot — by Neba eric and Hance Noubia

Autopilot is an AI deployment pipeline that analyzes any GitHub repository,
reviews the code, proposes safe fixes, generates a Dockerfile + Render blueprint,
and auto-deploys to a live URL — end to end, no manual glue.

Built and maintained by **hance noubia**.

## Development

You need Node.js 20+ (install with [nvm](https://github.com/nvm-sh/nvm#installing-and-updating)).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Deploy on Render

1. Push this repo to GitHub.
2. On Render → **New → Blueprint**, pick the repo. `render.yaml` is already valid.
3. In the service's **Environment** tab, add `LOVABLE_API_KEY` (see `key` file at repo root for where to paste it). Optional: `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET`.
4. Save. Render runs `npm install && npm run build`, then `node .output/server/index.mjs`.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
