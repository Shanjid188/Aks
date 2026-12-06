import React from 'react';
import { useStore } from '../context/StoreContext';
import { useSiteContent } from '../context/SiteContentContext';
import { ProductRail } from './ProductRail';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { useLocalized } from './Localized';
import { navigate } from '../lib/router';
import { ProductRailSkeleton } from './Skeleton';

export const FeaturedProducts: React.FC = () => {
  const { products, setFilters, catalogLoading } = useStore();
  const { content } = useSiteContent();
  // Section copy follows the shopper's language (English stays the default).
  const t = useLocalized();

  // A product shows here when an admin ticks “Featured on homepage” *or* gives
  // it a featured order (both controls live in Products → Edit product).
  const featuredProducts = products
    .filter((p) => p.isFeatured || (p.featuredOrder ?? 0) > 0)
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99))
    .slice(0, 12);

  // Placeholder cards while the catalog loads — the bundled products must never
  // flash before the merchant's own catalogue arrives.
  if (catalogLoading) {
    return (
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ProductRailSkeleton count={4} />
        </div>
      </section>
    );
  }

  if (featuredProducts.length === 0) return null;

  const handleViewAll = () => {
    setFilters((prev) => ({
      ...prev,
      sortOption: 'featured',
      category: 'all',
      subcategory: 'All',
      brand: [],
      searchQuery: '',
      onSaleOnly: false,
    }));
    navigate('/products');
  };

  return (
    <section className="py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={t(content.featuredEyebrow, content.featuredEyebrowBn)}
          title={t('Featured Products', 'বিশেষ পণ্য')}
          subtitle={t(content.featuredSubtitle, content.featuredSubtitleBn)}
          action={
            <SectionAction onClick={handleViewAll}>
              {t('View all items', 'সব দেখুন')}
            </SectionAction>
          }
        />

        <ProductRail products={featuredProducts} />
      </div>
    </section>
  );
};
