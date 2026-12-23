'use client';

import { useState } from 'react';
import { IconCopy } from '@/components/Icons';

const LABEL_WORDS = /^(account|acc|a\/c|iban|title|name|number|no\.?|bank|branch|swift|code|mobile|phone|wallet|holder|raast|id)\b/i;

/**
 * Turns payment detail lines into { label, value } rows. Accepts "Label: value" lines and also a label
 * line followed by its value on the next line (how the admin often types them).
 */
export function paymentRows(details) {
  const lines = String(details || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const c = l.indexOf(':');
    const next = lines[i + 1];
    if (c > 0 && c < 40 && l.slice(c + 1).trim()) rows.push({ label: l.slice(0, c).trim(), value: l.slice(c + 1).trim() });
    else if (c > 0 && c === l.length - 1 && next) rows.push({ label: l.slice(0, -1).trim(), value: lines[++i] });
    else if (LABEL_WORDS.test(l) && l.length < 30 && next && !next.includes(':') && !LABEL_WORDS.test(next)) rows.push({ label: l, value: lines[++i] });
    else rows.push({ label: '', value: l });
  }
  return rows;
}

/** Account numbers, IBANs and mobile numbers get a Copy button. */
const copyable = (v) => (v.match(/\d/g) || []).length >= 6;

export function DetailLine({ label, value }) {
  const [copied, setCopied] = useState(false);
  if (!label && !copyable(value)) return <p className="text-sm text-muted">{value}</p>;
  if (!copyable(value)) {
    return (
      <div className="flex items-start justify-between gap-4 text-sm">
        <span className="shrink-0 whitespace-nowrap text-muted">{label}</span>
        <span className="text-right font-bold uppercase tracking-wide">{value}</span>
      </div>
    );
  }
  return (
    <div>
      {label && <p className="mb-1.5 text-sm font-semibold">{label}</p>}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-cream px-3.5 py-3">
        <span className="break-all font-mono text-[15px] font-bold tracking-wide">{value}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value.replace(/\s/g, ''));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {}
          }}
          className="flex shrink-0 items-center gap-1 text-sm font-semibold text-wine-ink"
        >
          <IconCopy width={15} height={15} /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

/** Every payment method as a row; clicking one opens its details. The order's own method starts open. */
export function PaymentAccordion({ payments, initial }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="space-y-3">
      {payments.map((p) => {
        const active = open === p.name;
        return (
          <div key={p.name} className={`rounded-2xl border ${active ? 'border-wine bg-blush/40' : 'border-ink/10'}`}>
            <button type="button" onClick={() => setOpen(active ? null : p.name)} aria-expanded={active} className="flex w-full items-center gap-3 p-4 text-left font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image && <img src={p.image} alt={`${p.name} logo`} className="h-8 w-auto max-w-20 rounded object-contain" />}
              <span className="flex-1">{p.name}</span>
              <span className={`text-xl leading-none transition ${active ? 'rotate-45' : ''}`}>+</span>
            </button>
            {active && p.details && <div className="px-4 pb-4"><PaymentDetails details={p.details} /></div>}
          </div>
        );
      })}
    </div>
  );
}

/** All lines of one payment method, in a white card. */
export function PaymentDetails({ details }) {
  return (
    <div className="space-y-4 rounded-xl border border-ink/5 bg-white p-4 shadow-sm">
      {paymentRows(details).map((r, i) => <DetailLine key={i} {...r} />)}
    </div>
  );
}
