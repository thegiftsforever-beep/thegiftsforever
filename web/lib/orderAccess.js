import { cookies } from 'next/headers';
import { timingSafeEqual } from 'node:crypto';
import { dbConnect } from '@/lib/db';
import { Order } from '@/lib/models';

/** Cookie set by POST /api/orders: "<oid>.<token>". Only the buyer's browser has it. */
export const ORDER_COOKIE = 'tgf_order';

/** The order whose access cookie this browser holds, or null. */
export async function orderFromCookie() {
  const raw = (await cookies()).get(ORDER_COOKIE)?.value || '';
  const [oid, token] = raw.split('.');
  if (!/^\d+$/.test(oid || '') || !/^[a-f0-9]{48}$/.test(token || '')) return null;
  await dbConnect();
  const order = await Order.findOne({ oid: Number(oid) }).select('+accessToken').lean();
  if (!order?.accessToken) return null;
  const a = Buffer.from(order.accessToken);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  delete order.accessToken;
  return order;
}
