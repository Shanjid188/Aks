import React, { useState } from 'react';
import { Product, ProductColor } from '../types';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/format';
import { isOutOfStock } from '../utils/stock';
import { Heart, ShoppingBag, ShoppingCart, Star, Sparkles } from 'lucide-react';
import { navigate } from '../lib/router';
import { flyToCart } from '../lib/flyToCart';
import { useLocalized } from './Localized';

interface ProductCardProps {
  product: Product;
  layout?: 'grid' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, layout = 'grid' }) => {
  const {
    currency,
    addToCart,
    toggleWishlist,
    isInWishlist,
    openQuickView,
    setActiveProductPage,
  } = useStore();

  const [selectedColor, setSelectedColor] = useState<ProductColor>(
    product.colors[0] || { name: 'Default', hex: '#000', image: product.images[0] }
  );
  const [isHovered, setIsHovered] = useState(false);
  const isFav = isInWishlist(product.id);
  /** Admin → Products stock tracking: a tracked product with no units left is
   *  unbuyable (the API refuses the order), so the card says so up front. */
  const outOfStock = isOutOfStock(product);
  // Single-line bilingual copy (EN / BN) for the hover CTA.
  const t = useLocalized();

  const handleCardClick = () => {
    navigate(`/products/${product.slug}`);
  };

  // Determine current display image (never blank — always fall back to the first image)
  const displayImage =
    (isHovered && product.images[1]) || selectedColor.image || product.images[0] || '';

  // Hover CTA — replaces the old quick-add size overlay. One tap adds the
  // default in-stock size (same rule as HomeProductCard) and the product
  // image flies into the bag on the right edge, so the card never asks
  // for a size.
  const handleAddToBag = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (outOfStock) return;
    const defaultSize =
      product.sizes.find((s) => s.inStock) ||
      product.sizes[0] ||
      { size: 'One Size', inStock: true, stockCount: 0 };
    addToCart(product, selectedColor, defaultSize, 1);
    flyToCart(e.currentTarget, displayImage);
  };

  if (layout === 'list') {
    return (
      <div
        onClick={handleCardClick}
        className="group bg-white rounded-2xl border border-neutral-200 hover:border-neutral-300 hover:shadow-md transition-all p-4 flex flex-col sm:flex-row gap-5 cursor-pointer relative"
      >
        {/* Image Container */}
        <div className="relative w-full sm:w-56 h-56 bg-white rounded-xl overflow-hidden shrink-0">
          <img
            src={displayImage}
            alt={product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center"
          />

          {/* Badges */}
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {outOfStock && (
              <span className="bg-neutral-900 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase">
                Out of stock
              </span>
            )}
            {product.discountPercent && (
              <span className="bg-accent-300 text-accent-ink text-[11px] font-black px-2 py-0.5 rounded uppercase">
                {product.discountPercent}% OFF
              </span>
            )}
            {product.isBestSeller && (
              <span className="bg-neutral-800 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">
                Best Seller
              </span>
            )}
          </div>
        </div>

        {/* Content Info */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                {product.brand}
              </span>
              <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{product.rating}</span>
                <span className="text-neutral-400 font-normal">({product.reviewsCount})</span>
              </div>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-neutral-900 mt-1 group-hover:text-[#1E9A6C] transition-colors">
              {product.name}
            </h3>

            <p className="text-xs text-neutral-500 mt-2 line-clamp-2 leading-relaxed">
              {product.description}
            </p>

            {product.cushionTech && (
              <div className="mt-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 text-[11px] font-medium text-neutral-700">
                <Sparkles className="w-3 h-3 text-[#1E9A6C]" />
                <span>{product.cushionTech}</span>
              </div>
            )}
          </div>

          {/* Price & Action Row */}
          <div className="mt-4 pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-black text-neutral-900">
                {formatPrice(product.price, currency)}
              </span>
              {product.originalPrice && (
                <span className="text-xs text-neutral-400 line-through">
                  {formatPrice(product.originalPrice, currency)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWishlist(product);
                }}
                className={`p-2 rounded-lg border transition-colors ${
                  isFav
                    ? 'bg-brand-50 border-brand-200 text-[#1E9A6C]'
                    : 'bg-white border-neutral-200 text-neutral-500 hover:text-[#1E9A6C]'
                }`}
                title="Save to Wishlist"
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-[#1E9A6C]' : ''}`} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openQuickView(product);
                }}
                className="px-3.5 py-2 bg-neutral-900 hover:bg-[#1E9A6C] text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Select Size</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Grid layout: bordered card with corner tags on the image, name, price
  // and an outlined full-width "Add To Cart" button.
  const tag = outOfStock
    ? t('Sold Out', 'স্টক শেষ')
    : product.isBestSeller
      ? t('Best Selling', 'বেস্ট সেলিং')
      : product.isNewArrival
        ? t('New Arrival', 'নতুন')
        : null;

  return (
    <div
      onClick={handleCardClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative flex h-full cursor-pointer flex-col rounded-[4px] border border-neutral-300 bg-white p-2 sm:p-2.5"
    >
      <div className="relative aspect-square overflow-hidden bg-white">
        <img
          src={displayImage}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center"
        />

        {tag && (
          <span
            className={`absolute left-1.5 top-1.5 shadow-sm rounded-[3px] px-1.5 py-0.5 text-[11px] font-bold sm:text-[11px] ${
              outOfStock ? 'bg-neutral-700 text-white' : 'bg-accent-300 text-accent-ink'
            }`}
          >
            {tag}
          </span>
        )}

        {!outOfStock && product.discountPercent ? (
          <span className="absolute right-1.5 top-1.5 shadow-sm rounded-[3px] bg-accent-300 px-1.5 py-0.5 text-[11px] font-bold text-accent-ink sm:text-[11px]">
            {t('Save', 'সেভ')} {product.discountPercent}%
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col">
        <h3 className="mt-2.5 line-clamp-2 text-sm leading-5 text-neutral-800 sm:text-base sm:leading-5">
          {product.name}
        </h3>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3">
          <span className="text-sm font-bold text-brand-500 sm:text-base">{formatPrice(product.price, currency)}</span>
          {product.originalPrice && (
            <span className="text-xs text-neutral-400 line-through sm:text-sm">
              {formatPrice(product.originalPrice, currency)}
            </span>
          )}
        </div>

        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={handleAddToBag}
            disabled={outOfStock}
            className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-brand-500 bg-white py-2 text-xs font-medium text-brand-500 transition-colors hover:bg-brand-500 hover:text-white disabled:cursor-not-allowed disabled:border-neutral-300 disabled:text-neutral-400 disabled:hover:bg-white sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>{outOfStock ? t('Sold Out', 'স্টক শেষ') : t('Add To Cart', 'কার্টে যোগ করুন')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
