import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { ProductCard } from './ProductCard';
import { useLocalized } from './Localized';

const PAGE = 10;

/**
 * "Just For You": a plain grid of the whole catalogue (best rated first),
 * ten at a time, with a "Load more" button underneath.
 */
export const JustForYou: React.FC = () => {
  const { products, catalogLoading } = useStore();
  const t = useLocalized();
  const [shown, setShown] = useState(PAGE);

  if (catalogLoading || products.length === 0) return null;

  const sorted = [...products].sort(
    (a, b) =>
      Number(!!b.isBestSeller) - Number(!!a.isBestSeller) ||
      (b.rating || 0) - (a.rating || 0) ||
      (b.reviewsCount || 0) - (a.reviewsCount || 0)
  );
  const visible = sorted.slice(0, shown);

  return (
    <section className="py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          title={t('Just For You', 'আপনার জন্য')}
          action={<SectionAction to="/products">{t('View all products', 'সব পণ্য')}</SectionAction>}
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>

        {shown < sorted.length && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className="rounded-full border border-brand-500 bg-white px-6 py-2 text-sm font-medium uppercase text-brand-500 transition-colors hover:bg-brand-500 hover:text-white"
            >
              {t('Load more', 'আরও দেখুন')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
