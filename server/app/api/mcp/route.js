import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import tls from 'node:tls';

const USER_AGENT = 'shipcheck-mcp/0.2 (+https://github.com/DealPatrol/shipcheck)';

const OSV_ECOSYSTEMS = {
  npm: 'npm',
  pypi: 'PyPI',
  maven: 'Maven',
  go: 'Go',
  rubygems: 'RubyGems',
  nuget: 'NuGet',
  crates: 'crates.io',
};

const text = (obj) => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] });
const now = () => new Date().toISOString();
const err = (e) => String((e && e.message) || e);

const ghHeaders = (token) => ({
  Accept: 'application/vnd.github+json',
  'User-Agent': USER_AGENT,
  'X-GitHub-Api-Version': '2022-11-28',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function fetchWithChain(url) {
  const chain = [];
  let current = url;
  let res;
  for (let i = 0; i < 10; i++) {
    res = await fetch(current, { redirect: 'manual', headers: { 'User-Agent': USER_AGENT } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      chain.push(current);
      current = new URL(res.headers.get('location'), current).toString();
    } else {
      break;
    }
  }
  return { res, chain };
}

function getTlsExpiry(host, port = 443) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const socket = tls.connect({ host, port, servername: host, rejectUnauthorized: false });
    socket.setTimeout(10000);
    socket.on('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      if (cert && cert.valid_to) {
        const notAfter = new Date(cert.valid_to);
        done({ expires_at: notAfter.toISOString(), days_remaining: Math.round((notAfter.getTime() - Date.now()) / 86400000) });
      } else {
        done({ error: 'no peer certificate' });
      }
      socket.destroy();
    });
    socket.on('timeout', () => { done({ error: 'TLS handshake timeout' }); socket.destroy(); });
    socket.on('error', (e) => { done({ error: err(e) }); socket.destroy(); });
  });
}

const handler = createMcpHandler((server) => {
  server.registerTool(
    'check_deploy',
    {
      description: 'Verify a URL is live. Returns HTTP status, redirects, response time, content hash, TLS certificate expiry, and an optional health-endpoint check. Use to confirm a deployment is actually serving.',
      inputSchema: z.object({
        url: z.string(),
        health_path: z.string().optional(),
      }),
    },
    async ({ url, health_path }) => {
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      const result = { url, checked_at: now() };
      try {
        const start = Date.now();
        const { res, chain } = await fetchWithChain(url);
        const buf = Buffer.from(await res.arrayBuffer());
        const hash = createHash('sha256').update(buf.subarray(0, 65536)).digest('hex');
        result.ok = true;
        result.status_code = res.status;
        result.final_url = res.url;
        result.response_ms = Date.now() - start;
        result.redirects = chain.length;
        result.redirect_chain = chain;
        result.content_bytes = buf.length;
        result.content_sha256 = hash;
        const u = new URL(res.url);
        if (u.protocol === 'https:') {
          result.tls = await getTlsExpiry(u.hostname, Number(u.port || 443));
        }
        if (health_path) {
          const healthUrl = res.url.replace(/\/$/, '') + '/' + String(health_path).replace(/^\//, '');
          try {
            const h = await fetch(healthUrl, { headers: { 'User-Agent': USER_AGENT } });
            result.health = { url: healthUrl, status_code: h.status };
          } catch (e) { result.health = { url: healthUrl, error: err(e) }; }
        }
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_ci',
    {
      description: 'Get the latest CI (GitHub Actions) run and commit status checks for a repo. Set GITHUB_TOKEN for private repos.',
      inputSchema: z.object({
        owner: z.string(),
        repo: z.string(),
        ref: z.string().optional(),
      }),
    },
    async ({ owner, repo, ref }) => {
      const token = process.env.GITHUB_TOKEN;
      const base = `https://api.github.com/repos/${owner}/${repo}`;
      const result = { owner, repo, checked_at: now() };
      try {
        const repoRes = await fetch(base, { headers: ghHeaders(token) });
        if (repoRes.status === 404) {
          result.ok = false;
          result.error = `repo ${owner}/${repo} not found (or is private and no token)`;
          return text(result);
        }
        if (!repoRes.ok) throw new Error(`${repoRes.status} ${repoRes.statusText}`);
        const repoData = await repoRes.json();
        const defaultBranch = repoData.default_branch || 'main';
        result.default_branch = defaultBranch;

        const target = ref || defaultBranch;
        const commitRes = await fetch(`${base}/commits/${target}`, { headers: ghHeaders(token) });
        if (!commitRes.ok) throw new Error(`${commitRes.status} ${commitRes.statusText}`);
        const commit = await commitRes.json();
        const sha = commit.sha;
        result.ref = target;
        result.sha = sha.slice(0, 7);
        result.commit_message = (commit.commit.message || '').split('\n')[0];

        const statusRes = await fetch(`${base}/commits/${sha}/status`, { headers: ghHeaders(token) });
        if (!statusRes.ok) throw new Error(`${statusRes.status} ${statusRes.statusText}`);
        const status = await statusRes.json();
        result.status_state = status.state;
        result.status_count = status.total_count;
        result.statuses = (status.statuses || []).slice(0, 20).map((s) => ({
          context: s.context, state: s.state, target_url: s.target_url,
        }));

        const runsRes = await fetch(
          `${base}/actions/runs?branch=${encodeURIComponent(defaultBranch)}&per_page=1`,
          { headers: ghHeaders(token) },
        );
        if (runsRes.ok) {
          const runs = (await runsRes.json()).workflow_runs || [];
          result.latest_run = runs[0]
            ? {
                name: runs[0].name,
                status: runs[0].status,
                conclusion: runs[0].conclusion,
                created_at: runs[0].created_at,
                html_url: runs[0].html_url,
              }
            : null;
        }
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_package',
    {
      description: 'Check the latest published version and publish time of a package on npm or PyPI.',
      inputSchema: z.object({
        package: z.string(),
        registry: z.string().optional(),
      }),
    },
    async ({ package: pkg, registry = 'npm' }) => {
      const result = { package: pkg, registry, checked_at: now() };
      try {
        const reg = String(registry).toLowerCase();
        if (reg === 'npm' || reg === 'node') {
          const data = await (await fetch(`https://registry.npmjs.org/${pkg}`)).json();
          const latest = data['dist-tags']?.latest;
          result.ok = true;
          result.registry = 'npm';
          result.latest_version = latest;
          result.published_at = data.time?.[latest];
          result.name = data.name;
          result.description = (data.description || '').trim() || null;
          result.license = data.license;
          result.homepage = data.homepage;
        } else if (reg === 'pypi' || reg === 'python') {
          const data = await (await fetch(`https://pypi.org/pypi/${pkg}/json`)).json();
          const info = data.info || {};
          const uploads = (data.urls || []).map((u) => u.upload_time_iso_8601).filter(Boolean);
          result.ok = true;
          result.registry = 'pypi';
          result.latest_version = info.version;
          result.published_at = uploads.length ? uploads.sort().pop() : null;
          result.name = info.name;
          result.summary = (info.summary || '').trim() || null;
          result.license = info.license;
          result.homepage = info.home_page || info.project_url;
        } else {
          result.ok = false;
          result.error = `unsupported registry '${registry}'; use 'npm' or 'pypi'`;
        }
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_git_state',
    {
      description: 'Report git state of a repo: default branch, HEAD commit, and how far a ref is ahead/behind the default branch.',
      inputSchema: z.object({
        owner: z.string(),
        repo: z.string(),
        ref: z.string().optional(),
      }),
    },
    async ({ owner, repo, ref }) => {
      const token = process.env.GITHUB_TOKEN;
      const base = `https://api.github.com/repos/${owner}/${repo}`;
      const result = { owner, repo, checked_at: now() };
      try {
        const repoRes = await fetch(base, { headers: ghHeaders(token) });
        if (repoRes.status === 404) {
          result.ok = false;
          result.error = `repo ${owner}/${repo} not found (or is private and no token)`;
          return text(result);
        }
        if (!repoRes.ok) throw new Error(`${repoRes.status} ${repoRes.statusText}`);
        const defaultBranch = (await repoRes.json()).default_branch || 'main';
        result.default_branch = defaultBranch;

        const branchRes = await fetch(`${base}/branches/${defaultBranch}`, { headers: ghHeaders(token) });
        if (!branchRes.ok) throw new Error(`${branchRes.status} ${branchRes.statusText}`);
        const branch = await branchRes.json();
        result.head_sha = branch.commit.sha.slice(0, 7);
        result.head_commit_message = (branch.commit.commit.message || '').split('\n')[0];
        result.head_commit_date = branch.commit.commit.committer.date;

        if (ref) {
          const cmpRes = await fetch(`${base}/compare/${defaultBranch}...${ref}`, { headers: ghHeaders(token) });
          if (cmpRes.ok) {
            const cmp = await cmpRes.json();
            result.compare_ref = ref;
            result.ahead_by = cmp.ahead_by;
            result.behind_by = cmp.behind_by;
            result.status = cmp.status;
          }
        }
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_dns',
    {
      description: 'Resolve DNS records via DNS-over-HTTPS (Cloudflare).',
      inputSchema: z.object({
        domain: z.string(),
        record_type: z.string().optional(),
      }),
    },
    async ({ domain, record_type = 'A' }) => {
      const type = String(record_type).toUpperCase();
      const result = { domain, record_type: type, checked_at: now() };
      try {
        const res = await fetch(
          `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(type)}`,
          { headers: { Accept: 'application/dns-json' } },
        );
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = await res.json();
        result.ok = true;
        result.status = data.Status;
        result.answers = (data.Answer || []).map((a) => ({
          name: a.name, type: a.type, ttl: a.TTL, data: a.data,
        }));
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_uptime',
    {
      description: 'Sample a URL several times and report availability percentage and latency.',
      inputSchema: z.object({
        url: z.string(),
        samples: z.number().int().optional(),
        interval_seconds: z.number().int().optional(),
      }),
    },
    async ({ url, samples = 2, interval_seconds = 2 }) => {
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      samples = Math.max(1, Math.min(Number(samples) || 2, 5));
      interval_seconds = Math.max(1, Math.min(Number(interval_seconds) || 2, 5));
      const result = { url, checked_at: now(), samples_requested: samples, results: [] };
      let okCount = 0;
      const lats = [];
      try {
        for (let i = 0; i < samples; i++) {
          try {
            const t0 = Date.now();
            const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': USER_AGENT } });
            const lat = Date.now() - t0;
            lats.push(lat);
            okCount += 1;
            result.results.push({ sample: i + 1, status_code: res.status, latency_ms: lat });
          } catch (e) {
            result.results.push({ sample: i + 1, error: err(e) });
          }
          if (i < samples - 1) await new Promise((r) => setTimeout(r, interval_seconds * 1000));
        }
        result.ok = true;
        result.availability_pct = Math.round((1000 * okCount) / samples) / 10;
        result.latency_ms = lats.length
          ? { min: Math.min(...lats), mean: Math.round(lats.reduce((a, b) => a + b, 0) / lats.length), max: Math.max(...lats) }
          : null;
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );

  server.registerTool(
    'check_dependencies',
    {
      description: 'Look up known vulnerabilities (CVEs) for a package via OSV.dev. Resolves the latest version from npm/PyPI when omitted.',
      inputSchema: z.object({
        ecosystem: z.string(),
        package: z.string(),
        version: z.string().optional(),
      }),
    },
    async ({ ecosystem, package: pkg, version }) => {
      const key = String(ecosystem).toLowerCase();
      const osvEco = OSV_ECOSYSTEMS[key];
      if (!osvEco) {
        return text({ ok: false, error: `unsupported ecosystem '${ecosystem}'; use one of ${Object.keys(OSV_ECOSYSTEMS).join(', ')}` });
      }
      const result = { ecosystem: osvEco, package: pkg, checked_at: now() };
      if (!version) {
        try {
          if (key === 'npm') {
            const d = await (await fetch(`https://registry.npmjs.org/${pkg}`)).json();
            version = d['dist-tags']?.latest;
          } else if (key === 'pypi') {
            const d = await (await fetch(`https://pypi.org/pypi/${pkg}/json`)).json();
            version = d?.info?.version;
          }
        } catch (e) {
          return text({ ok: false, error: `could not resolve latest version: ${err(e)}` });
        }
        if (!version) return text({ ok: false, error: `no version given and could not resolve one for ${key}:${pkg}` });
      }
      result.version = version;
      try {
        const res = await fetch('https://api.osv.dev/v1/query', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ package: { ecosystem: osvEco, name: pkg }, version }),
        });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = await res.json();
        const vulns = data.vulns || [];
        result.ok = true;
        result.vulnerability_count = vulns.length;
        result.vulnerabilities = vulns.map((v) => ({
          id: v.id,
          aliases: v.aliases || [],
          summary: v.summary,
          severity: v.database_specific?.severity || (v.severity?.[0]?.score ?? null),
          published: v.published,
          modified: v.modified,
          references: (v.references || []).slice(0, 3).map((r) => r.url),
        }));
      } catch (e) {
        result.ok = false;
        result.error = err(e);
      }
      return text(result);
    },
  );
});

export { handler as GET, handler as POST };
