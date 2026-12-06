import React from 'react';

interface SectionHeaderProps {
  /** Kept for compatibility with existing callers; not shown. */
  eyebrow?: React.ReactNode;
  /** Kept for compatibility with existing callers; unused. */
  accentDotClass?: string;
  title: string;
  /** Kept for compatibility with existing callers; not shown. */
  subtitle?: string;
  /** Optional right-side slot (e.g. a "View all items" link). */
  action?: React.ReactNode;
  /** Centered big title with no rule (Featured Categories / Top Selling style). */
  centered?: boolean;
}

/**
 * Shared home-page section header.
 *  - default: title on the left with a short brand bar under it, sitting on a
 *    thin full-width rule, and the "View all items" link on the right.
 *  - centered: one big centered title, no rule.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, action, centered = false }) => {
  if (centered) {
    return (
      <h2 className="mb-4 text-center text-xl font-semibold text-neutral-800 sm:mb-6 sm:text-[28px] sm:leading-9">
        {title}
      </h2>
    );
  }

  return (
    <div className="mb-4 flex items-end justify-between gap-3 border-b border-neutral-200 sm:mb-7">
      <div className="relative min-w-0 pb-3">
        <h2 className="truncate text-lg font-bold text-neutral-800 sm:text-xl">{title}</h2>
        <span aria-hidden="true" className="absolute -bottom-0.5 left-0 h-1 w-10 rounded-full bg-brand-500" />
      </div>
      {action && <div className="shrink-0 pb-3">{action}</div>}
    </div>
  );
};
