'use client';

import Image from 'next/image';
import { useState } from 'react';

/** Double-click (or double-tap) the main image to zoom in at that point; move to look around; double-click again to zoom out. */
export default function Gallery({ images, alt }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');

  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <div className="lg:sticky lg:top-28 lg:self-start">
      <div
        className={`relative aspect-square overflow-hidden rounded-[28px] bg-blush ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
        onDoubleClick={(e) => { point(e); setZoom((z) => !z); }}
        onMouseMove={(e) => zoom && point(e)}
        onMouseLeave={() => setZoom(false)}
        title="Double-click to zoom"
      >
        <Image
          key={images[i]}
          src={images[i]}
          alt={images.length > 1 ? `${alt} - image ${i + 1}` : alt}
          fill
          priority
          sizes="(max-width:1024px) 100vw, 50vw"
          style={{ transformOrigin: origin, transform: zoom ? 'scale(2.2)' : 'none' }}
          className="animate-rise object-cover transition-transform duration-200"
        />
      </div>
      {images.length > 1 && (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto">
          {images.map((src, k) => (
            <button
              key={src + k}
              onClick={() => { setI(k); setZoom(false); }}
              aria-label={`Image ${k + 1}`}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition ${k === i ? 'border-wine' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <Image src={src} alt={`${alt} - thumbnail ${k + 1}`} fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
