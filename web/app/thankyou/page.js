import Link from 'next/link';
import { Price } from '@/components/Currency';
import { IconCheck, IconWhatsApp } from '@/components/Icons';
import { PaymentDetails } from '@/components/PaymentDetails';
import Steps from '@/components/Steps';
import { getSite } from '@/lib/data';
import { orderFromCookie } from '@/lib/orderAccess';
import ProofUpload from './ProofUpload';

export const metadata = { title: 'Thank you', robots: { index: false, follow: false } };

const Block = ({ title, children }) => (
  <div>
    <h3 className="mb-1.5 text-sm font-semibold">{title}</h3>
    <div className="text-sm leading-relaxed text-muted">{children}</div>
  </div>
);

export default async function ThankYou() {
  const [order, site] = await Promise.all([orderFromCookie(), getSite()]);

  if (!order) {
    return (
      <div className="container-x py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">No recent order found</h1>
        <p className="mt-3 text-muted">Your order details are only shown on the device you ordered from. For help, message us on WhatsApp.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <a href={`https://wa.me/${site.whatsapp}`} className="btn-wine bg-[#25D366]! shadow-none hover:bg-[#1ea952]!"><IconWhatsApp width={18} height={18} /> WhatsApp us</a>
          <Link href="/categories" className="btn-ghost">Continue shopping</Link>
        </div>
      </div>
    );
  }

  const o = order;
  const pay = site.payments.find((p) => p.name === o.paymentMethod);
  const firstName = (o.customer?.name || '').split(' ')[0];
  const r = o.receiver || {};

  return (
    <div className="container-x pt-10 pb-16">
      <Steps current={3} />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-wine text-wine-ink">
              <IconCheck width={26} height={26} />
            </span>
            <div>
              <p className="text-sm text-muted">Confirmation #{o.oid}</p>
              <h1 className="font-display text-2xl font-semibold md:text-3xl">Thank you{firstName ? `, ${firstName}` : ''}!</h1>
            </div>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="text-lg font-semibold">Your order is placed</h2>
            <p className="mt-1 text-sm text-muted">Please send the payment using the details below and upload the screenshot. Our team will confirm your order on WhatsApp.</p>
            {pay?.details && (
              <div className="mt-4">
                <p className="mb-2 font-semibold">{pay.name}</p>
                <PaymentDetails details={pay.details} />
              </div>
            )}
            <div className="mt-4 flex items-center justify-between rounded-xl bg-blush/40 px-4 py-3 font-semibold">
              <span>Amount to pay</span>
              <span className="text-wine-ink"><Price value={o.total} /></span>
            </div>
            <div className="mt-4">
              <ProofUpload initial={o.paymentProof} />
            </div>
            <a
              href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(`Hi! I just placed order #${o.oid}`)}`}
              className="btn-wine mt-4 w-full bg-[#25D366]! shadow-none hover:bg-[#1ea952]!"
            >
              <IconWhatsApp width={18} height={18} /> Confirm on WhatsApp
            </a>
          </div>

          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">Order Details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Block title="Contact information">
                {o.customer?.name}<br />{o.customer?.phone}{o.customer?.email && <><br />{o.customer.email}</>}
              </Block>
              <Block title="Shipping address">
                {r.name}<br />{r.address}<br />{[r.city, r.province].filter(Boolean).join(', ')}<br />{r.phone}
              </Block>
              <Block title="Shipping method">
                {o.deliveryOption || '-'}
                {(o.deliveryDate || o.deliveryTime) && <><br />{[o.deliveryDate, o.deliveryTime].filter(Boolean).join(' · ')}</>}
              </Block>
              <Block title="Payment method">{o.paymentMethod}</Block>
            </div>
            {o.message && <div className="mt-5"><Block title="Card message">{o.message}</Block></div>}
          </div>
        </div>

        <aside className="h-fit rounded-2xl border border-ink/10 bg-white p-5 lg:sticky lg:top-28">
          <h2 className="mb-4 text-lg font-semibold">Order Summary</h2>
          <ul className="divide-y divide-ink/10">
            {o.items.map((it, i) => (
              <li key={i} className="flex gap-3 py-3">
                <span className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {it.image ? <img src={it.image} alt="" className="h-16 w-16 rounded-lg border border-ink/10 object-cover" /> : <span className="block h-16 w-16 rounded-lg bg-blush" />}
                  <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs text-white">{it.qty}</span>
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{it.name}</p>
                  {Object.entries(it.options || {}).filter(([, v]) => v && !String(v).startsWith('/api/uploads/')).map(([k, v]) => (
                    <p key={k} className="text-xs text-muted">{k}: {String(v)}</p>
                  ))}
                </div>
                <span className="text-sm font-medium"><Price value={it.price * it.qty} /></span>
              </li>
            ))}
          </ul>
          <div className="space-y-2 border-t border-ink/10 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-muted">Subtotal</span><Price value={o.subtotal} /></div>
            <div className="flex justify-between"><span className="text-muted">Shipping</span>{o.deliveryFee ? <Price value={o.deliveryFee} /> : <span>Free</span>}</div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-lg font-semibold"><span>Total</span><span className="text-wine-ink"><Price value={o.total} /></span></div>
          </div>
          <Link href="/categories" className="btn-ghost mt-5 w-full">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
