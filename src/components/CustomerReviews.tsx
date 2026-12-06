import React, { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useLocalized } from './Localized';

/**
 * Customer reviews row: three review cards per view on desktop (one on
 * phones), scroll-snapped, with page dots. Uses the shop's real product
 * reviews, best rated first.
 */
export const CustomerReviews: React.FC = () => {
  const { reviews } = useStore();
  const t = useLocalized();
  const trackRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  const list = [...reviews]
    .filter((r) => r.comment?.trim())
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 9);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      setPages(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05)));
      setPage(Math.round(el.scrollLeft / el.clientWidth));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [list.length]);

  if (list.length === 0) return null;

  return (
    <section className="py-6 sm:py-8" aria-label={t('Customer reviews', 'গ্রাহকের মতামত')}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          ref={trackRef}
          className="-mx-2 flex snap-x snap-mandatory scroll-px-2 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {list.map((r) => (
            <div key={r.id} className="w-full shrink-0 snap-start px-2 sm:w-1/2 lg:w-1/3">
              <figure className="flex h-full flex-col rounded-[10px] border border-neutral-200 bg-white p-5">
                <blockquote className="line-clamp-4 flex-1 text-sm leading-6 text-neutral-600">{r.comment}</blockquote>
                <div className="mt-3 flex gap-0.5" aria-label={`${r.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      aria-hidden="true"
                      className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
                    />
                  ))}
                </div>
                <figcaption className="mt-3 flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-500">
                    {r.author.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-neutral-800">{r.author}</span>
                    {r.city && <span className="block truncate text-xs text-neutral-500">{r.city}</span>}
                  </span>
                </figcaption>
              </figure>
            </div>
          ))}
        </div>

        {pages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Page ${i + 1}`}
                aria-current={i === page}
                onClick={() => trackRef.current?.scrollTo({ left: i * trackRef.current.clientWidth, behavior: 'smooth' })}
                className={`h-2 rounded-full transition-all ${i === page ? 'w-6 bg-brand-500' : 'w-2 bg-neutral-300 hover:bg-neutral-400'}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
