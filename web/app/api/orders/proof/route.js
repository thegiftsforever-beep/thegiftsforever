import { NextResponse } from 'next/server';
import { Order } from '@/lib/models';
import { orderFromCookie } from '@/lib/orderAccess';

export const runtime = 'nodejs';

/** Saves the payment screenshot on the order this browser placed (from the /thankyou page). */
export async function POST(req) {
  const order = await orderFromCookie();
  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const proof = String(body.paymentProof || '').slice(0, 200);
  if (!proof.startsWith('/api/uploads/misc/')) return NextResponse.json({ error: 'Please upload an image' }, { status: 400 });
  await Order.updateOne({ _id: order._id }, { $set: { paymentProof: proof } });
  return NextResponse.json({ success: true });
}
