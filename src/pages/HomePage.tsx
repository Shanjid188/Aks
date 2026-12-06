import React, { Suspense, lazy } from 'react';
import { HeroSlider } from '../components/HeroSlider';
import { SectionSkeleton } from '../components/Skeleton';

/*
 * The hero is the only section in the first download; the rest arrive in
 * parallel right after it, each with a same-sized placeholder so the page never
 * jumps. That is what makes the first paint fast on a slow connection.
 */
const CategoryVisualGrid = lazy(() => import('../components/CategoryVisualGrid').then((m) => ({ default: m.CategoryVisualGrid })));
const BestSellers = lazy(() => import('../components/BestSellers').then((m) => ({ default: m.BestSellers })));
const FeaturedProducts = lazy(() => import('../components/FeaturedProducts').then((m) => ({ default: m.FeaturedProducts })));
const CategoryRail = lazy(() => import('../components/CategoryRail').then((m) => ({ default: m.CategoryRail })));
const CategoryRailsFrom = lazy(() => import('../components/CategoryRail').then((m) => ({ default: m.CategoryRailsFrom })));
const PromoCampaign = lazy(() => import('../components/PromoCampaign').then((m) => ({ default: m.PromoCampaign })));
const NewArrivals = lazy(() => import('../components/NewArrivals').then((m) => ({ default: m.NewArrivals })));
const PromoGallery = lazy(() => import('../components/PromoGallery').then((m) => ({ default: m.PromoGallery })));
const ProductShowcaseCircle = lazy(() => import('../components/ProductShowcaseCircle').then((m) => ({ default: m.ProductShowcaseCircle })));
const JustForYou = lazy(() => import('../components/JustForYou').then((m) => ({ default: m.JustForYou })));
const CustomerReviews = lazy(() => import('../components/CustomerReviews').then((m) => ({ default: m.CustomerReviews })));

/**
 * Storefront home page, laid out like a grocery-style shop:
 * Hero → Featured Categories → Top Selling → Featured → first division row
 * → Offers → second division row → New Arrivals → Promo gallery
 * → remaining division rows → Customer Favourites → Just For You → Reviews.
 * Full catalog browsing lives on /products.
 */
export function HomePage() {
  return (
    <div className="bg-[#F9F8F5] pb-6">
      <HeroSlider />
      <Suspense fallback={<SectionSkeleton count={5} />}>
        <CategoryVisualGrid />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <BestSellers />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <FeaturedProducts />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <CategoryRail index={0} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton count={3} />}>
        <PromoCampaign />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryRail index={1} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <NewArrivals />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <PromoGallery />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryRailsFrom from={2} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton count={2} />}>
        <ProductShowcaseCircle />
      </Suspense>
      <Suspense fallback={null}>
        <JustForYou />
      </Suspense>
      <Suspense fallback={null}>
        <CustomerReviews />
      </Suspense>
    </div>
  );
}
