import React from 'react';
import { useStore } from '../context/StoreContext';
import { ShoppingCart } from 'lucide-react';
import type { Product } from '../types';
import { formatPrice } from '../utils/format';
import { isOutOfStock } from '../utils/stock';
import { flyToCart } from '../lib/flyToCart';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { useLocalized } from './Localized';
import { navigate } from '../lib/router';
import { ProductRailSkeleton } from './Skeleton';

export const BestSellers: React.FC = () => {
  const { products, setFilters, catalogLoading } = useStore();
  const t = useLocalized();

  const bestSellers = products
    .filter((p) => p.isBestSeller)
    .sort((a, b) => (a.featuredOrder || 99) - (b.featuredOrder || 99))
    .slice(0, 6);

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

  if (bestSellers.length === 0) return null;

  const handleViewAll = () => {
    setFilters((prev) => ({
      ...prev,
      sortOption: 'bestseller',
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
        <SectionHeader centered title={t('Top Selling Products', 'সর্বাধিক বিক্রিত পণ্য')} />

        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-2">
          {bestSellers.map((product) => (
            <TopSellingCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-6 flex justify-center">
          <SectionAction onClick={handleViewAll}>{t('View all items', 'সব দেখুন')}</SectionAction>
        </div>
      </div>
    </section>
  );
};


/**
 * Wide top-seller card: image on the left and details on the right on larger
 * screens (stacked on phones), with "Add To Cart" and "Buy now" side by side.
 */
const TopSellingCard: React.FC<{ product: Product }> = ({ product }) => {
  const { currency, addToCart } = useStore();
  const t = useLocalized();
  const outOfStock = isOutOfStock(product);
  const color = product.colors[0] || { name: 'Default', hex: '#000', image: product.images[0] };
  const image = color.image || product.images[0] || '';
  const saved = product.originalPrice ? product.originalPrice - product.price : 0;

  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (outOfStock) return false;
    const size =
      product.sizes.find((s) => s.inStock) || product.sizes[0] || { size: 'One Size', inStock: true, stockCount: 0 };
    addToCart(product, color, size, 1);
    return true;
  };

  return (
    <div
      onClick={() => navigate(`/products/${product.slug}`)}
      className="relative flex cursor-pointer flex-col gap-3 overflow-hidden rounded-[10px] border border-neutral-200 bg-white p-2.5 sm:flex-row sm:gap-5 sm:p-4"
    >
      <span className="absolute right-0 top-3 z-10 shadow-sm rounded-l-full bg-accent-300 px-2.5 py-0.5 text-[11px] font-bold text-accent-ink sm:text-xs">
        {t('Best Selling', 'বেস্ট সেলিং')}
      </span>

      <div className="aspect-square w-full shrink-0 overflow-hidden rounded-md bg-white sm:w-44 lg:w-52">
        <img
          src={image}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col sm:justify-center">
        <h3 className="line-clamp-2 text-sm leading-5 text-neutral-800 sm:text-xl sm:leading-7">{product.name}</h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-bold text-brand-500 sm:text-lg">{formatPrice(product.price, currency)}</span>
          {product.originalPrice && (
            <span className="text-xs text-neutral-400 line-through sm:text-base">
              {formatPrice(product.originalPrice, currency)}
            </span>
          )}
          {saved > 0 && (
            <span className="rounded-full bg-accent-300 px-2 py-0.5 text-[11px] font-bold text-accent-ink sm:text-xs">
              {t('Save', 'সেভ')} {formatPrice(saved, currency)}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:mt-5 sm:flex-row">
          <button
            type="button"
            disabled={outOfStock}
            onClick={(e) => {
              if (add(e)) flyToCart(e.currentTarget, image);
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[4px] border border-brand-500 bg-white py-2 text-xs font-medium text-brand-500 transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-400 sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            {outOfStock ? t('Sold Out', 'স্টক শেষ') : t('Add To Cart', 'কার্টে যোগ করুন')}
          </button>
          {!outOfStock && (
            <button
              type="button"
              onClick={(e) => {
                if (add(e)) navigate('/checkout');
              }}
              className="flex flex-1 items-center justify-center rounded-[4px] border border-brand-500 bg-brand-500 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-600 sm:text-sm"
            >
              {t('Buy now', 'এখনই কিনুন')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
