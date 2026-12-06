import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '../lib/router';
import { SectionHeader } from './SectionHeader';
import { useLocalized } from './Localized';
import { useStore } from '../context/StoreContext';
import { SkeletonBlock } from './Skeleton';

/**
 * "Featured Categories": a centered title over one row of white square tiles
 * (image inside, name underneath). The row scrolls sideways with round arrow
 * buttons when it is wider than the page, and sits centered when it is not.
 */
export const CategoryVisualGrid: React.FC = () => {
  const { categories, catalogLoading } = useStore();
  const t = useLocalized();
  const trackRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setOverflow(el.scrollWidth > el.clientWidth + 2);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [categories.length, catalogLoading]);

  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  if (!catalogLoading && categories.length === 0) return null;

  const arrow =
    'absolute top-[50px] z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-brand-500 text-white shadow-md transition-colors hover:bg-brand-600 sm:top-[71px]';

  return (
    <section className="pt-4 pb-4 sm:pt-6 sm:pb-6">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader centered title={t('Featured Categories', 'ক্যাটাগরি')} />

        <div className="relative">
          {overflow && (
            <button type="button" aria-label={t('Previous', 'আগের')} onClick={() => scrollBy(-1)} className={`${arrow} -left-1 sm:-left-3 lg:-left-9`}>
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <div
            ref={trackRef}
            className="flex justify-center-safe overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {catalogLoading
              ? [0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex w-[126px] shrink-0 justify-center sm:w-[168px]"><SkeletonBlock className="h-[100px] w-[100px] rounded-2xl sm:h-[142px] sm:w-[142px]" /></div>
                ))
              : categories.map((d) => (
                  <Link
                    key={d.slug}
                    to={`/category/${d.slug}`}
                    ariaLabel={`Shop ${d.name}`}
                    className="group flex w-[126px] shrink-0 flex-col items-center px-1 text-center sm:w-[168px]"
                  >
                    <span className="block h-[100px] w-[100px] overflow-hidden rounded-2xl bg-white sm:h-[142px] sm:w-[142px]">
                      <img
                        src={d.gridImage || d.image || ''}
                        alt={d.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-center"
                      />
                    </span>
                    <span className="mt-2.5 line-clamp-2 text-[15px] leading-5 text-neutral-800 group-hover:text-brand-500 sm:text-base">
                      {d.name}
                    </span>
                  </Link>
                ))}
          </div>

          {overflow && (
            <button type="button" aria-label={t('Next', 'পরের')} onClick={() => scrollBy(1)} className={`${arrow} -right-1 sm:-right-3 lg:-right-9`}>
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
