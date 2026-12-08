---
name: shipcheck
description: Verify a software release with ground truth before claiming it is done. Use when the user asks whether something deployed, shipped, published, passed CI, resolved in DNS, is up, or has known vulnerabilities.
---

1. Use the Shipcheck tools to gather receipts — never claim success from memory.
   - `check_deploy(url)` — confirm a site/app is live, its HTTP status, redirects, and TLS expiry.
   - `check_ci(owner, repo, ref)` — latest commit status and GitHub Actions run.
   - `check_package(package, registry)` — the published version and publish time on npm or PyPI.
   - `check_git_state(owner, repo, ref)` — default branch, HEAD commit, ahead/behind a ref.
   - `check_dns(domain, record_type)` — DNS resolution via DNS-over-HTTPS.
   - `check_uptime(url, samples, interval_seconds)` — availability over a short window.
   - `check_dependencies(ecosystem, package, version)` — known CVEs via OSV.dev.
2. Before reporting a release, deploy, or publish as complete, run the relevant tools and report the actual status with evidence (status codes, hashes, timestamps, versions, URLs).
3. If a check fails or is ambiguous, say exactly what failed and do not claim success.
4. The tools need no credentials for public resources. Private GitHub repos require GITHUB_TOKEN to be set on the server connection.
