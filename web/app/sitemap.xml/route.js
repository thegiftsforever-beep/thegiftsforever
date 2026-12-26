import { getSitemapData } from '@/lib/data';
import { SITEMAPS, index, rowsFor, xml } from '@/lib/sitemaps';

export const revalidate = 3600;

export async function GET() {
  const d = await getSitemapData();
  // empty sitemaps (e.g. no blogs yet) are left out: Google reports them as errors
  const lastmods = {};
  for (const n of SITEMAPS) {
    const rows = rowsFor(n, d);
    if (rows.length) lastmods[n] = rows.map((r) => r.lastmod).filter(Boolean).sort().pop() || '';
  }
  return xml(index(lastmods));
}
