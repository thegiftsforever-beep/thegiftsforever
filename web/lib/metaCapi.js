import { createHash } from 'crypto';

/** Meta Conversions API: sends events from the server, so ad blockers cannot stop them. */
const PIXEL_ID = process.env.META_PIXEL_ID || '3060099974357690';
const ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const API_VERSION = process.env.META_API_VERSION || 'v25.0';
// Only while checking in Events Manager > Test events; remove afterwards (test events are not used for ads).
const TEST_CODE = process.env.META_TEST_EVENT_CODE;

export const sha256 = (v) => createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex');

/** Pakistani numbers to 92XXXXXXXXXX before hashing, as Meta expects. */
function phoneDigits(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '92' + d.slice(1);
  return d;
}

const isHash = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);

/** Vercel's location headers, normalised and hashed as Meta asks (lowercase, no spaces). */
function geo(req) {
  const h = (k) => {
    const v = req.headers.get(k);
    try {
      return v ? decodeURIComponent(v).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    } catch {
      return '';
    }
  };
  const out = {};
  const ct = h('x-vercel-ip-city');
  const st = h('x-vercel-ip-country-region');
  const zp = h('x-vercel-ip-postal-code');
  const country = h('x-vercel-ip-country');
  if (ct) out.ct = [sha256(ct)];
  if (st) out.st = [sha256(st)];
  if (zp) out.zp = [sha256(zp)];
  if (country) out.country = [sha256(country)];
  return out;
}

/**
 * Details Meta uses to match the event to a person. email/phone are plain (order API) and are hashed
 * here; emHash/phHash are already hashed in the browser (a returning customer's earlier order).
 */
export function userDataFrom(req, { email, phone, emHash, phHash, fbp, fbc } = {}) {
  const u = geo(req);
  const ua = req.headers.get('user-agent');
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (ua) u.client_user_agent = ua;
  if (ip) u.client_ip_address = ip;
  if (email && typeof email === 'string') u.em = [sha256(email)];
  else if (isHash(emHash)) u.em = [emHash];
  const p = phoneDigits(phone);
  if (p.length >= 10) u.ph = [sha256(p)];
  else if (isHash(phHash)) u.ph = [phHash];
  if (typeof fbp === 'string' && fbp.length < 200) u.fbp = fbp;
  if (typeof fbc === 'string' && fbc.length < 500) u.fbc = fbc;
  return u;
}

/** Returns false without a token, so the site keeps working before the token is set. */
export async function sendMetaEvent(event) {
  if (!ACCESS_TOKEN) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/${API_VERSION}/${PIXEL_ID}/events?access_token=${ACCESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(TEST_CODE ? { test_event_code: TEST_CODE } : {}), data: [{ event_time: Math.floor(Date.now() / 1000), action_source: 'website', ...event }] }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('Meta CAPI error:', await res.json().catch(() => res.status));
    return res.ok;
  } catch (e) {
    console.error('Meta CAPI error:', e.message);
    return false;
  }
}
