import Image from 'next/image';
import Link from 'next/link';
import { img } from '@/lib/utils';

/** Main categories as picture cards. Sub categories are only shown inside each category page. */
export default function CategoryGrid({ categories }) {
  const parents = categories.filter((c) => !c.parent);
  return (
    <div className="container-x mt-12 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {parents.map((c) => (
        <Link key={c._id} href={`/category/${c.slug}`} className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-blush">
          <Image src={img(c.image)} alt={c.imageName || c.name} fill sizes="(max-width:640px) 50vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent" />
          <span className="absolute inset-x-4 bottom-4 font-display text-xl font-semibold text-white sm:text-2xl">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}
