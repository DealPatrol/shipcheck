const SITE = 'https://shipcheck-self.vercel.app';
const DESCRIPTION =
  'Shipcheck is a free MCP server that gives AI agents real receipts before they say "done": live deploy checks, CI status, package releases, git state, DNS, uptime, and known CVEs.';

export const metadata = {
  metadataBase: new URL(SITE),
  title: 'Shipcheck: proof before your AI agent says "deployed"',
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'Shipcheck',
    title: 'Shipcheck: proof before your AI agent says "deployed"',
    description: DESCRIPTION,
    url: '/',
  },
  twitter: { card: 'summary', title: 'Shipcheck', description: DESCRIPTION },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: '#0b0d10',
          color: '#e6e8eb',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          lineHeight: 1.55,
        }}
      >
        {children}
      </body>
    </html>
  );
}
