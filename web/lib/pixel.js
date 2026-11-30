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
    body: JSON.stringify({ event_name: name, event_id: eventId, event_source_url: window.location.href, ...custom, ...metaCookies() }),
  }).catch(() => {});
}
