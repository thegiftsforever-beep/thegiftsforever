'use client';

/** Browser helpers for Meta Pixel events, each mirrored to the Conversions API with the same id. */
export const newEventId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const cookie = (name) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];

/** Meta cookies that link a server event to the browser (fbc comes from ?fbclid on ad clicks). */
export function metaCookies() {
  let fbc = cookie('_fbc');
  const clid = new URLSearchParams(window.location.search).get('fbclid');
  if (!fbc && clid) fbc = `fb.1.${Date.now()}.${clid}`;
  return { fbp: cookie('_fbp'), fbc };
}

const UD_KEY = 'tgf_ud';

async function sha256Hex(v) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * After an order, keeps the customer's email and phone as SHA-256 hashes only (never plain text),
 * so later events from this browser can be matched by Meta.
 */
export async function rememberCustomer({ email, phone }) {
  try {
    let p = String(phone || '').replace(/\D/g, '');
    if (p.startsWith('0')) p = '92' + p.slice(1);
    const ud = {};
    if (email) ud.em = await sha256Hex(String(email).trim().toLowerCase());
    if (p.length >= 10) ud.ph = await sha256Hex(p);
    localStorage.setItem(UD_KEY, JSON.stringify(ud));
  } catch {}
}

function savedCustomer() {
  try {
    const { em, ph } = JSON.parse(localStorage.getItem(UD_KEY) || '{}');
    return { em, ph };
  } catch {
    return {};
  }
}

/** data: { value, content_ids, content_name } in PKR. */
export function trackEvent(name, data = {}) {
  if (typeof window === 'undefined') return;
  const eventId = newEventId();
  const custom = { ...data, currency: 'PKR', content_type: 'product' };
  window.fbq?.('track', name, custom, { eventID: eventId });
  fetch('/api/meta-events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ event_name: name, event_id: eventId, event_source_url: window.location.href, ...custom, ...metaCookies(), ...savedCustomer() }),
  }).catch(() => {});
}
