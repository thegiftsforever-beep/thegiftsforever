import { getSitemapData } from '@/lib/data';
import { SITEMAPS, rowsFor, urlset, xml } from '@/lib/sitemaps';

export const revalidate = 3600;

export function generateStaticParams() {
  return SITEMAPS.map((n) => ({ name: `${n}.xml` }));
}

export async function GET(_req, { params }) {
  const { name } = await params;
  const rows = name.endsWith('.xml') ? rowsFor(name.slice(0, -4), await getSitemapData()) : null;
  if (!rows) return new Response('Not found', { status: 404 });
  return xml(urlset(rows));
}
