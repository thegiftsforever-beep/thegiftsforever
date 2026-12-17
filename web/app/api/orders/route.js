import { randomBytes } from 'node:crypto';
import { NextResponse, after } from 'next/server';
import { getSite } from '@/lib/data';
import { dbConnect } from '@/lib/db';
import { Order, Product, nextSeq } from '@/lib/models';
import { deliveryFee, salePrice } from '@/lib/utils';
import { sendMetaEvent, userDataFrom } from '@/lib/metaCapi';
import { ORDER_COOKIE } from '@/lib/orderAccess';

export const runtime = 'nodejs';

const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);

/** Creates an order. Prices are recomputed from the database — client prices are never trusted. */
export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body?.items?.length) return NextResponse.json({ error: 'Your cart is empty' }, { status: 400 });

  const customer = { name: str(body.customer?.name, 80), phone: str(body.customer?.phone, 30), email: str(body.customer?.email, 120), country: str(body.customer?.country, 60) };
  const receiver = { name: str(body.receiver?.name, 80), phone: str(body.receiver?.phone, 30), address: str(body.receiver?.address, 500), province: str(body.receiver?.province, 60), city: str(body.receiver?.city, 60) };
  if (!customer.name || !customer.phone || !receiver.name || !receiver.phone || !receiver.address || !receiver.city) {
    return NextResponse.json({ error: 'Please fill all required fields' }, { status: 400 });
  }

  const proof = str(body.paymentProof, 200);
  const paymentProof = proof.startsWith('/api/uploads/misc/') ? proof : '';

  await dbConnect();
  const ids = body.items.slice(0, 50).map((i) => i.productId);
  const products = await Product.find({ _id: { $in: ids }, active: true }).lean();
  const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));

  const items = [];
  for (const it of body.items.slice(0, 50)) {
    const p = byId[it.productId];
    if (!p) continue;
    let price = salePrice(p.price);
    for (const [group, val] of Object.entries(it.variations || {})) {
      const opt = p.variations?.[group]?.find((o) => o.value === val);
      if (opt?.price) price += Number(opt.price);
    }
    for (const m of p.modifiers || []) if (it.modifiers?.includes?.(m.value)) price += Number(m.price || 0);
    const options = {};
    for (const [k, v] of Object.entries(it.options || {}).slice(0, 20)) options[str(k, 60)] = str(v, 500);
    items.push({ product: p._id, name: p.name, image: p.coverImage, price, cost: p.costPrice || 0, qty: Math.min(99, Math.max(1, Number(it.qty) || 1)), options });
  }
  if (!items.length) return NextResponse.json({ error: 'These products are no longer available' }, { status: 400 });

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const allFree = items.every((i) => byId[String(i.product)]?.freeDelivery);
  const site = await getSite();
  const option = site.delivery.find((d) => d.name === body.deliveryOption) || site.delivery[0];
  const payment = site.payments.find((p) => p.name === body.paymentMethod) || site.payments[0];
  const fee = deliveryFee(option, subtotal, site.freeOver, allFree);
  const accessToken = randomBytes(24).toString('hex');
  const order = await Order.create({
    oid: await nextSeq('order'),
    accessToken,
    items,
    customer,
    receiver,
    deliveryDate: str(body.deliveryDate, 20),
    deliveryTime: str(body.deliveryTime, 40),
    message: str(body.message, 600),
    instructions: str(body.instructions, 600),
    deliveryOption: option.name,
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    cost: items.reduce((s, i) => s + i.cost * i.qty, 0),
    paymentMethod: payment.name,
    paymentProof,
    status: 'new',
    website: req.headers.get('host') || '',
  });

  // Meta Conversions API Purchase, with the total worked out here (never the browser's number).
  const meta = body.meta || {};
  if (typeof meta.eventId === 'string' && meta.eventId.length <= 200) {
    const user_data = userDataFrom(req, { email: customer.email, phone: customer.phone, fbp: meta.fbp, fbc: meta.fbc });
    after(() =>
      sendMetaEvent({
        event_name: 'Purchase',
        event_id: meta.eventId,
        event_source_url: typeof meta.url === 'string' ? meta.url.slice(0, 500) : undefined,
        user_data,
        custom_data: { value: order.total, currency: 'PKR', content_type: 'product', content_ids: items.map((i) => String(i.product)), order_id: String(order.oid) },
      }),
    );
  }

  // Only the buyer's browser holds this cookie, so only they can open /thankyou for this order.
  const res = NextResponse.json({ success: true, oid: order.oid, total: order.total });
  res.cookies.set(ORDER_COOKIE, `${order.oid}.${accessToken}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
  return res;
}
