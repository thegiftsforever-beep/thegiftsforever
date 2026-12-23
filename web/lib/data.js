import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { dbConnect } from './db';
import { Blog, Category, ContentPage, CountryPage, Product, Review, Slide, Website } from './models';

const plain = (v) => JSON.parse(JSON.stringify(v));
const visible = { active: true, hidden: { $ne: true } };
const CARD = 'name slug coverImage price discount freeDelivery category tags';

const DEFAULT_DELIVERY = [{ name: 'Standard Delivery', price: 600 }, { name: 'Sameday Delivery', price: 800 }, { name: 'Midnight Delivery (10 to 12 PM)', price: 1000 }];

export const getSite = cache(async () => {
  await dbConnect();
  const w = await Website.findOne({ active: true }).sort({ createdAt: 1 }).lean();
  return {
    name: w?.name || 'TheGiftsForever',
    phone: w?.phone || process.env.NEXT_PUBLIC_PHONE || '+92 300 1234567',
    whatsapp: (w?.whatsapp || process.env.NEXT_PUBLIC_WHATSAPP || '923001234567').replace(/\D/g, ''),
    email: w?.email || 'hello@thegiftsforever.com',
    address: w?.address || 'Karachi, Pakistan',
    homeContent: w?.homeContent || '',
    seo: { title: w?.metaTitle || '', description: w?.metaDescription || '', keywords: w?.metaKeywords || '' },
    homeFaqs: (w?.homeFaqs || []).map(({ q, a }) => ({ q, a })),
    shop: { title: w?.shopMetaTitle || '', description: w?.shopMetaDescription || '', keywords: w?.shopMetaKeywords || '', content: w?.shopContent || '', faqs: (w?.shopFaqs || []).map(({ q, a }) => ({ q, a })) },
    delivery: w?.deliveryOptions?.length ? w.deliveryOptions.map(({ name, price }) => ({ name, price })) : DEFAULT_DELIVERY,
    freeOver: w?.freeDeliveryOver ?? 10000,
    payments: w?.paymentMethods?.length
      ? w.paymentMethods.map(({ name, details, image }) => ({ name, details, image: image || '' }))
      : [{ name: 'Bank Transfer', details: w?.bankDetails || '' }],
    social: {
      facebook: w?.facebook || 'https://www.facebook.com/thegiftsforever/',
      instagram: w?.instagram || 'https://www.instagram.com/thegiftsforever1/',
      tiktok: w?.tiktok || 'https://www.tiktok.com/@thegiftsforever',
      youtube: w?.youtube || 'https://www.youtube.com/@TheGiftsForeverpk',
      linkedin: w?.linkedin || '',
      pinterest: w?.pinterest || 'https://www.pinterest.com/thegiftsforever/',
    },
  };
});

export const getMenuCategories = cache(async () => {
  await dbConnect();
  const menu = await Category.find({ ...visible, showOnMenu: true }, 'name slug image').sort({ sort: 1, name: 1 }).limit(12).lean();
  const kids = await Category.find({ ...visible, parent: { $in: menu.map((c) => c._id) } }, 'name slug parent').sort({ sort: 1, name: 1 }).lean();
  return plain(menu.map((c) => ({ ...c, children: kids.filter((k) => String(k.parent) === String(c._id)).map(({ name, slug }) => ({ name, slug })) })));
});

async function getAllCategoriesUncached() {
  await dbConnect();
  return plain(await Category.find(visible, 'name slug image imageName parent').sort({ sort: 1, name: 1 }).lean());
}

export async function getSlides() {
  await dbConnect();
  return plain(await Slide.find({ active: true }).sort({ sort: 1, createdAt: 1 }).lean());
}

/** Featured categories (home sort order) with their first products, for the home page rows. */
export async function getHomeRows(perRow = 8) {
  await dbConnect();
  const cats = await Category.find({ ...visible, featured: true }, 'name slug includeFrom').sort({ homeSort: 1, name: 1 }).limit(14).lean();
  const rows = await Promise.all(
    cats.map(async ({ includeFrom, ...c }) => ({
      category: c,
      products: await Product.find({ ...visible, $or: [{ category: { $in: [c._id, ...(includeFrom || [])] } }, { categories: { $in: [c._id, ...(includeFrom || [])] } }] }, CARD).populate('tags', 'name')
        .sort({ featured: -1, createdAt: -1 })
        .limit(perRow)
        .lean(),
    }))
  );
  return plain(rows.filter((r) => r.products.length));
}

async function getCategoryUncached(slug) {
  await dbConnect();
  const c = await Category.findOne({ slug, active: true }).lean();
  if (!c) return null;
  // sub categories: real children plus any category that picked this one under "Suggestions Category"
  const children = await Category.find({ ...visible, _id: { $ne: c._id }, $or: [{ parent: c._id }, { alsoIn: c._id }] }, 'name slug image').sort({ sort: 1 }).lean();
  return plain({ ...c, children });
}

const SORTS = {
  latest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  name: { name: 1 },
};

async function getCategoryProductsUncached(categoryId, { sort = 'featured', page = 1, limit = 24, min, max } = {}) {
  await dbConnect();
  const cat = await Category.findById(categoryId, 'includeFrom parent').lean();
  // a main category also lists its sub categories' products; a sub category also lists products added to its main category
  const subs = await Category.find({ ...visible, $or: [{ parent: categoryId }, { alsoIn: categoryId }] }, '_id').lean();
  const ids = [categoryId, ...(cat?.includeFrom || []), ...subs.map((x) => x._id), ...(cat?.parent ? [cat.parent] : [])];
  const filter = { ...visible, $or: [{ category: { $in: ids } }, { categories: { $in: ids } }] };
  if (min || max) filter.price = { ...(min ? { $gte: Number(min) } : {}), ...(max ? { $lte: Number(max) } : {}) };
  const order = sort === 'featured' ? { featuredOnCategory: -1, featured: -1, createdAt: -1 } : SORTS[sort] || SORTS.latest;
  const [items, total] = await Promise.all([
    Product.find(filter, CARD).populate('tags', 'name').sort(order).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return plain({ items, total, pages: Math.max(1, Math.ceil(total / limit)) });
}

export async function getProduct(slug) {
  await dbConnect();
  const p = await Product.findOne({ slug, active: true })
    .populate('category', 'name slug')
    .populate('tags', 'name')
    .populate({ path: 'form', populate: { path: 'fields' } })
    .lean();
  if (!p) return null;
  if (p.form && !p.form.active) p.form = null;
  return plain(p);
}

export async function getRelated(product, limit = 8) {
  await dbConnect();
  const cat = product.category?._id || product.category;
  return plain(
    await Product.find({ ...visible, _id: { $ne: product._id }, $or: [{ category: cat }, { categories: cat }] }, CARD).populate('tags', 'name')
      .sort({ featured: -1, createdAt: -1 })
      .limit(limit)
      .lean()
  );
}

/** Products offered in the add-to-cart popup: the chosen suggestion category, else the product's own. */
export async function getSuggestions(product, limit = 4) {
  await dbConnect();
  const cat = product.suggestionCategory || product.category?._id || product.category;
  if (!cat) return [];
  return plain(
    await Product.find({ ...visible, _id: { $ne: product._id }, $or: [{ category: cat }, { categories: cat }] }, CARD).populate('tags', 'name')
      .sort({ featured: -1, createdAt: -1 })
      .limit(limit)
      .lean()
  );
}

const FALLBACK_RATES = { PKR: 1, AED: 0.013, GBP: 0.0027, USD: 0.0036, EUR: 0.0031, RUB: 0.29, INR: 0.3, SAR: 0.0135, AUD: 0.0055, TRY: 0.12, SEK: 0.038, SGD: 0.0047 };

/** PKR exchange rates, refreshed twice a day. */
export const getRates = cache(async () => {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/PKR', { next: { revalidate: 43200 } });
    const { rates } = await res.json();
    return Object.fromEntries(Object.keys(FALLBACK_RATES).map((c) => [c, rates?.[c] || FALLBACK_RATES[c]]));
  } catch {
    return FALLBACK_RATES;
  }
});

/** Rows of products shown under the buy buttons: the categories picked under "Modifiers" on the product's category. */
export async function getModifierRows(product, perRow = 8) {
  const own = [product.category?._id || product.category, ...(product.categories || [])].filter(Boolean);
  if (!own.length) return [];
  await dbConnect();
  const cats = await Category.find({ _id: { $in: own } }, 'parent modifierCategories').lean();
  const parents = await Category.find({ _id: { $in: cats.map((c) => c.parent).filter(Boolean) } }, 'modifierCategories').lean();
  const ids = [...new Set([...cats, ...parents].flatMap((c) => (c.modifierCategories || []).map(String)))];
  if (!ids.length) return [];
  const productId = product._id;
  const shown = await Category.find({ _id: { $in: ids }, ...visible }, 'name slug').lean();
  const rows = await Promise.all(
    ids.map(async (id) => {
      const category = shown.find((x) => String(x._id) === String(id));
      if (!category) return null;
      const items = await Product.find({ ...visible, _id: { $ne: productId }, $or: [{ category: id }, { categories: id }] }, CARD).populate('tags', 'name').sort({ featured: -1, createdAt: -1 }).limit(perRow).lean();
      return items.length ? { category, items } : null;
    })
  );
  return plain(rows.filter(Boolean));
}

export async function searchProducts(q, limit = 48) {
  await dbConnect();
  if (!q) return [];
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return plain(await Product.find({ ...visible, $or: [{ name: rx }, { metaKeywords: rx }] }, CARD).populate('tags', 'name').limit(limit).lean());
}

async function getReviewsUncached({ kind, category, limit = 12 } = {}) {
  await dbConnect();
  const f = { active: true };
  if (kind) f.kind = kind;
  if (category) f.category = category;
  return plain(await Review.find(f).sort({ createdAt: -1 }).limit(limit).lean());
}

export async function getBlogs(limit = 30) {
  await dbConnect();
  return plain(await Blog.find({ active: true }, 'title slug coverImage excerpt author createdAt').sort({ createdAt: -1 }).limit(limit).lean());
}

export async function getBlog(slug) {
  await dbConnect();
  const b = await Blog.findOne({ slug, active: true }).lean();
  return b ? plain(b) : null;
}

export async function getPage(slug) {
  await dbConnect();
  const p = await ContentPage.findOne({ slug, active: true }).lean();
  return p ? plain(p) : null;
}

async function getCountryPageUncached(slug) {
  await dbConnect();
  const p = await CountryPage.findOne({ slug, active: true }).lean();
  return p ? plain(p) : null;
}
export const getCountryPage = unstable_cache(getCountryPageUncached, ['getCountryPage'], { revalidate: 300 });

/** Everything the sitemaps list, with last-modified dates. */
export async function getSitemapData() {
  await dbConnect();
  const f = (M, q = {}) => M.find({ active: true, ...q }, 'slug kind updatedAt').lean();
  const [products, categories, blogs, pages, countries] = await Promise.all([
    f(Product, { hidden: { $ne: true } }),
    f(Category, { hidden: { $ne: true } }),
    f(Blog),
    f(ContentPage),
    f(CountryPage),
  ]);
  return plain({ products, categories, blogs, pages, countries });
}

export const getFooterPages = cache(async () => {
  await dbConnect();
  return plain(await ContentPage.find({ active: true, showInFooter: true }, 'title slug').sort({ title: 1 }).lean());
});

export const getAllCategories = unstable_cache(getAllCategoriesUncached, ['getAllCategories'], { revalidate: 300 });
export const getCategory = unstable_cache(getCategoryUncached, ['getCategory'], { revalidate: 300 });
export const getCategoryProducts = unstable_cache(getCategoryProductsUncached, ['getCategoryProducts'], { revalidate: 300 });
export const getReviews = unstable_cache(getReviewsUncached, ['getReviews'], { revalidate: 300 });
