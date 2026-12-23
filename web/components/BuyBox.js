'use client';

import { useEffect, useState } from 'react';
import { useCart } from './CartProvider';
import { Price } from './Currency';
import { IconBag, IconShare, IconUpload, IconWhatsApp } from './Icons';
import { salePrice } from '@/lib/utils';
import { trackEvent } from '@/lib/pixel';
import { LIVE_URL } from '@/lib/site';

export const VAR_LABELS = { size: 'Size', color: 'Color', quantity: 'Quantity', suitColor: 'Suit Color' };

/** Shrinks photos in the browser: Vercel rejects request bodies over 4.5MB. */
async function compress(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.85));
    return blob ? new File([blob], 'photo.webp', { type: 'image/webp' }) : file;
  } catch {
    return file;
  }
}

export async function uploadCustomerPhoto(file) {
  const fd = new FormData();
  fd.append('file', await compress(file));
  const res = await fetch('/api/customer-upload', { method: 'POST', body: fd });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.success) throw new Error(d.error || 'Upload failed');
  return d.url;
}

/** Price for a product with the chosen variation values and modifiers (both are add-ons). */
export function unitPrice(product, chosen, modifiers = []) {
  let price = salePrice(product.price);
  for (const [group, val] of Object.entries(chosen || {})) {
    const opt = product.variations?.[group]?.find((o) => o.value === val);
    if (opt?.price) price += Number(opt.price);
  }
  for (const m of product.modifiers || []) if (modifiers.includes(m.value)) price += Number(m.price || 0);
  return price;
}

export function PhotoInput({ value, onChange, label }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-wine/30 bg-white p-3 text-sm">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="Your uploaded photo" className="h-12 w-12 rounded-lg object-cover" />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-blush text-wine-ink"><IconUpload width={18} height={18} /></span>
      )}
      <span className="flex-1">
        <span className="block font-medium">{label}</span>
        <span className={`text-xs ${err ? 'text-red-600' : 'text-muted'}`}>{busy ? 'Uploading…' : err || (value ? 'Tap to replace' : 'JPG, PNG or WEBP')}</span>
      </span>
      <input
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr('');
          try {
            onChange(await uploadCustomerPhoto(f));
          } catch (x) {
            setErr(x.message);
          }
          setBusy(false);
        }}
      />
    </label>
  );
}

/**
 * Variation groups with their title. A first row named like "T-Shirt Size" with no price (how titles were
 * typed before the Title box existed) becomes the title instead of an option.
 */
export function variationGroups(variations = {}) {
  const out = [];
  for (const [g, list] of Object.entries(variations || {})) {
    if (g === 'titles' || !Array.isArray(list) || !list.length) continue;
    const word = VAR_LABELS[g] || g;
    let title = variations.titles?.[g]?.trim() || '';
    const first = list[0];
    const firstText = String(first?.label || first?.value || '').trim();
    let rest = list;
    if (first && !first.price && list.length > 1 && new RegExp(`\\s${word}$`, 'i').test(firstText)) {
      title ||= firstText.replace(new RegExp(`\\s*${word}$`, 'i'), '');
      rest = list.slice(1);
    }
    const opts = rest.filter((o) => o?.value);
    if (opts.length) out.push({ key: g, word, heading: title ? `${title} ${word}` : word, opts });
  }
  return out;
}

export default function BuyBox({ product, whatsapp, suggestions = [], intro, children }) {
  const { add, openCart } = useCart();
  const groups = variationGroups(product.variations);
  // Nothing is preselected: the customer picks each option (dropdowns show "Select Size").
  const [chosen, setChosen] = useState(() => Object.fromEntries(groups.map((g) => [g.key, g.opts.length === 1 ? g.opts[0].value : ''])));
  const [mods, setMods] = useState([]);
  const [fields, setFields] = useState({});
  const [photos, setPhotos] = useState(() => Array(product.imagesNeed || 0).fill(''));
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const price = unitPrice(product, chosen, mods);

  useEffect(() => {
    trackEvent('ViewContent', { value: salePrice(product.price), content_ids: [String(product._id)], content_name: product.name });
  }, [product._id]); // eslint-disable-line react-hooks/exhaustive-deps

  function buildItem() {
    const formFields = product.form?.fields || [];
    for (const g of groups) if (!chosen[g.key]) return setError(`Please select ${g.heading}`);
    for (const f of formFields) {
      if (f.required && !fields[f.name]) return setError(`Please fill “${f.label}”`);
    }
    if (photos.some((p) => !p)) return setError(`Please upload ${photos.length} photo${photos.length > 1 ? 's' : ''} for this gift`);
    setError('');
    const options = {};
    for (const g of groups) {
      const opt = g.opts.find((o) => o.value === chosen[g.key]);
      options[g.heading] = opt?.label || chosen[g.key];
    }
    if (mods.length) options['Add-ons'] = mods.join(', ');
    for (const f of formFields) if (fields[f.name]) options[f.label] = fields[f.name];
    photos.forEach((p, i) => (options[`Photo ${i + 1}`] = p));
    return {
      productId: product._id,
      slug: product.slug,
      name: product.name,
      image: product.image,
      price,
      qty: 1,
      variations: chosen,
      modifiers: mods,
      freeDelivery: !!product.freeDelivery,
      options,
    };
  }

  function addToCart() {
    const item = buildItem();
    if (!item) return;
    add(item, { silent: true });
    trackEvent('AddToCart', { value: item.price, content_ids: [String(item.productId)], content_name: item.name });
    openCart(suggestions);
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title: product.name, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="mt-6">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-4xl font-semibold text-wine-ink"><Price value={price} /></span>
        {product.off > 0 && <span className="text-lg font-semibold text-muted">{product.off}% off</span>}
      </div>
      {intro}

      {groups.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {groups.map((g) => (
            <label key={g.key} className="block">
              <span className="mb-1.5 block text-sm font-semibold">
                {g.heading} <span className="text-red-600">*</span>
              </span>
              <select
                value={chosen[g.key]}
                onChange={(e) => setChosen((c) => ({ ...c, [g.key]: e.target.value }))}
                className={`field cursor-pointer ${chosen[g.key] ? '' : 'text-muted'}`}
              >
                <option value="">Select {g.word}</option>
                {g.opts.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label || o.value}
                    {o.price ? ` (+Rs. ${Number(o.price).toLocaleString()})` : ''}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {product.modifiers?.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold">Add-ons</div>
          <div className="space-y-2">
            {product.modifiers.map((m) => (
              <label key={m.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink/10 bg-white p-3 text-sm">
                <input
                  type="checkbox"
                  className="accent-[#d8a2a2]"
                  checked={mods.includes(m.value)}
                  onChange={(e) => setMods((l) => (e.target.checked ? [...l, m.value] : l.filter((x) => x !== m.value)))}
                />
                <span className="flex-1">{m.value}</span>
                {m.price ? <span className="font-semibold text-wine-ink">+<Price value={m.price} /></span> : null}
              </label>
            ))}
          </div>
        </div>
      )}

      {product.form?.fields?.length > 0 && (
        <div className="mt-6 space-y-3 rounded-2xl bg-blush/60 p-4">
          <div className="text-sm font-semibold text-wine-ink">{product.form.name}</div>
          {product.form.fields.map((f) => {
            const set = (v) => setFields((x) => ({ ...x, [f.name]: v }));
            const ph = f.label + (f.required ? ' *' : '');
            if (f.type === 'textarea') return <textarea key={f._id} className="field" rows={3} placeholder={ph} value={fields[f.name] || ''} onChange={(e) => set(e.target.value)} />;
            if (f.type === 'select')
              return (
                <select key={f._id} className="field" value={fields[f.name] || ''} onChange={(e) => set(e.target.value)}>
                  <option value="">{ph}</option>
                  {(f.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => <option key={o}>{o}</option>)}
                </select>
              );
            if (f.type === 'file') return <PhotoInput key={f._id} label={ph} value={fields[f.name]} onChange={set} />;
            return <input key={f._id} className="field" type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} placeholder={ph} value={fields[f.name] || ''} onChange={(e) => set(e.target.value)} />;
          })}
        </div>
      )}

      {photos.length > 0 && (
        <div className="mt-6 space-y-2">
          <div className="text-sm font-semibold">Upload your photos ({photos.length} needed)</div>
          {photos.map((p, i) => (
            <PhotoInput key={i} label={`Photo ${i + 1}`} value={p} onChange={(u) => setPhotos((list) => list.map((x, j) => (j === i ? u : x)))} />
          ))}
        </div>
      )}

      <p className="mt-6 text-sm font-semibold">
        Want to customize this gift? 💝 Add anything you want, just contact us on{' '}
        <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I want to customize: ${product.name}\n${LIVE_URL}/product/${product.slug}`)}`} target="_blank" rel="noreferrer" className="text-[#128C7E] underline">WhatsApp!</a>
      </p>
      <p className="mt-3 rounded-xl bg-blush/60 p-3 text-sm">💝 Please Read: If an item is unavailable, we may include a similar item of the same value.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <button onClick={addToCart} className="btn-wine py-3.5">
          <IconBag width={18} height={18} /> Add to cart
        </button>
        <a
          href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I want to order: ${product.name}\n${LIVE_URL}/product/${product.slug}`)}`}
          target="_blank"
          rel="noreferrer"
          className="btn-wine bg-[#25D366]! py-3.5 shadow-none hover:bg-[#1ea952]!"
        >
          <IconWhatsApp width={18} height={18} /> WhatsApp
        </a>
        <button onClick={share} className="btn-ghost py-3.5">
          <IconShare width={18} height={18} /> {copied ? 'Link copied' : 'Share'}
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {children}
    </div>
  );
}
