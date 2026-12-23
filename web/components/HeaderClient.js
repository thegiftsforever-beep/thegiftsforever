'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './Logo';
import { LIVE_URL } from '@/lib/site';
import { useCart } from './CartProvider';
import { CurrencySelect } from './Currency';
import { IconCart, IconMail, IconMenu, IconPhone, IconSearch, IconWhatsApp, IconX, SOCIALS } from './Icons';


export default function HeaderClient({ menu, site }) {
  const { count } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function submit(e) {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  // menu categories in admin sort order; each shows its sub categories in a dropdown
  const links = menu.slice(0, 8).map((c) => [c.name, `/category/${c.slug}`, c.children || []]);

  const searchBox = (
    <form onSubmit={submit} className="flex h-[46px] w-full items-center gap-2 rounded-full border border-ink/10 bg-white pl-4 pr-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition focus-within:border-wine focus-within:ring-2 focus-within:ring-wine/30">
      <IconSearch width={18} height={18} className="shrink-0 text-muted" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search roses, chocolates, cakes…" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none" />
      <button className="h-[34px] shrink-0 rounded-full bg-wine px-5 text-[13.5px] font-semibold text-ink">Search</button>
    </form>
  );

  return (
    <>
      <div className="bg-wine text-[12.5px] text-ink">
        <div className="flex h-[38px] w-full items-center justify-between gap-4 px-4 font-medium md:px-7">
          <div className="flex min-w-0 items-center gap-6">
            <a href={`tel:${site.phone.replace(/\s/g, '')}`} className="flex shrink-0 items-center gap-1.5 hover:text-ink">
              <IconPhone width={14} height={14} /> {site.phone}
            </a>
            <a href={`mailto:${site.email}`} className="hidden items-center gap-1.5 hover:text-ink sm:flex">
              <IconMail width={14} height={14} /> {site.email}
            </a>
          </div>
          <div className="flex items-center gap-4">
            {SOCIALS.filter(([k]) => site.social[k]).map(([k, I]) => (
              <a key={k} href={site.social[k]} target="_blank" rel="noreferrer" aria-label={k} className="hover:text-ink">
                <I width={15} height={15} />
              </a>
            ))}
          </div>
        </div>
      </div>

      <header className={`sticky top-0 z-40 border-b transition ${scrolled ? 'border-ink/5 bg-cream/90 shadow-sm backdrop-blur-md' : 'border-ink/5 bg-cream'}`}>
        <div className="flex h-[76px] w-full items-center gap-4 px-4 md:px-7">
          <button onClick={() => setOpen(true)} className="-ml-1 p-1 xl:hidden" aria-label="Open menu">
            <IconMenu />
          </button>
          <Logo />
          <div className="hidden min-w-0 flex-1 justify-center px-8 md:flex">
            <div className="w-full max-w-[720px]">{searchBox}</div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-[18px] md:ml-0">
            <CurrencySelect />
            <Link href="/cart" className="relative py-2 pl-2 text-ink transition hover:text-wine-ink" aria-label="Cart">
              <IconCart width={28} height={28} strokeWidth={2} />
              {count > 0 && (
                <span className="absolute -right-2 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-wine-ink px-1 text-[10.5px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
        <div className="px-4 pb-3 md:hidden">{searchBox}</div>
        <nav className="hidden h-12 w-full items-center justify-center gap-8 border-t border-ink/[0.08] px-7 xl:flex">
          {links.map(([l, h, kids]) => (
            <div key={h} className="group relative flex h-full items-center">
              <Link href={h} className={`flex items-center gap-1 whitespace-nowrap text-[14.5px] font-medium transition hover:text-wine-ink ${pathname === h ? 'text-wine-ink' : 'text-ink/80'}`}>
                {l}
                {kids.length > 0 && <span aria-hidden className="text-[10px]">▼</span>}
              </Link>
              {kids.length > 0 && (
                <div className="invisible absolute left-1/2 top-full z-50 min-w-56 -translate-x-1/2 rounded-xl border border-ink/10 bg-white py-2 opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                  {kids.map((k) => (
                    <Link key={k.slug} href={`/category/${k.slug}`} className="block whitespace-nowrap px-4 py-2 text-sm text-ink/80 hover:bg-blush/50 hover:text-wine-ink">{k.name}</Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </header>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm animate-rise flex-col bg-cream">
            <div className="flex items-center justify-between border-b border-ink/5 p-4">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu"><IconX /></button>
            </div>
            <nav className="flex-1 overflow-y-auto p-4">
              {links.map(([l, h, kids]) => (
                <div key={h} className="border-b border-ink/5">
                  <Link href={h} className="block py-3.5 text-[16px] font-medium">{l}</Link>
                  {kids.length > 0 && (
                    <div className="-mt-1 mb-3 flex flex-wrap gap-2">
                      {kids.map((k) => <Link key={k.slug} href={`/category/${k.slug}`} className="rounded-full bg-blush px-3 py-1.5 text-sm text-wine-ink">{k.name}</Link>)}
                    </div>
                  )}
                </div>
              ))}
              <Link href="/categories" className="block border-b border-ink/5 py-3.5 text-[16px] font-medium">All categories</Link>
              {menu.length > 8 && <div className="mt-6 eyebrow">More occasions</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                {menu.slice(8).map((c) => (
                  <Link key={c.slug} href={`/category/${c.slug}`} className="rounded-full bg-blush px-3 py-1.5 text-sm text-wine-ink">{c.name}</Link>
                ))}
              </div>
            </nav>
            <a href={`https://wa.me/${site.whatsapp}`} className="m-4 flex items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 font-semibold text-white">
              <IconWhatsApp /> Order on WhatsApp
            </a>
          </aside>
        </div>
      )}

      {/* floating WhatsApp */}
      <a
        href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(pathname?.startsWith('/product/') ? `Hi! I want to order this gift:\n${LIVE_URL}${pathname}` : 'Hi! I want to order a gift.')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/20 transition hover:scale-105"
      >
        <IconWhatsApp width={28} height={28} />
      </a>
    </>
  );
}
