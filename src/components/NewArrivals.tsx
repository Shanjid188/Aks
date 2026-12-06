import React from 'react';
import { useStore } from '../context/StoreContext';
import { useSiteContent } from '../context/SiteContentContext';
import { ProductRail } from './ProductRail';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { useLocalized } from './Localized';
import { navigate } from '../lib/router';
import { ProductRailSkeleton } from './Skeleton';

export const NewArrivals: React.FC = () => {
  const { products, setFilters, catalogLoading } = useStore();
  const { content } = useSiteContent();
  const t = useLocalized();

  const newArrivals = products
    .filter((p) => p.isNewArrival)
    .sort((a, b) => (b.id || '').localeCompare(a.id || ''))
    .slice(0, 12);

  // Placeholder cards while the catalog loads — no bundled products flash.
  if (catalogLoading) {
    return (
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ProductRailSkeleton count={4} />
        </div>
      </section>
    );
  }

  if (newArrivals.length === 0) return null;

  const handleViewAll = () => {
    setFilters((prev) => ({
      ...prev,
      sortOption: 'newest',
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
          eyebrow={t(content.newArrivalsEyebrow, content.newArrivalsEyebrowBn)}
          accentDotClass="bg-emerald-600"
          title={t('New Arrivals', 'নতুন পণ্য')}
          subtitle={t(content.newArrivalsSubtitle, content.newArrivalsSubtitleBn)}
          action={
            <SectionAction onClick={handleViewAll}>
              {t('View all items', 'সব দেখুন')}
            </SectionAction>
          }
        />

        <ProductRail products={newArrivals} />
      </div>
    </section>
  );
};
