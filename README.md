# Shipcheck

Ground-truth tools for developers, delivered as a Rakazo plugin (MCP server +
skill). Agents routinely claim "deployed", "tests passed", or "it's live" with
no evidence. Shipcheck gives a bot real receipts so it can't say "done" without
proof.

Landing page: https://shipcheck-self.vercel.app · MCP endpoint:
`https://shipcheck-self.vercel.app/api/mcp`

Claude Code:

```sh
claude mcp add --transport http shipcheck https://shipcheck-self.vercel.app/api/mcp
```

## Tools

| Tool | What it verifies |
| --- | --- |
| `check_deploy(url, health_path?)` | Site is live: status, redirects, response time, content hash, TLS expiry, health endpoint |
| `check_ci(owner, repo, ref?)` | Latest commit status checks + most recent GitHub Actions run |
| `check_package(package, registry)` | Published version and publish time on npm or PyPI |
| `check_git_state(owner, repo, ref?)` | Default branch, HEAD commit, ahead/behind a ref |
| `check_dns(domain, record_type?)` | DNS resolution via DNS-over-HTTPS |
| `check_uptime(url, samples?, interval?)` | Availability % and latency over a short window |
| `check_dependencies(ecosystem, package, version?)` | Known CVEs via OSV.dev |

No credentials are needed for public resources. Private GitHub repos require
`GITHUB_TOKEN` set on the server (Vercel environment variable).

## Architecture

- `plugin.json` + `mcp.json` — the plugin manifest Rakazo reads.
- `skills/shipcheck/SKILL.md` — a "definition of done" skill for bots.
- `server/` — the MCP server, a stateless Next.js route handler
  (`app/api/mcp/route.js`) built with `mcp-handler`, deployed on Vercel.
  `app/page.js` is a small landing page with install steps.

## Run it locally

```sh
cd server
npm install
npm run dev
```

The endpoint is `http://localhost:3000/api/mcp`.

## Install in Rakazo

1. In Rakazo: **Integrations → + → From GitHub**, paste
   `https://github.com/DealPatrol/shipcheck`, choose **Preview**, then
   **Connect**.
2. Add the skill (Skills section), then ask a bot to verify a deploy.

## Submit to the marketplace

Submit at https://rakazo.com/plugins/submit/ (see `docs` for the API).
