import PageHeader from '@/components/PageHeader';
import CategoryGrid from '@/components/CategoryGrid';
import Faqs from '@/components/Faqs';
import { getAllCategories, getSite } from '@/lib/data';
import { cleanHtml, hasH1 } from '@/lib/utils';
import { alt } from '@/lib/site';

export async function generateMetadata() {
  const { shop } = await getSite();
  return {
    title: shop.title || 'All Gift Categories',
    description: shop.description || undefined,
    keywords: shop.keywords || undefined,
    alternates: alt('/categories'),
  };
}

export default async function CategoriesPage() {
  const [all, site] = await Promise.all([getAllCategories(), getSite()]);
  const content = cleanHtml(site.shop.content);

  return (
    <>
      <PageHeader title="Shop all occasions" titleAs={hasH1(content) ? 'p' : 'h1'} eyebrow="Categories" crumbs={[['Categories']]}>
        <p className="mt-3 max-w-xl text-muted">{all.length} curated collections for birthdays, anniversaries, Eid and every moment in between.</p>
      </PageHeader>
      <CategoryGrid categories={all} />
      {content && (
        <article className="prose-gift container-x mt-20 max-w-4xl rounded-3xl bg-white p-6 sm:p-12" dangerouslySetInnerHTML={{ __html: content }} />
      )}
      <Faqs items={site.shop.faqs} title="Frequently Asked Questions" />
    </>
  );
}
