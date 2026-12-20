export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: 'https://shipcheck-self.vercel.app/sitemap.xml',
  };
}
