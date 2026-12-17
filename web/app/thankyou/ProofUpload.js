'use client';

import { useState } from 'react';
import { PhotoInput } from '@/components/BuyBox';

export default function ProofUpload({ initial }) {
  const [value, setValue] = useState(initial || '');
  const [msg, setMsg] = useState('');
  async function save(url) {
    setValue(url);
    setMsg('Saving…');
    const res = await fetch('/api/orders/proof', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentProof: url }) });
    setMsg(res.ok ? 'Screenshot received. Thank you!' : 'Could not save, please send it on WhatsApp.');
  }
  return (
    <div>
      <PhotoInput label="Upload payment screenshot" value={value} onChange={save} />
      {msg && <p className="mt-2 text-sm text-wine-ink">{msg}</p>}
    </div>
  );
}
