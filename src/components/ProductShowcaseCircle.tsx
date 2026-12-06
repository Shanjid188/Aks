import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useSiteContent } from '../context/SiteContentContext';
import { useLocalized } from './Localized';
import { dataLoader } from '../lib/dataLoader';
import { ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { SectionHeader } from './SectionHeader';
import { ProductRail } from './ProductRail';
import type { LucideIcon } from 'lucide-react';
import { SkeletonBlock } from './Skeleton';
import type { Product } from '../types';

/** The showcase holds one hero circle plus four products around it. */
const MAX_PICKS = 10;

const imgOf = (p: Product): string => p.colors?.[0]?.image || p.images?.[0] || '';

/** Trust strip icons — the copy itself is admin-editable (Storefront → Homepage). */
const TRUST_ICONS: { icon: LucideIcon }[] = [{ icon: ShieldCheck }, { icon: Truck }, { icon: RotateCcw }];

/**
 * "Loved by our customers" — a plain row of product cards with a trust strip
 * below. Every item is a real catalog product with full details and navigates to its
 * detail page. The items are the merchant's own picks — product links pasted
 * in Admin → Loved Products — and while none are picked the section chooses
 * its trending / best-selling favourites instead.
 */
export const ProductShowcaseCircle: React.FC = () => {
  const { products, catalogLoading } = useStore();
  const { content } = useSiteContent();
  const t = useLocalized();
  /** The merchant's pasted picks. Empty until the API answers — then the
   *  auto-selection below shows in the meantime. */
  const [picks, setPicks] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    dataLoader.loadLoveBanners().then((entries) => {
      if (cancelled) return;
      const chosen = entries
        .slice(0, MAX_PICKS)
        .map((e) => e.link?.match(/^\/products\/([^/?#]+)/)?.[1])
        .filter((slug): slug is string => Boolean(slug))
        .map((slug) => products.find((p) => p.slug === slug))
        .filter((p): p is Product => Boolean(p) && imgOf(p) !== '');
      setPicks(chosen);
    });
    return () => {
      cancelled = true;
    };
  }, [products]);

  /** Trust-strip copy is admin-editable; the icons and tints stay in code. */
  const trustItems = TRUST_ICONS.map((item, i) => ({
    ...item,
    title: t(
      [content.trust1Title, content.trust2Title, content.trust3Title][i] ?? '',
      [content.trust1TitleBn, content.trust2TitleBn, content.trust3TitleBn][i]
    ),
    sub: t(
      [content.trust1Sub, content.trust2Sub, content.trust3Sub][i] ?? '',
      [content.trust1SubBn, content.trust2SubBn, content.trust3SubBn][i]
    ),
  }));

  const usable = products.filter((p) => imgOf(p) !== '');
  const byScore = [...usable].sort(
    (a, b) =>
      Number(!!b.isTrending) - Number(!!a.isTrending) ||
      Number(!!b.isBestSeller) - Number(!!a.isBestSeller) ||
      (b.rating || 0) - (a.rating || 0) ||
      (b.reviewsCount || 0) - (a.reviewsCount || 0)
  );
  // The merchant's picked products win; otherwise the section picks favourites.
  const picked = picks.length > 0;
  const show = picked ? picks : byScore.slice(0, MAX_PICKS);
  // Placeholder while the catalog loads — bundled products never flash here.
  if (catalogLoading) {
    return (
      <section className="py-6 sm:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SkeletonBlock className="h-[320px]" />
        </div>
      </section>
    );
  }

  if (show.length === 0 || (!picked && show.length < 2)) return null;

  return (
    <section className="py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          title={t('Customer Favourites', 'জনপ্রিয় পণ্য')}
          subtitle={t(content.showcaseSubtitle, content.showcaseSubtitleBn)}
        />

        <ProductRail products={show} />

        {/* Trust points (Admin → Storefront → Homepage) */}
        <div className="mt-8 grid gap-3 rounded-[10px] border border-neutral-200 bg-white p-4 sm:grid-cols-3">
          {trustItems.map(({ icon: Icon, title, sub }) => (
            <div key={title} className="flex items-center gap-3">
              <Icon className="h-6 w-6 shrink-0 text-brand-500" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-neutral-900">{title}</span>
                <span className="block text-xs text-neutral-500">{sub}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
