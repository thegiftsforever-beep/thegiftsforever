import { notFound } from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import CategoryGrid from '@/components/CategoryGrid';
import Faqs from '@/components/Faqs';
import { getAllCategories, getCountryPage } from '@/lib/data';
import { cleanHtml, hasH1 } from '@/lib/utils';
import { SITE_URL, alt } from '@/lib/site';

// Country landing pages (/send-gifts-to-pakistan-from-uk ...). Built on first visit, then cached.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getCountryPage(slug);
  if (!p) return {};
  return { title: { absolute: p.metaTitle || p.title }, description: p.metaDescription, keywords: p.metaKeywords, alternates: alt(`/${p.slug}`) };
}

/** Extra JSON-LD typed in admin; ignored if it is not valid JSON. */
function extraSchema(raw) {
  if (!raw?.trim()) return [];
  try {
    const v = JSON.parse(raw.replace(/<\/?script[^>]*>/gi, ''));
    return Array.isArray(v) ? v : v['@graph'] ? v['@graph'].map((x) => ({ '@context': 'https://schema.org', ...x })) : [v];
  } catch {
    return [];
  }
}

export default async function CountryLanding({ params }) {
  const { slug } = await params;
  const [p, categories] = await Promise.all([getCountryPage(slug), getAllCategories()]);
  if (!p) notFound();
  const content = cleanHtml(p.content);
  const url = `${SITE_URL}/${p.slug}`;
  const extra = extraSchema(p.schema);
  const has = (type) => extra.some((x) => [].concat(x['@type']).includes(type));
  const schema = [
    ...extra,
    ...(has('WebPage') ? [] : [{ '@context': 'https://schema.org', '@type': 'WebPage', name: p.metaTitle || p.title, description: p.metaDescription, url }]),
    ...(has('BreadcrumbList')
      ? []
      : [{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [['Home', SITE_URL], [p.title, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
        }]),
    ...(has('FAQPage') || !p.faqs?.length
      ? []
      : [{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: p.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }]),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <PageHeader title={p.title} titleAs={hasH1(content) ? 'p' : 'h1'} eyebrow="Send gifts to Pakistan" crumbs={[[p.title]]} />
      <CategoryGrid categories={categories} />
      {content && (
        <article className="prose-gift container-x mt-20 max-w-4xl rounded-3xl bg-white p-6 sm:p-12" dangerouslySetInnerHTML={{ __html: content }} />
      )}
      {/* the sheet HTML usually has its own FAQ section already */}
      {!(p.faqs?.[0] && content.includes(p.faqs[0].q)) && <Faqs items={p.faqs} title="Frequently Asked Questions" />}
    </>
  );
}
