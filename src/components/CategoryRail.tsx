import React from 'react';
import { useStore } from '../context/StoreContext';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { ProductRail } from './ProductRail';
import { useLocalized } from './Localized';
import { ProductRailSkeleton } from './Skeleton';

/**
 * One product row per division (Admin → Categories): the division's name on
 * the left, "View all items" linking to its page, and a scrolling row of its
 * products. `index` picks which division, so the home page can spread the
 * rows between other sections.
 */
export const CategoryRail: React.FC<{ index: number }> = ({ index }) => {
  const { categories, products, catalogLoading } = useStore();
  const t = useLocalized();

  if (catalogLoading) {
    return index === 0 ? (
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ProductRailSkeleton count={4} />
        </div>
      </section>
    ) : null;
  }

  const category = categories[index];
  if (!category) return null;
  const items = products.filter((p) => p.category === category.slug).slice(0, 12);
  if (items.length === 0) return null;

  return (
    <section className="py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          title={t(category.name, category.nameBn ?? undefined)}
          action={<SectionAction to={`/category/${category.slug}`}>{t('View all items', 'সব দেখুন')}</SectionAction>}
        />
        <ProductRail products={items} />
      </div>
    </section>
  );
};

/** Rows for every division from `from` onwards. */
export const CategoryRailsFrom: React.FC<{ from: number }> = ({ from }) => {
  const { categories } = useStore();
  return (
    <>
      {categories.slice(from).map((c, i) => (
        <CategoryRail key={c.slug} index={from + i} />
      ))}
    </>
  );
};
