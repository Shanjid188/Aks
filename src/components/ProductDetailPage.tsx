import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { dataLoader, DEFAULT_STORE_INFO } from '../lib/dataLoader';
import { formatPrice } from '../utils/format';
import { ProductColor, ProductSize, Product, Review } from '../types';
import { ProductCard } from './ProductCard';
import {
  Star,
  ShoppingBag,
  Heart,
  SlidersHorizontal,
  ChevronRight,
  ArrowRight,
  Plus,
  Minus,
  CheckCircle2,
  Phone,
  MessageCircle,
} from 'lucide-react';
import { Bi } from './Bi';
import { PressZoom } from './PressZoom';
import { navigate, useRouter } from '../lib/router';
import { applySeo, claimSeo } from '../lib/seo';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized, fillTokens } from './Localized';

/** Default colour/size selection for a product — see the reset effect below. */
const defaultColorFor = (p: Product): ProductColor =>
  p.colors[0] || { name: 'Default', hex: '#000', image: p.images[0] };

const defaultSizeFor = (p: Product): ProductSize =>
  p.sizes.find((s) => s.inStock) ||
  p.sizes[0] || { size: 'One Size', inStock: true, stockCount: 0 };

/** Placeholder variant names that carry no real choice for the shopper. */
const PLACEHOLDER_VARIANTS = new Set(['default', 'one size', 'standard', 'n/a', '']);
const isRealVariant = (name: string) => !PLACEHOLDER_VARIANTS.has(name.trim().toLowerCase());

const Stars: React.FC<{ value: number; size?: string }> = ({ value, size = 'w-4 h-4' }) => (
  <div className="flex items-center">
    {[...Array(5)].map((_, i) => (
      <Star
        key={i}
        className={`${size} ${i < Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
      />
    ))}
  </div>
);

// The early return lives in this wrapper so the view below always calls the
// same hooks in the same order (Rules of Hooks).
export const ProductDetailPage: React.FC = () => {
  const { activeProductPage } = useStore();
  if (!activeProductPage) return null;
  return <ProductDetailView product={activeProductPage} />;
};

const ProductDetailView: React.FC<{ product: Product }> = ({ product }) => {
  const {
    products,
    reviews,
    addReview,
    currency,
    addToCart,
    toggleWishlist,
    isInWishlist,
    setIsCartDrawerOpen,
    setIsSizeGuideOpen,
    addToast,
  } = useStore();

  const { path } = useRouter();
  const { storeName, content } = useSiteContent();
  // Product-page copy — Admin → Storefront → Shop UI (see src/data/siteContent.ts).
  const t = useLocalized();

  const [selectedColor, setSelectedColor] = useState<ProductColor>(defaultColorFor(product));
  const [selectedSize, setSelectedSize] = useState<ProductSize>(defaultSizeFor(product));
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeSection, setActiveSection] = useState<'description' | 'reviews'>('description');

  // Mobile detection for touch-friendly image display
  const [isMobileRef, setIsMobileRef] = useState(
    typeof window !== 'undefined' && window.innerWidth < 768
  );
  useEffect(() => {
    const handleResize = () => setIsMobileRef(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Store contact numbers for "Order on WhatsApp" / "Call for order"
  // (Admin → Settings, bundled fallback offline — same source as the footer).
  const [storeInfo, setStoreInfo] = useState(DEFAULT_STORE_INFO);
  useEffect(() => {
    let cancelled = false;
    dataLoader
      .loadStoreInfo()
      .then((info) => {
        if (!cancelled) setStoreInfo(info);
      })
      .catch(() => {
        /* offline — bundled fallback stays */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Review Form State
  const [newReviewAuthor, setNewReviewAuthor] = useState('');
  const [newReviewCity, setNewReviewCity] = useState('');
  const [newReviewRating, setNewReviewRating] = useState(0);
  const [newReviewTitle, setNewReviewTitle] = useState('');
  const [newReviewComment, setNewReviewComment] = useState('');

  // Approved reviews for this product are fetched from the API; the context
  // list is only a warm-up/offline fallback (it covers a few seeded products).
  const [apiReviews, setApiReviews] = useState<Review[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setApiReviews(null);
    dataLoader.loadProductReviews(product.slug).then((list) => {
      if (!cancelled) setApiReviews(list);
    });
    return () => {
      cancelled = true;
    };
  }, [product.slug]);

  // Every /products/:slug route renders this component at the same position in
  // the tree, so moving from one product to another (a related card further
  // down this page, for instance) reuses the instance instead of remounting
  // it. Each per-product value below therefore has to be re-derived whenever
  // the slug changes — otherwise the previous product's selected colour and
  // image index carry over and the new product opens on the old product's
  // image instead of its own first one.
  useEffect(() => {
    setSelectedColor(defaultColorFor(product));
    setSelectedSize(defaultSizeFor(product));
    setActiveImageIndex(0);
    setQuantity(1);
    setActiveSection('description');
    setNewReviewAuthor('');
    setNewReviewCity('');
    setNewReviewTitle('');
    setNewReviewComment('');
    setNewReviewRating(0);
  }, [product.slug]);

  // This route owns its meta tags — see src/lib/seo.ts.
  useEffect(() => {
    claimSeo(path);
    const description = (product.description || '').replace(/\s+/g, ' ').trim();
    applySeo({
      title: `${product.name} — ${storeName}`,
      description: description.length > 300 ? `${description.slice(0, 297)}…` : description,
      image: product.images[0],
      type: 'product',
    });
  }, [product, path, storeName]);

  const descriptionRef = useRef<HTMLDivElement>(null);
  const reviewsRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (id: 'description' | 'reviews') => {
    setActiveSection(id);
    const el = (id === 'description' ? descriptionRef : reviewsRef).current;
    if (!el) return;
    // Leave room for the sticky category nav (lg+) and the sticky tab bar.
    const offset = window.innerWidth >= 1024 ? 120 : 76;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
  };

  const isFav = isInWishlist(product.id);

  // Gallery
  const galleryImages = [
    selectedColor.image,
    ...product.images.filter((img) => img !== selectedColor.image),
  ].filter(Boolean);

  // Variant pickers only appear when there is a real choice to make.
  const showColors = product.colors.length > 1 || (product.colors.length === 1 && isRealVariant(product.colors[0].name));
  const showSizes = product.sizes.length > 1 || (product.sizes.length === 1 && isRealVariant(product.sizes[0].size));

  // Reviews for this product
  const productReviews = apiReviews ?? reviews.filter((r) => r.productId === product.id);
  const reviewCount = productReviews.length;
  const avgRating = reviewCount
    ? productReviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
    : 0;
  const recommendedCount = productReviews.filter((r) => r.rating >= 4).length;
  const recommendedPct = reviewCount ? (recommendedCount / reviewCount) * 100 : 0;

  // Related products — same category or brand first, then the rest of the catalog.
  const sameFamily = products.filter(
    (p) => p.id !== product.id && (p.category === product.category || p.brand === product.brand)
  );
  const others = products.filter((p) => p.id !== product.id && !sameFamily.includes(p));
  const relatedProducts = [...sameFamily, ...others].slice(0, 10);

  const savePercent =
    product.discountPercent ??
    (product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : undefined);

  const handleAddToCart = () => {
    addToCart(product, selectedColor, selectedSize, quantity);
    setIsCartDrawerOpen(true);
  };

  const handleBuyNow = () => {
    addToCart(product, selectedColor, selectedSize, quantity);
    navigate('/checkout');
  };

  const waDigits = (storeInfo.whatsapp || storeInfo.phoneRaw).replace(/\D/g, '');
  const productUrl = typeof window !== 'undefined' ? window.location.href : '';
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    `Assalamu Alaikum! I want to order:\n${product.name}` +
      (showSizes ? ` (${selectedSize.size})` : '') +
      ` × ${quantity}\n${productUrl}`
  )}`;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReviewAuthor.trim() || !newReviewComment.trim() || !newReviewRating) {
      addToast({
        type: 'warning',
        title: 'Incomplete Review',
        message: 'Please fill in your name, rating, and feedback comment.',
      });
      return;
    }
    // Stored in the database as *pending* — it shows on the storefront once an
    // admin approves it, so keep the form filled if the submission fails.
    const result = await addReview({
      slug: product.slug,
      productId: product.id,
      author: newReviewAuthor.trim(),
      city: newReviewCity.trim() || 'Dhaka',
      rating: newReviewRating,
      title: newReviewTitle.trim() || 'Customer review',
      comment: newReviewComment.trim(),
      fitFeedback: 'true_to_size',
    });
    if (!result.success) return;
    setNewReviewAuthor('');
    setNewReviewCity('');
    setNewReviewTitle('');
    setNewReviewComment('');
    setNewReviewRating(0);
  };

  const inputClass =
    'w-full text-sm px-3 py-2.5 border border-neutral-300 rounded-md outline-none focus:border-[#1E9A6C] bg-white';

  const specs = ([
    ['Brand', product.brand],
    ['Material', product.materials?.fabric || product.materials?.upper || ''],
    ['Finish / Craft', product.materials?.weave || product.pattern || ''],
    ['Best for', product.occasion || ''],
    ['Care', product.materials?.care || ''],
    ['SKU', product.sku],
  ] as [string, string][]).filter(([, v]) => v);

  return (
    <div className="bg-neutral-50 min-h-screen pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 py-3 text-xs text-neutral-500 min-w-0">
          <button onClick={() => navigate('/')} className="hover:text-[#1E9A6C] transition-colors cursor-pointer">
            Home
          </button>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <button
            onClick={() => navigate('/products')}
            className="hover:text-[#1E9A6C] transition-colors cursor-pointer"
          >
            Products
          </button>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-neutral-800 truncate">{product.name}</span>
        </nav>

        {/* Main product card */}
        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 lg:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
            {/* Gallery: vertical thumbnails (desktop) + framed main image */}
            <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4">
              {galleryImages.length > 1 && (
                <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible shrink-0">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`View product image ${idx + 1}`}
                      className={`relative w-16 h-16 sm:w-[66px] sm:h-[66px] rounded-md overflow-hidden border-2 bg-white shrink-0 cursor-pointer transition-colors ${
                        activeImageIndex === idx ? 'border-[#1E9A6C]' : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                      {activeImageIndex === idx && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/10">
                          <CheckCircle2 className="w-5 h-5 text-white fill-[#1E9A6C]" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative flex-1 aspect-square border border-neutral-200 rounded-md overflow-hidden bg-white">
                <PressZoom scale={1.12} ariaLabel="Zoom product image" className="h-full" disableZoom={isMobileRef}>
                  <img
                    src={galleryImages[activeImageIndex] || selectedColor.image}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center"
                  />
                </PressZoom>
                {product.isNewArrival && (
                  <span className="absolute top-3 left-3 bg-accent-300 text-accent-ink text-[11px] font-bold px-2 py-0.5 shadow-sm rounded">
                    {t(content.pdpNewArrivalBadge, content.pdpNewArrivalBadgeBn)}
                  </span>
                )}
              </div>
            </div>

            {/* Purchase panel */}
            <div className="lg:pt-1">
              <h1 className="text-xl sm:text-2xl font-medium text-neutral-800 leading-snug">{product.name}</h1>

              {reviewCount > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToSection('reviews')}
                  className="mt-2 flex items-center gap-2 text-xs text-neutral-500 hover:text-[#1E9A6C] cursor-pointer"
                >
                  <Stars value={avgRating} size="w-3.5 h-3.5" />
                  <span>({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})</span>
                </button>
              )}

              {/* Price */}
              <div className="flex flex-wrap items-center gap-2.5 mt-3 pb-4 border-b border-neutral-200">
                <span className="text-2xl font-semibold text-[#1E9A6C]">{formatPrice(product.price, currency)}</span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-xl text-neutral-400 line-through">
                    {formatPrice(product.originalPrice, currency)}
                  </span>
                )}
                {savePercent ? (
                  <span className="text-[11px] font-bold text-accent-ink bg-accent-300 px-1.5 py-0.5 rounded">
                    Save {savePercent}%
                  </span>
                ) : null}
              </div>

              {/* Colour picker (only when there's a real choice) */}
              {showColors && (
                <div className="mt-4">
                  <p className="text-sm text-neutral-700 mb-2">
                    Color: <span className="text-neutral-500">{selectedColor.name}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((c) => (
                      <button
                        key={c.name}
                        onClick={() => {
                          setSelectedColor(c);
                          setActiveImageIndex(0);
                        }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm transition-colors cursor-pointer ${
                          selectedColor.name === c.name
                            ? 'border-[#1E9A6C] text-[#1E9A6C]'
                            : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-full border" style={{ backgroundColor: c.hex }} />
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Size / weight picker (only when there's a real choice) */}
              {showSizes && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-neutral-700">
                      Size: <span className="text-neutral-500">{selectedSize.size}</span>
                    </p>
                    <button
                      onClick={() => setIsSizeGuideOpen(true)}
                      className="text-xs text-[#1E9A6C] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Size guide
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((s) => (
                      <button
                        key={s.size}
                        disabled={!s.inStock}
                        onClick={() => setSelectedSize(s)}
                        className={`min-w-[52px] px-3 py-1.5 rounded-md text-sm border transition-colors cursor-pointer ${
                          selectedSize.size === s.size
                            ? 'border-[#1E9A6C] text-[#1E9A6C] bg-brand-50'
                            : s.inStock
                            ? 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                            : 'border-neutral-200 text-neutral-300 line-through cursor-not-allowed'
                        }`}
                      >
                        {s.size}
                      </button>
                    ))}
                  </div>
                  {selectedSize.stockCount > 0 && selectedSize.stockCount < 10 && (
                    <p className="text-xs text-amber-600 mt-2">
                      {fillTokens(t(content.pdpLowStock, content.pdpLowStockBn), {
                        count: String(selectedSize.stockCount),
                        size: selectedSize.size,
                      })}
                    </p>
                  )}
                </div>
              )}

              {/* Quantity */}
              <div className="mt-4 flex items-center gap-8">
                <span className="text-sm text-neutral-700">{t(content.pdpQuantity, content.pdpQuantityBn)}</span>
                <div className="flex items-center border border-neutral-300 rounded-md px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-6 h-6 flex items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-12 text-center text-sm text-neutral-900">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="w-6 h-6 flex items-center justify-center rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Action buttons — 2×2 grid. Colours alternate so no two
                  matching buttons sit side by side or stacked:
                  [Buy now: green]      [Add to bag: gold]
                  [Call: green outline] [WhatsApp: WhatsApp green] */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  onClick={handleBuyNow}
                  className="min-h-11 px-2 py-2 leading-tight text-center rounded-md bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-semibold uppercase flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bi en={content.pdpBuyNow} bn={content.pdpBuyNowBn} />
                </button>
                <button
                  onClick={handleAddToCart}
                  className="min-h-11 px-2 py-2 leading-tight text-center rounded-md bg-accent-300 hover:bg-accent-400 text-accent-ink text-xs sm:text-sm font-semibold uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <Bi en={content.pdpAddToBag} bn={content.pdpAddToBagBn} />
                </button>
                <a
                  href={`tel:${storeInfo.phoneRaw}`}
                  className="h-11 rounded-md border border-brand-900 bg-white hover:bg-neutral-100 text-brand-900 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Call for Order
                </a>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 rounded-md border border-[#25D366] bg-white hover:bg-[#EAFBF1] text-[#128C4A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Order on WhatsApp
                </a>
              </div>

              {/* Brand + wishlist */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {product.brand && (
                  <div className="inline-flex items-center gap-2 border border-neutral-300 rounded-md px-3 py-2 text-sm text-neutral-700">
                    Brand: <span className="font-semibold text-neutral-900">{product.brand}</span>
                  </div>
                )}
                <button
                  onClick={() => toggleWishlist(product)}
                  title={t(content.pdpWishlistTitle, content.pdpWishlistTitleBn)}
                  className={`inline-flex items-center gap-2 border rounded-md px-3 py-2 text-sm transition-colors cursor-pointer ${
                    isFav
                      ? 'border-brand-200 bg-brand-50 text-[#1E9A6C]'
                      : 'border-neutral-300 text-neutral-700 hover:text-[#1E9A6C]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-[#1E9A6C]' : ''}`} />
                  {t(content.pdpWishlistTitle, content.pdpWishlistTitleBn)}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky section tabs */}
        <div className="sticky top-0 lg:top-[44px] z-30 mt-6 bg-white rounded-lg shadow-sm p-2 flex gap-2">
          {([
            { id: 'description' as const, label: 'Description' },
            { id: 'reviews' as const, label: `Customer Reviews (${reviewCount})` },
          ]).map((tab) => (
            <button
              key={tab.id}
              onClick={() => scrollToSection(tab.id)}
              className={`px-4 sm:px-5 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-[#1E9A6C] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Description */}
        <section ref={descriptionRef} className="mt-4 bg-white rounded-lg shadow-sm p-5 sm:p-6">
          <h2 className="inline-block text-sm font-semibold text-neutral-900 pb-2 border-b-2 border-[#1E9A6C]">
            Product Details
          </h2>
          <p className="mt-5 text-sm text-neutral-700 leading-7 whitespace-pre-line">{product.description}</p>

          {product.features.length > 0 && (
            <>
              <h3 className="mt-6 text-sm font-bold text-neutral-900">Key Features:</h3>
              <ul className="mt-3 list-disc pl-6 space-y-1.5 text-sm text-neutral-700">
                {product.features.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </>
          )}

          {specs.length > 0 && (
            <>
              <h3 className="mt-6 text-sm font-bold text-neutral-900">Specifications:</h3>
              <dl className="mt-3 max-w-xl text-sm divide-y divide-neutral-100 border border-neutral-200 rounded-md">
                {specs.map(([k, v]) => (
                  <div key={k} className="flex gap-6 px-4 py-2">
                    <dt className="w-32 shrink-0 font-medium text-neutral-800">{k}</dt>
                    <dd className="text-neutral-600">{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>

        {/* Reviews */}
        <section ref={reviewsRef} className="mt-6 bg-white rounded-lg shadow-sm p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Summary */}
            <div>
              <div className="flex items-center gap-3">
                <span className="text-5xl font-semibold text-neutral-900">{avgRating.toFixed(1)}</span>
                <div>
                  <p className="text-xs text-neutral-600">Average Rating</p>
                  <div className="flex items-center gap-1.5">
                    <Stars value={avgRating} size="w-3 h-3" />
                    <span className="text-[11px] text-neutral-400">({reviewCount} Reviews)</span>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-xl font-semibold text-neutral-900">{recommendedPct.toFixed(2)}%</span>
                <span className="text-xs text-neutral-600">
                  Recommended <span className="text-neutral-400">({recommendedCount} of {reviewCount})</span>
                </span>
              </div>
              <div className="mt-5 space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = productReviews.filter((r) => r.rating === star).length;
                  const pct = reviewCount ? Math.round((count / reviewCount) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-3">
                      <Stars value={star} size="w-3 h-3" />
                      <div className="flex-1 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                        <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-9 text-[11px] text-neutral-500 text-right">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Review form */}
            <form onSubmit={handleReviewSubmit} className="lg:col-span-2 space-y-4">
              <h3 className="inline-block text-base font-semibold text-neutral-900 pb-2 border-b-2 border-[#1E9A6C]">
                {t(content.pdpWriteReview, content.pdpWriteReviewBn)}
              </h3>
              <p className="text-xs text-neutral-500">Required fields are marked *</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-neutral-700 mb-1">Your Name *</label>
                  <input
                    type="text"
                    required
                    value={newReviewAuthor}
                    onChange={(e) => setNewReviewAuthor(e.target.value)}
                    placeholder="e.g. Asif Karim"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-700 mb-1">Your City</label>
                  <input
                    type="text"
                    value={newReviewCity}
                    onChange={(e) => setNewReviewCity(e.target.value)}
                    placeholder="e.g. Banani, Dhaka"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-neutral-700 mb-1">Review Title</label>
                <input
                  type="text"
                  value={newReviewTitle}
                  onChange={(e) => setNewReviewTitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-700 mb-1">Write your opinion about the product *</label>
                <textarea
                  required
                  rows={4}
                  value={newReviewComment}
                  onChange={(e) => setNewReviewComment(e.target.value)}
                  placeholder="Write your review here…"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <label className="block text-xs text-neutral-700 mb-1">Your Rating *</label>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewReviewRating(star)}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= newReviewRating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-neutral-800 hover:bg-neutral-900 text-white text-sm font-semibold uppercase rounded cursor-pointer"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>

          {/* Reviews list */}
          <div className="mt-8 pt-6 border-t border-neutral-100 space-y-4">
            {reviewCount > 0 ? (
              productReviews.map((rev) => (
                <div key={rev.id} className="pb-4 border-b border-neutral-100 last:border-b-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-neutral-900">{rev.author}</span>
                      <span className="text-xs text-neutral-400">• {rev.city}</span>
                      {rev.verified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-neutral-400">{rev.date}</span>
                  </div>
                  <Stars value={rev.rating} size="w-3.5 h-3.5" />
                  <h4 className="font-semibold text-sm text-neutral-900">{rev.title}</h4>
                  <p className="text-sm text-neutral-600 leading-relaxed">{rev.comment}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-neutral-500 text-center py-4">
                {t(content.pdpNoReviews, content.pdpNoReviewsBn)}
              </p>
            )}
          </div>
        </section>

        {/* Related products */}
        {relatedProducts.length > 0 && (
          <section className="mt-10">
            <div className="flex items-center justify-between gap-4 pb-3 mb-5 border-b border-neutral-200">
              <h2 className="text-lg font-semibold text-neutral-900">Related Products</h2>
              <button
                onClick={() => navigate('/products')}
                className="flex items-center gap-1 text-sm font-medium text-[#1E9A6C] hover:underline cursor-pointer"
              >
                More Products <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
