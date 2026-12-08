import { NextResponse } from 'next/server';
import { sendMetaEvent, userDataFrom } from '@/lib/metaCapi';

export const runtime = 'nodejs';

// Purchase is not accepted here: the order API sends it with the real total from the database.
const ALLOWED = ['ViewContent', 'AddToCart', 'InitiateCheckout', 'AddPaymentInfo'];
const SITE = /^https:\/\/(www\.)?thegiftsforever\.com(\/|$)/;

/** Server copy of browser Pixel events (same event_id, so Meta counts each once). */
export async function POST(req) {
  const b = await req.json().catch(() => null);
  if (
    !b ||
    !ALLOWED.includes(b.event_name) ||
    typeof b.event_id !== 'string' ||
    !b.event_id ||
    b.event_id.length > 200 ||
    typeof b.event_source_url !== 'string' ||
    !SITE.test(b.event_source_url)
  ) {
    return NextResponse.json({ error: 'Invalid event data' }, { status: 400 });
  }

  const custom = {};
  if (Number.isFinite(Number(b.value)) && b.value !== undefined) custom.value = Number(b.value);
  if (b.currency) custom.currency = 'PKR';
  if (Array.isArray(b.content_ids)) custom.content_ids = b.content_ids.slice(0, 50).map(String);
  if (b.content_type) custom.content_type = 'product';
  if (typeof b.content_name === 'string') custom.content_name = b.content_name.slice(0, 200);

  const ok = await sendMetaEvent({
    event_name: b.event_name,
    event_id: b.event_id,
    event_source_url: b.event_source_url,
    user_data: userDataFrom(req, { emHash: b.em, phHash: b.ph, fbp: b.fbp, fbc: b.fbc }),
    ...(Object.keys(custom).length ? { custom_data: custom } : {}),
  });
  return NextResponse.json({ success: ok });
}
