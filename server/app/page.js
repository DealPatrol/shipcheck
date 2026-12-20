const ENDPOINT = 'https://shipcheck-self.vercel.app/api/mcp';
const REPO = 'https://github.com/DealPatrol/shipcheck';

const TOOLS = [
  ['check_deploy', 'Is the site really live? HTTP status, redirects, response time, content hash, TLS expiry, optional health endpoint.'],
  ['check_ci', 'Latest commit status checks and the most recent GitHub Actions run for a repo.'],
  ['check_package', 'The version actually published on npm or PyPI, and when.'],
  ['check_git_state', 'Default branch, HEAD commit, and how far a ref is ahead or behind.'],
  ['check_dns', 'What a domain resolves to right now, via DNS-over-HTTPS.'],
  ['check_uptime', 'Availability and latency over a short sampling window.'],
  ['check_dependencies', 'Known vulnerabilities for a package version from OSV.dev.'],
];

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Shipcheck',
  url: 'https://shipcheck-self.vercel.app',
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Any (MCP over HTTP)',
  isAccessibleForFree: true,
  description:
    'MCP server and skill that lets AI agents verify deploys, CI, package releases, git state, DNS, uptime, and dependency vulnerabilities before reporting work as done.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  codeRepository: REPO,
  license: 'https://opensource.org/licenses/MIT',
};

const wrap = { maxWidth: 880, margin: '0 auto', padding: '0 24px' };
const muted = { color: '#9aa3ad' };
const code = {
  display: 'block',
  background: '#14181d',
  border: '1px solid #262c33',
  borderRadius: 10,
  padding: '14px 16px',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 14,
  overflowX: 'auto',
  whiteSpace: 'pre',
  color: '#e6e8eb',
};
const card = { background: '#11151a', border: '1px solid #262c33', borderRadius: 14, padding: 20 };
const btn = {
  display: 'inline-block',
  background: '#3ddc84',
  color: '#0b0d10',
  fontWeight: 700,
  padding: '12px 22px',
  borderRadius: 10,
  textDecoration: 'none',
};

export default function Home() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <header style={{ ...wrap, display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 20, paddingBottom: 20 }}>
        <strong style={{ fontSize: 18 }}>Shipcheck</strong>
        <a href={REPO} style={{ ...muted, textDecoration: 'none' }}>GitHub</a>
      </header>

      <section style={{ ...wrap, paddingTop: 56, paddingBottom: 56 }}>
        <p style={{ ...muted, margin: 0, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Free MCP server · no sign-up</p>
        <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 3.6rem)', lineHeight: 1.08, margin: '14px 0 0' }}>
          Your AI agent says &ldquo;it&rsquo;s deployed.&rdquo; <span style={{ color: '#3ddc84' }}>Make it prove it.</span>
        </h1>
        <p style={{ ...muted, fontSize: 19, maxWidth: 640, marginTop: 20 }}>
          Shipcheck gives coding agents seven read-only checks for deploys, CI, releases, DNS, uptime, and CVEs, so &ldquo;done&rdquo; comes with status codes, hashes, and timestamps instead of a guess.
        </p>
        <p style={{ marginTop: 28 }}>
          <a href="#install" style={btn}>Add it to your agent</a>
        </p>
      </section>

      <section id="install" style={{ ...wrap, paddingBottom: 48 }}>
        <h2 style={{ fontSize: 26 }}>Install in one line</h2>
        <p style={muted}>Shipcheck speaks MCP over streamable HTTP. Point any MCP client at this endpoint:</p>
        <code style={code}>{ENDPOINT}</code>

        <h3 style={{ marginTop: 28 }}>Claude Code</h3>
        <code style={code}>{`claude mcp add --transport http shipcheck ${ENDPOINT}`}</code>

        <h3 style={{ marginTop: 28 }}>Any client that reads an mcpServers config</h3>
        <code style={code}>{`{
  "mcpServers": {
    "shipcheck": {
      "type": "streamable-http",
      "url": "${ENDPOINT}"
    }
  }
}`}</code>

        <h3 style={{ marginTop: 28 }}>Rakazo</h3>
        <p style={muted}>
          Integrations, then <strong>+</strong>, then <strong>From GitHub</strong>. Paste <code>{REPO}</code>, choose Preview, then Connect. Add the shipcheck skill so the agent checks before it reports.
        </p>
      </section>

      <section style={{ ...wrap, paddingBottom: 48 }}>
        <h2 style={{ fontSize: 26 }}>The seven checks</h2>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {TOOLS.map(([name, body]) => (
            <div key={name} style={card}>
              <code style={{ color: '#3ddc84', fontSize: 15 }}>{name}</code>
              <p style={{ ...muted, margin: '8px 0 0', fontSize: 15 }}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ ...wrap, paddingBottom: 64 }}>
        <h2 style={{ fontSize: 26 }}>Good to know</h2>
        <ul style={{ ...muted, paddingLeft: 20 }}>
          <li>Every tool is read-only. Shipcheck never deploys, pushes, or changes anything.</li>
          <li>No credentials are needed for public sites, repos, and packages.</li>
          <li>Private GitHub repos need a GITHUB_TOKEN set on the server, so run your own copy for those.</li>
          <li>Open source under the MIT license. Source and self-hosting steps are on <a href={REPO} style={{ color: '#e6e8eb' }}>GitHub</a>.</li>
        </ul>
      </section>

      <footer style={{ ...wrap, borderTop: '1px solid #262c33', paddingTop: 20, paddingBottom: 32, ...muted, fontSize: 14 }}>
        Shipcheck · MCP endpoint <code>/api/mcp</code>
      </footer>
    </main>
  );
}
