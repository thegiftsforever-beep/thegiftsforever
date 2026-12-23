import { getSitemapData } from '@/lib/data';
import { SITEMAPS, index, rowsFor, xml } from '@/lib/sitemaps';

export const revalidate = 3600;

export async function GET() {
  const d = await getSitemapData();
  const lastmods = Object.fromEntries(
    SITEMAPS.map((n) => [n, rowsFor(n, d).map((r) => r.lastmod).filter(Boolean).sort().pop()])
  );
  return xml(index(lastmods));
}
