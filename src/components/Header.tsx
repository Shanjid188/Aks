import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { useSiteContent } from '../context/SiteContentContext';
import { formatPrice } from '../utils/format';
import { CategoryType } from '../types';
import Logo from './Logo';
import {
  Search,
  ShoppingBag,
  Heart,
  RotateCcw,
  SlidersHorizontal,
  Menu,
  X,
  ChevronDown,
  Clock,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DEFAULT_ANNOUNCEMENTS } from '../data/promos';
import type { Announcement } from '../data/promos';
import { dataLoader } from '../lib/dataLoader';
import { Bi } from './Bi';
import { Link, navigate } from '../lib/router';
import { useLanguage } from '../context/LanguageContext';
import { useLocalized } from './Localized';
import { trackSearch } from '../lib/tracking';


export const Header: React.FC = () => {
  const { content, trendingSearches } = useSiteContent();
  const {
    cart,
    wishlist,
    cartSubtotal,
    currency,
    setCurrency,
    setIsCartDrawerOpen,
    setIsWishlistDrawerOpen,
    setIsSizeGuideOpen,
    filters,
    setFilters,
    products,
    categories,
    subcategoriesFor,
    openQuickView,
    setActiveProductPage,
    // Mobile bottom bar ↔ header bridge (shared Menu drawer + search focus).
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    mobileSearchFocusNonce,
  } = useStore();

  const { language, setLanguage } = useLanguage();
  // Header copy follows the shopper's language (Admin → Storefront → Homepage).
  const t = useLocalized();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeMegaMenu, setActiveMegaMenu] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  // Search boxes the bottom bar's Search tab can hand focus to. Which one is
  // on screen depends on the breakpoint: the compact bar lives below md, the
  // full search box from md up (the bottom bar itself stops at lg).
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);

  // Announcements scroll continuously — DB-driven; hardcoded strings remain as offline fallback.
  const [announcements, setAnnouncements] = useState<Announcement[]>(DEFAULT_ANNOUNCEMENTS);

  // Load active announcements from the API (falls back to the bundled strings).
  useEffect(() => {
    let cancelled = false;
    dataLoader.loadAnnouncements().then((loaded) => {
      if (!cancelled && loaded.length > 0) setAnnouncements(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Click outside to close search dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Bottom bar → Search tab: the header sits above the fold, so scroll back to
  // the top first, then focus whichever search box is actually visible at this
  // width. `preventScroll` keeps the focus from fighting the smooth scroll.
  // The nonce starts at 0 and only ever increases, so every tap re-runs this.
  useEffect(() => {
    if (mobileSearchFocusNonce === 0) return undefined;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const timer = window.setTimeout(() => {
      const compact = mobileSearchRef.current;
      const target = compact && compact.offsetParent !== null ? compact : desktopSearchRef.current;
      target?.focus({ preventScroll: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [mobileSearchFocusNonce]);

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Filtered search results
  const searchResults = searchQuery.trim()
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.subcategory.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
        )
        .slice(0, 5)
    : [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      trackSearch(searchQuery);
      setFilters((prev) => ({
        ...prev,
        searchQuery: searchQuery.trim(),
        category: 'all',
        subcategory: 'All',
      }));
      setIsSearchFocused(false);
      setIsMobileMenuOpen(false);
      navigate('/products');
    }
  };

  const handleSelectCategory = (cat: CategoryType, sub = 'All') => {
    setActiveProductPage(null);
    setFilters((prev) => ({
      ...prev,
      category: cat,
      subcategory: sub,
      searchQuery: '',
      brand: [],
    }));
    setActiveMegaMenu(null);
    setIsMobileMenuOpen(false);
    navigate('/products');
  };

  const handleSelectBrand = (brandName: string) => {
    setActiveProductPage(null);
    setFilters((prev) => ({
      ...prev,
      category: 'all',
      subcategory: 'All',
      brand: [brandName],
      searchQuery: '',
    }));
    setActiveMegaMenu(null);
    setIsMobileMenuOpen(false);
    navigate('/products');
  };

  return (
    <>
      <header className="bg-white">
        {/* Top announcement bar — one short, static line (Admin → Announcements). */}
        {announcements[0] && (
          <div className="bg-brand-900 px-4 py-1.5 text-center text-xs text-neutral-100">
            <p className="mx-auto max-w-7xl truncate">
              {language === 'bn' && announcements[0].textBn ? announcements[0].textBn : announcements[0].text}
            </p>
          </div>
        )}

        {/* Main Brand Bar (logo + search + actions) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
          <div className="flex items-center justify-between gap-4">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            {/* AKS Mart brand mark → home. Simple lockup: logo tile, title-case
                wordmark with "Mart" in the brand colour, and a quiet tagline. */}
            <Link
              to="/"
              onClick={() => {
                setActiveProductPage(null);
                setFilters((prev) => ({ ...prev, category: 'all', subcategory: 'All', searchQuery: '', brand: [] }));
              }}
              className="flex items-center gap-2.5 sm:gap-3 cursor-pointer select-none"
            >
              <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-[10px] shadow-sm ring-1 ring-black/5">
                <Logo className="h-full w-full bg-white object-cover" />
              </span>
              {/* Wordmark shows at every width so phones still see the shop name. */}
            <div className="flex min-w-0 flex-col justify-center">
              <span className="truncate text-[17px] font-bold leading-none tracking-[-0.01em] text-neutral-900 sm:text-[19px]">
                AKS <span className="text-brand-500">Mart</span>
              </span>
              <span className="mt-1.5 hidden text-[11px] font-medium leading-none text-neutral-500 md:block">
                One mart. Many choices.
              </span>
            </div>
            </Link>

            {/* Smart Live Search Bar */}
            <div ref={searchRef} className="relative flex-1 max-w-2xl hidden md:block">
              <form onSubmit={handleSearchSubmit} className="relative">
                <input
                  ref={desktopSearchRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  placeholder={t(content.headerSearchPlaceholder, content.headerSearchPlaceholderBn)}
                  className="w-full h-11 pl-4 pr-28 bg-white text-sm text-neutral-900 placeholder:text-neutral-500 rounded-lg border-2 border-brand-500 shadow-sm focus:ring-4 focus:ring-brand-500/15 transition-shadow outline-none leading-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-[4.5rem] top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 text-xs p-1 leading-none"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search"
                  className="absolute right-0 top-0 flex h-full w-16 items-center justify-center rounded-r-lg bg-brand-500 text-white hover:bg-brand-600 transition-colors"
                >
                  <Search className="w-5 h-5" />
                </button>
              </form>

              {/* Autocomplete dropdown */}
              <AnimatePresence>
                {isSearchFocused && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-neutral-100 p-4 z-50 overflow-hidden"
                  >
                    {searchQuery.trim() ? (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Matching products ({searchResults.length})
                          </span>
                          <button
                            onClick={handleSearchSubmit}
                            className="text-xs font-semibold text-[#1E9A6C] hover:underline flex items-center gap-1"
                          >
                            View all matches <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        {searchResults.length > 0 ? (
                          <div className="divide-y divide-neutral-100">
                            {searchResults.map((product) => (
                              <div
                                key={product.id}
                                onClick={() => {
                                  openQuickView(product);
                                  setIsSearchFocused(false);
                                }}
                                className="py-2.5 px-2 rounded-lg hover:bg-neutral-50 flex items-center gap-3 cursor-pointer transition-colors"
                              >
                                <img
                                  src={product.colors[0]?.image || product.images[0]}
                                  alt={product.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 object-cover rounded-lg border border-neutral-200 shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                                    {product.brand}
                                  </p>
                                  <p className="text-sm font-semibold text-neutral-900 truncate">
                                    {product.name}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs font-bold text-[#1E9A6C]">
                                      {formatPrice(product.price, currency)}
                                    </span>
                                    {product.originalPrice && (
                                      <span className="text-[11px] text-neutral-400 line-through">
                                        {formatPrice(product.originalPrice, currency)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-6 text-center text-neutral-500 text-sm">
                            No exact products found for "{searchQuery}". Try exploring our collections!
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="mb-3">
                          <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            {t(content.headerTrendingLabel, content.headerTrendingLabelBn)}
                          </span>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {trendingSearches.map((kw) => (
                              <button
                                key={kw}
                                onClick={() => {
                                  setSearchQuery(kw);
                                  trackSearch(kw);
                                  setFilters((prev) => ({ ...prev, searchQuery: kw, category: 'all', subcategory: 'All' }));
                                  setIsSearchFocused(false);
                                }}
                                className="text-xs bg-neutral-100 hover:bg-[#1E9A6C]/10 hover:text-[#1E9A6C] text-neutral-700 px-3 py-1.5 rounded-full font-medium transition-colors"
                              >
                                {kw}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="border-t border-neutral-100 pt-3 flex items-center justify-between text-xs text-neutral-500">
                          <span className="flex items-center gap-1 text-emerald-700 font-medium">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            Quality checked products from every AKS Mart division
                          </span>
                          <button
                            onClick={() => {
                              setIsSizeGuideOpen(true);
                              setIsSearchFocused(false);
                            }}
                            className="text-[#1E9A6C] font-semibold hover:underline"
                          >
                            Size Chart &amp; Fit Guide
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Action Icons (Track, Currency, Language, Wishlist, Cart) */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Track Order — sits left of the wishlist */}
              <Link
                to="/track-order"
                className="hidden sm:flex flex-col items-center gap-0.5 p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                ariaLabel={t(content.headerQuickTrack, content.headerQuickTrackBn)}
              >
                <Clock className="w-5 h-5" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {t(content.headerQuickTrack, content.headerQuickTrackBn)}
                </span>
              </Link>

              {/* Currency toggle */}
              <button
                onClick={() => setCurrency(currency === 'BDT' ? 'USD' : 'BDT')}
                className="flex flex-col items-center gap-0.5 p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Toggle currency"
              >
                <span className="text-sm font-black leading-none">{currency === 'BDT' ? '৳' : '$'}</span>
                <span className="text-[10px] font-semibold leading-none">{currency}</span>
              </button>

              {/* Language toggle */}
              <button
                onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
                className="flex flex-col items-center gap-0.5 p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Toggle language"
              >
                <span className="text-sm font-black leading-none">{language === 'en' ? 'EN' : 'বাং'}</span>
                <span className="text-[10px] font-semibold leading-none">
                  {language === 'en' ? 'বাংলা' : 'English'}
                </span>
              </button>

              <span className="w-px h-8 bg-neutral-200 mx-1 hidden sm:block" />

              {/* Wishlist */}
              <button
                onClick={() => setIsWishlistDrawerOpen(true)}
                className="relative p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Wishlist"
                aria-label={`Open wishlist${wishlist.length > 0 ? `, ${wishlist.length} saved` : ''}`}
              >
                <span className="flex flex-col items-center gap-0.5">
                  <Heart className="w-5 h-5" />
                  <span className="text-[10px] font-semibold leading-none">Wishlist</span>
                </span>
                {wishlist.length > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-accent-300 text-accent-ink rounded-full text-[10px] font-bold flex items-center justify-center animate-scale">
                    {wishlist.length}
                  </span>
                )}
              </button>

              {/* Cart Drawer Trigger — desktop only: below lg the sticky bottom
                  bar's Cart tab owns this, so the mobile top bar stays clean. */}
              <button
                data-header-cart=""
                onClick={() => setIsCartDrawerOpen(true)}
                aria-label={`Open shopping bag${totalCartCount > 0 ? `, ${totalCartCount} item${totalCartCount === 1 ? '' : 's'}` : ''}`}
                className="relative hidden lg:flex flex-col items-center gap-0.5 p-2.5 rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-5 h-5" />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {t('Cart', 'কার্ট')} · {formatPrice(cartSubtotal, currency)}
                </span>
                {totalCartCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-accent-300 text-accent-ink rounded-full text-[10px] font-bold flex items-center justify-center">
                    {totalCartCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Search input */}
          <div className="mt-2 md:hidden">
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                ref={mobileSearchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(content.headerSearchPlaceholderMobile, content.headerSearchPlaceholderMobileBn)}
                className="w-full h-11 pl-4 pr-14 bg-white text-sm rounded-lg border-2 border-brand-500 shadow-sm outline-none focus:ring-4 focus:ring-brand-500/15"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-0 top-0 flex h-full w-12 items-center justify-center rounded-r-lg bg-brand-500 text-white"
              >
                <Search className="w-5 h-5" />
              </button>
            </form>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-4 shadow-lg overflow-y-auto max-h-[80vh]"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleSelectCategory('all', 'All')}
                  className="text-left font-bold text-sm py-2 px-3 rounded-lg bg-neutral-100 text-neutral-900"
                >
                  {t(content.headerAllDepartments, content.headerAllDepartmentsBn)}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => handleSelectCategory(cat.slug, 'All')}
                    className="text-left font-bold text-sm py-2 px-3 rounded-lg hover:bg-neutral-100 text-neutral-900"
                  >
                    {cat.name}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, onSaleOnly: true }));
                    setIsMobileMenuOpen(false);
                  }}
                  className="text-left font-bold text-sm py-2 px-3 rounded-lg bg-brand-50 text-[#1E9A6C]"
                >
                  {t(content.headerSaleChipShort, content.headerSaleChipShortBn)}
                </button>
              </div>

              <div className="border-t border-neutral-100 pt-3">
                <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">
                  {t(content.headerMobileShopBy, content.headerMobileShopByBn)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleSelectBrand(cat.brand)}
                      className="text-xs font-medium bg-neutral-100 hover:bg-[#1E9A6C] hover:text-white px-2.5 py-1 rounded-full text-neutral-800 transition-colors"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-neutral-100 pt-3 flex flex-col gap-2 text-xs font-semibold text-neutral-700">
                <button
                  onClick={() => {
                    navigate('/track-order');
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 py-2"
                >
                  <Clock className="w-4 h-4 text-neutral-500" />
                  Track My Order
                </button>
                <button
                  onClick={() => {
                    setIsSizeGuideOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 py-2"
                >
                  <SlidersHorizontal className="w-4 h-4 text-neutral-500" />
                  Product &amp; Fit Guides
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Category bar — solid green band under the white logo/search row, so the
          two read as separate layers; the only sticky part of the header. */}
      <nav className="sticky top-0 z-40 bg-brand-600 shadow-md hidden lg:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ul className="flex items-center gap-0.5 whitespace-nowrap text-[13px] font-semibold text-white/90 xl:gap-1 xl:text-sm">
            <li>
              <button
                onClick={() => handleSelectCategory('all', 'All')}
                className={`px-2.5 xl:px-3.5 py-2 transition-colors cursor-pointer hover:bg-white/10 hover:text-white ${
                  filters.category === 'all' && filters.subcategory === 'All'
                    ? 'bg-white/15 text-white shadow-[inset_0_-3px_0_var(--color-accent-300)]'
                    : ''
                }`}
              >
                {t(content.headerAllDepartments, content.headerAllDepartmentsBn)}
              </button>
            </li>

            {/* Division categories — fully API-driven (Admin → Categories) */}
            {categories.map((cat) => {
              const subs = subcategoriesFor(cat.slug).slice(0, 8);
              const active = filters.category === cat.slug;
              return (
                <li
                  key={cat.id}
                  className="relative"
                  onMouseEnter={() => setActiveMegaMenu(cat.slug)}
                  onMouseLeave={() => setActiveMegaMenu(null)}
                >
                  <button
                    onClick={() => handleSelectCategory(cat.slug, 'All')}
                    className={`px-2.5 xl:px-3.5 py-2 transition-colors flex items-center gap-1 cursor-pointer hover:bg-white/10 hover:text-white ${
                      active || activeMegaMenu === cat.slug ? 'bg-white/15 text-white' : ''
                    } ${active ? 'shadow-[inset_0_-3px_0_var(--color-accent-300)]' : ''}`}
                  >
                    {cat.name}
                    {subs.length > 0 && <ChevronDown className="w-3.5 h-3.5 opacity-70" />}
                  </button>

                  {/* Simple dropdown: just the subcategories */}
                  <AnimatePresence>
                    {activeMegaMenu === cat.slug && subs.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 top-full min-w-52 bg-white rounded-xl shadow-lg border border-neutral-100 py-2 z-50"
                      >
                        {subs.map((sub) => (
                          <button
                            key={sub.id}
                            onClick={() => handleSelectCategory(cat.slug, sub.name)}
                            className="block w-full text-left px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 hover:text-brand-500 cursor-pointer"
                          >
                            {sub.name}
                          </button>
                        ))}
                        <button
                          onClick={() => handleSelectCategory(cat.slug, 'All')}
                          className="mt-1 flex w-full items-center gap-1 border-t border-neutral-100 px-4 pt-2.5 pb-1 text-xs font-bold text-brand-500 cursor-pointer"
                        >
                          {t(content.headerShopPrefix, content.headerShopPrefixBn)} {cat.name} <ArrowRight className="w-3 h-3" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}

            {/* Sale */}
            <li className="ml-auto">
              <button
                onClick={() => {
                  setActiveProductPage(null);
                  setFilters((prev) => ({
                    ...prev,
                    category: 'all',
                    subcategory: 'All',
                    onSaleOnly: true,
                    brand: [],
                    searchQuery: '',
                  }));
                  navigate('/products');
                }}
                className="my-1 rounded-md bg-accent-300 px-3 py-1 text-[13px] xl:px-3.5 xl:text-sm font-bold text-accent-ink shadow-sm hover:bg-accent-400 transition-colors cursor-pointer"
              >
                {t(content.headerSaleChip, content.headerSaleChipBn)}
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </>
  );
};
