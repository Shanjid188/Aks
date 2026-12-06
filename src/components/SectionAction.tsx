import React from 'react';
import { Link } from '../lib/router';
import { MoveRight } from 'lucide-react';

/**
 * SectionAction — the one "view all" button used by every home-page section.
 *
 * Before this existed each section drew its own right-hand link: three were
 * bare text with an arrow, the divisions rail had a dark pill and the promo
 * gallery had another flavour again, so the page never looked finished. This
 * component is that single source of truth — a dark rounded pill with the arrow
 * sitting in its own bubble, which turns brand-red and lifts on hover.
 *
 * Rendering follows the destination:
 *   `to`      → internal SPA route (spa <Link>)
 *   `href`    → external URL (opens in a new tab)
 *   `onClick` → a real <button> (used when a filter has to be applied first)
 */
interface SectionActionProps {
  children: React.ReactNode;
  /** Internal route, e.g. "/products". */
  to?: string;
  /** External URL — opens in a new tab. */
  href?: string;
  /** Click handler for sections that set filters before navigating. */
  onClick?: () => void;
  /** Accessible label for icon-only / link-style usage. */
  ariaLabel?: string;
  className?: string;
}

/** Plain text link with an arrow, the usual "View all →" of a shop section. */
const pillClass =
  'group inline-flex shrink-0 items-center gap-2 text-xs sm:text-[13px] font-medium uppercase tracking-wide text-brand-500 ' +
  'underline underline-offset-4 hover:text-brand-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 rounded';

const arrowBubble = (
  <MoveRight aria-hidden="true" className="h-4 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
);

export const SectionAction: React.FC<SectionActionProps> = ({
  children,
  to,
  href,
  onClick,
  ariaLabel,
  className,
}) => {
  const classes = className ? `${pillClass} ${className}` : pillClass;
  const inner = (
    <>
      <span className="whitespace-nowrap">{children}</span>
      {arrowBubble}
    </>
  );

  if (to) {
    return (
      <Link to={to} ariaLabel={ariaLabel} className={classes}>
        {inner}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" aria-label={ariaLabel} className={classes}>
        {inner}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel} className={`${classes} cursor-pointer`}>
      {inner}
    </button>
  );
};
