import { LIVE_URL } from './site';

/** Child sitemaps listed in /sitemap.xml, each served from /sitemaps/<name>.xml */
export const SITEMAPS = ['pages', 'blogs', 'products', 'categories', 'send-gifts-from', 'send-gifts-to'];

const STATIC_PAGES = ['/', '/categories', '/blogs', '/about', '/contact', '/faq'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const day = (d) => (d ? new Date(d).toISOString() : undefined);

export function urlset(rows) {
  const body = rows
    .map(({ loc, lastmod }) => `<url><loc>${esc(LIVE_URL + loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`;
}

export function index(lastmods) {
  const body = SITEMAPS.filter((n) => n in lastmods).map((n) => `<sitemap><loc>${LIVE_URL}/sitemaps/${n}.xml</loc>${lastmods[n] ? `<lastmod>${lastmods[n]}</lastmod>` : ''}</sitemap>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</sitemapindex>`;
}

/** Rows for each child sitemap. */
export function rowsFor(name, d) {
  const map = (list, prefix) => list.map((x) => ({ loc: `${prefix}${x.slug}`, lastmod: day(x.updatedAt) }));
  switch (name) {
    case 'pages':
      return [...STATIC_PAGES.map((loc) => ({ loc })), ...map(d.pages, '/pages/')];
    case 'blogs':
      return map(d.blogs, '/blogs/');
    case 'products':
      return map(d.products, '/product/');
    case 'categories':
      return map(d.categories, '/category/');
    case 'send-gifts-to':
      return map(d.countries.filter((c) => c.kind !== 'from'), '/');
    case 'send-gifts-from':
      return map(d.countries.filter((c) => c.kind === 'from'), '/');
    default:
      return null;
  }
}

export const xml = (body) =>
  new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
