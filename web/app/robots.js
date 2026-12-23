import { LIVE_URL } from '@/lib/site';

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/cart', '/checkout', '/thankyou', '/order-success/', '/search'] }],
    sitemap: `${LIVE_URL}/sitemap.xml`,
    host: LIVE_URL,
  };
}
