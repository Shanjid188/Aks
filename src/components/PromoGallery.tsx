import React, { useEffect, useState } from 'react';
import { dataLoader } from '../lib/dataLoader';
import { PROMO_GALLERY } from '../data/promos';
import type { PromoGalleryItem } from '../data/promos';
import type { ApiGalleryBanner, ApiPromotion } from '../api';
import { Link } from '../lib/router';
import { SectionHeader } from './SectionHeader';
import { SectionAction } from './SectionAction';
import { useLocalized } from './Localized';
import { SkeletonBlock } from './Skeleton';

/** The gallery holds four tiles: one wide banner, two squares and one
 *  full-height column. Any further promotion is ignored. */
const MAX_TILES = 4;

/** Merchant promotions → gallery tiles. Only rows that carry artwork can
 *  appear, because every tile is pure image. */
function fromPromotions(promotions: ApiPromotion[]): PromoGalleryItem[] {
  return promotions
    .filter((p) => Boolean(p.image))
    .slice(0, MAX_TILES)
    .map((p) => {
      const tile: PromoGalleryItem = {
        id: `promotion-${p.id}`,
        image: p.image as string,
        alt: p.title,
      };
      if (p.link) {
        if (p.link.startsWith('/')) tile.to = p.link;
        else tile.href = p.link;
      }
      return tile;
    });
}

/** Merchant gallery images → tiles. Added from Admin → Gallery Images, where
 *  uploading a picture is the whole job — so there is no title to fall back on
 *  and the alt text stays generic. */
function fromGalleryBanner(b: ApiGalleryBanner): PromoGalleryItem {
  const tile: PromoGalleryItem = {
    id: `gallery-${b.id}`,
    image: b.image,
    alt: 'AKS Mart promotion banner',
  };
  if (b.link) {
    if (b.link.startsWith('/')) tile.to = b.link;
    else tile.href = b.link;
  }
  return tile;
}

/** One artwork tile — plain rounded image. */
const GalleryTile: React.FC<{ item: PromoGalleryItem; className?: string }> = ({ item, className }) => {
  const clickable = Boolean(item.to || item.href);

  const classes = [
    'group relative block overflow-hidden rounded-[10px] bg-neutral-200',
    clickable ? 'cursor-pointer' : 'cursor-default',
    className || '',
  ].join(' ');

  const artwork = (
    <img
      src={item.image}
      alt={item.alt}
      loading="lazy"
      decoding="async"
      className={`absolute inset-0 h-full w-full object-cover object-center ${
        clickable ? 'transition-opacity group-hover:opacity-90' : ''
      }`}
    />
  );

  if (item.to) {
    return (
      <Link to={item.to} ariaLabel={item.alt} className={classes}>
        {artwork}
      </Link>
    );
  }
  if (item.href) {
    return (
      <a href={item.href} target="_blank" rel="noreferrer" aria-label={item.alt} className={classes}>
        {artwork}
      </a>
    );
  }
  return <div className={classes}>{artwork}</div>;
};

/**
 * Promo gallery — the last homepage section, sitting right above the footer.
 *
 * An image-only bento grid (wide banner + two squares beside it + one
 * full-height column) built from the merchant's own images in Admin → Gallery
 * Images, where uploading a picture is the only step. If nothing has been
 * uploaded there, promo artwork from Admin → Storefront → Promotions is used,
 * and failing that the bundled division banners in `PROMO_GALLERY` keep the
 * grid whole — so the section is never half empty.
 *
 * It uses the same plain title row as the other home-page sections.
 */
export const PromoGallery: React.FC = () => {
  const t = useLocalized();
  const [tiles, setTiles] = useState<PromoGalleryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // Source priority — whatever the merchant has set up wins, and the section
    // is never half empty: 1) images added in Admin → Gallery Images, 2) promo
    // rows that carry uploaded artwork, 3) the bundled division banners.
    Promise.all([dataLoader.loadGalleryBanners(), dataLoader.loadPromotions()]).then(([gallery, promotions]) => {
      if (cancelled) return;
      if (gallery) {
        setTiles(gallery.map(fromGalleryBanner));
        setLoading(false);
        return;
      }
      const uploaded = fromPromotions(promotions);
      setTiles(uploaded.length > 0 ? uploaded : PROMO_GALLERY);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Placeholder tiles while the gallery is on its way — the bundled artwork is
  // only used if the API really has nothing.
  if (loading) {
    return (
      <section aria-hidden="true">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-3 sm:gap-4">
              <SkeletonBlock className="aspect-[2048/1365]" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                <SkeletonBlock className="aspect-[16/10] sm:aspect-square" />
                <SkeletonBlock className="hidden aspect-square sm:block" />
              </div>
            </div>
            <SkeletonBlock className="aspect-[4/5] md:aspect-auto" />
          </div>
        </div>
      </section>
    );
  }

  if (tiles.length === 0) return null;
  const shown = tiles.slice(0, MAX_TILES);
  const wide = 'aspect-[16/9] sm:aspect-[5/2]';
  const square = 'aspect-[16/10] sm:aspect-square';

  let grid: React.ReactNode;
  if (shown.length >= 4) {
    grid = (
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3 sm:gap-4">
          <GalleryTile item={shown[0]} className="aspect-[2048/1365]" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <GalleryTile item={shown[1]} className={square} />
            {/* Second square only fits once there is room for two columns. */}
            <GalleryTile item={shown[2]} className={`hidden sm:block ${square}`} />
          </div>
        </div>
        <GalleryTile item={shown[3]} className="aspect-[4/5] md:aspect-auto md:h-full" />
      </div>
    );
  } else if (shown.length === 3) {
    grid = (
      <div className="grid grid-cols-1 gap-3 sm:gap-4">
        <GalleryTile item={shown[0]} className={wide} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <GalleryTile item={shown[1]} className={square} />
          <GalleryTile item={shown[2]} className={square} />
        </div>
      </div>
    );
  } else if (shown.length === 2) {
    grid = (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <GalleryTile item={shown[0]} className={square} />
        <GalleryTile item={shown[1]} className={square} />
      </div>
    );
  } else {
    grid = <GalleryTile item={shown[0]} className={wide} />;
  }

  return (
    <section aria-label={t('Featured collections', 'ফিচার্ড কালেকশন')}>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <SectionHeader
          title={t('Collections', 'কালেকশন')}
          action={<SectionAction to="/products">{t('View all items', 'সব দেখুন')}</SectionAction>}
        />

        {grid}
      </div>
    </section>
  );
};
