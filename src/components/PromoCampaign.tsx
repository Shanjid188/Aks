import React, { useEffect, useState } from 'react';
import { dataLoader } from '../lib/dataLoader';
import { Coupon } from '../types';
import { useStore } from '../context/StoreContext';
import { Tag, Truck, Gift, Copy, Check, ArrowRight } from 'lucide-react';
import { useLocalized } from './Localized';
import { Link, navigate } from '../lib/router';
import type { ApiOfferBanner } from '../api';

/** The offers section shows one wide banner plus a row of tiles under it. */
const MAX_OFFER_TILES = 4;

/** One uploaded offer image — rounded, ringed, slow zoom on hover. */
const OfferArtTile: React.FC<{ tile: ApiOfferBanner; className: string }> = ({ tile, className }) => {
  const alt = 'AKS Mart offer';
  const classes = [
    'group relative block overflow-hidden rounded-[10px] bg-neutral-100',
    tile.link ? 'cursor-pointer' : 'cursor-default',
    className,
  ].join(' ');

  const artwork = (
    <img
      src={tile.image}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="absolute inset-0 h-full w-full object-cover object-center"
    />
  );

  if (tile.link && tile.link.startsWith('/')) {
    return (
      <Link to={tile.link} ariaLabel={alt} className={classes}>
        {artwork}
      </Link>
    );
  }
  if (tile.link) {
    return (
      <a href={tile.link} target="_blank" rel="noreferrer" className={classes}>
        {artwork}
      </a>
    );
  }
  return <div className={classes}>{artwork}</div>;
};

/** Offers uploaded as artwork — the first one is the wide banner, the rest fill
 *  the row beneath it. No copy is drawn over the merchant's image. */
const OfferArtwork: React.FC<{ tiles: ApiOfferBanner[] }> = ({ tiles }) => {
  const [hero, ...row] = tiles;
  return (
    <div className="space-y-3 sm:space-y-4">
      <OfferArtTile tile={hero} className="aspect-[16/9] sm:aspect-[2/1]" />
      {row.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {row.map((tile) => (
            <OfferArtTile key={tile.id} tile={tile} className="aspect-[4/3]" />
          ))}
        </div>
      )}
    </div>
  );
};

/** Human value label from real coupon data — "15%", "৳600", "FREE". */
const valueLabel = (c: Coupon) => {
  if (c.discountType === 'percent' && c.value >= 100) return 'FREE';
  return c.discountType === 'fixed' ? `৳${c.value.toLocaleString()}` : `${c.value}%`;
};
const valueSuffix = (c: Coupon) => {
  if (c.discountType === 'percent' && c.value >= 100) return 'DELIVERY';
  return 'OFF';
};
const minSpendLabel = (c: Coupon) =>
  c.minSpend > 0 ? `Min. spend ৳${c.minSpend.toLocaleString()}` : 'No minimum spend';
const couponIcon = (c: Coupon) => {
  if (c.discountType === 'percent' && c.value >= 100) return <Truck className="w-5 h-5" />;
  if (c.discountType === 'fixed') return <Gift className="w-5 h-5" />;
  return <Tag className="w-5 h-5" />;
};

export const PromoCampaign: React.FC = () => {
  const { addToast } = useStore();
  const t = useLocalized();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  // DB-driven offers (Admin → Coupons) plus merchant offer artwork (Admin →
  // Offer Images). dataLoader falls back to the bundled coupon list when the
  // API is unreachable, so the section never goes blank.
  const [offers, setOffers] = useState<Coupon[] | null>(null);
  const [artwork, setArtwork] = useState<ApiOfferBanner[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([dataLoader.loadCoupons(), dataLoader.loadOfferBanners()]).then(([list, images]) => {
      if (cancelled) return;
      setOffers(list);
      setArtwork(images);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing to advertise yet — hide the section instead of flashing placeholders.
  if (offers === null || artwork === null) return null;
  // Merchant offer artwork (Admin → Offer Images) is shown above the coupon
  // tickets. It used to *replace* them entirely, which meant a coupon the
  // merchant had uploaded artwork for was never rendered at all whenever any
  // banner existed — the upload appeared to be ignored. The banners are the
  // decoration and the coupons are the actual offer, so both are shown.
  const tiles = artwork.slice(0, MAX_OFFER_TILES);
  const useArtwork = tiles.length > 0;
  // A coupon carrying its own artwork is not satisfied by the generic banners,
  // so those tickets always keep a place in the layout.
  const illustratedOffers = offers.filter((c) => Boolean(c.image));
  const plainOffers = offers.filter((c) => !c.image);
  // Only fall back to the plain offers when no coupon has artwork of its own.
  const ticketOffers = illustratedOffers.length > 0 ? offers : plainOffers;
  if (!useArtwork && offers.length === 0) return null;

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      /* clipboard unavailable — the code stays visible on the ticket */
    }
    setCopiedCode(code);
    addToast({
      type: 'success',
      title: 'Code copied!',
      message: `Apply ${code} in your shopping bag at checkout.`,
    });
    window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 2000);
  };

  return (
    <section className="py-6 sm:py-8" aria-label="Active offers">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-[14px] border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-brand-50 p-3 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-500 text-white sm:h-10 sm:w-10">
              <Gift className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <h2 className="truncate text-lg font-bold text-neutral-800 sm:text-2xl">{t('Exclusive Offers', 'বিশেষ অফার')}</h2>
          </div>
          <Link
            to="/products"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-brand-500 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-600 sm:px-4 sm:text-sm"
          >
            {t('View all', 'সব দেখুন')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Merchant offer artwork (Admin → Offer Images), above the coupons. */}
        {useArtwork && <OfferArtwork tiles={tiles} />}

        {/* Coupons (Admin → Coupons) — one plain card each, with a copyable code. */}
        {ticketOffers.length > 0 && (
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 ${useArtwork ? 'mt-4' : ''}`}>
            {ticketOffers.map((c) => (
              <div
                key={c.code}
                onClick={() => navigate('/products')}
                className="relative flex cursor-pointer flex-col overflow-hidden rounded-[10px] border border-neutral-200 bg-white transition-shadow hover:shadow-md"
              >
                <span className="absolute right-0 top-0 z-10 shadow-sm rounded-bl-[10px] bg-accent-300 px-2.5 py-1 text-[11px] font-bold text-accent-ink">
                  {t('Save', 'সেভ')} {valueLabel(c)}
                </span>
                {c.image && (
                  <div className="h-32 shrink-0 overflow-hidden bg-white sm:h-40">
                    <img src={c.image} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="flex flex-1 items-center gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-brand-50 text-brand-500">
                    {couponIcon(c)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-neutral-900">
                      {valueLabel(c)} {valueSuffix(c)}
                    </p>
                    <p className="line-clamp-2 text-sm text-neutral-600">{c.description}</p>
                    <p className="mt-0.5 text-xs text-neutral-400">{minSpendLabel(c)}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-dashed border-neutral-200 px-4 py-3">
                  <span className="rounded border border-dashed border-neutral-300 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-neutral-800">
                    {c.code}
                  </span>
                  <button
                    type="button"
                    aria-label={`Copy coupon code ${c.code}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void copyCode(c.code);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-brand-500 px-3 py-1.5 text-xs font-semibold text-brand-500 transition-colors hover:bg-brand-50"
                  >
                    {copiedCode === c.code ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy code
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        </div>
      </div>
    </section>
  );
};
