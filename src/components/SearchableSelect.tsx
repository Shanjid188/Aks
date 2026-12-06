import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SearchableOption {
  value: string;
  label: string;
  /** Secondary text shown at the right (e.g. the Bangla name) — also searchable. */
  hint?: string;
}

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  /** Shown instead of the options while there is nothing to pick from yet. */
  disabledHint?: string;
  disabled?: boolean;
  required?: boolean;
  /**
   * Free-text mode: whatever is typed is kept as the value and the options
   * are only suggestions (used for the postcode).
   */
  allowCustom?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  invalid?: boolean;
}

const normalise = (s: string) => s.toLowerCase().replace(/[\s.\-_]/g, '');

/**
 * Accessible combobox: type to filter, ↑/↓ to move, Enter to pick, Esc to close.
 * Matches anywhere in the label or hint, with prefix matches ranked first.
 */
export const SearchableSelect: React.FC<Props> = ({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabledHint,
  disabled,
  required,
  allowCustom,
  inputMode,
  invalid,
}) => {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  // What the input shows: the live query while typing, otherwise the value.
  const display = open ? query : allowCustom ? value : selected?.label ?? '';

  const filtered = useMemo(() => {
    const q = normalise(query);
    if (!q) return options;
    const scored: [number, SearchableOption][] = [];
    for (const o of options) {
      const label = normalise(o.label);
      const hint = normalise(o.hint ?? '');
      const at = label.indexOf(q);
      if (at === 0) scored.push([0, o]);
      else if (at > 0) scored.push([1, o]);
      else if (hint.includes(q)) scored.push([2, o]);
    }
    return scored.sort((a, b) => a[0] - b[0]).map(([, o]) => o);
  }, [options, query]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Keep the highlighted option in view.
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    setQuery(allowCustom ? value : '');
    const idx = options.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const pick = (o: SearchableOption) => {
    onChange(o.value);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      openList();
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[active]) pick(filtered[active]);
      else setOpen(false);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          inputMode={inputMode}
          disabled={disabled}
          // Native `required` checks the visible text; the value itself is
          // validated by the form on submit as well.
          required={required}
          value={display}
          placeholder={disabled && disabledHint ? disabledHint : placeholder}
          onFocus={openList}
          onClick={() => !open && openList()}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
            if (allowCustom) onChange(e.target.value);
          }}
          onKeyDown={onKeyDown}
          className={`w-full pl-9 pr-9 py-2.5 text-sm border rounded-xl outline-none transition-colors bg-white disabled:bg-neutral-50 disabled:cursor-not-allowed disabled:text-neutral-400 ${
            invalid ? 'border-red-400 bg-red-50/40' : 'border-neutral-300 focus:border-[#1E9A6C]'
          }`}
        />
        <ChevronDown
          className={`w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full max-h-60 overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-neutral-400">
              {allowCustom ? 'No suggestions — your entry will be used' : 'No matches found'}
            </li>
          ) : (
            filtered.map((o, i) => {
              const isSel = o.value === value;
              return (
                <li
                  key={o.value}
                  role="option"
                  aria-selected={isSel}
                  // mousedown (not click) so the input doesn't blur first.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(o);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer ${
                    i === active ? 'bg-brand-50 text-neutral-900' : 'text-neutral-700'
                  }`}
                >
                  <span className="w-4 shrink-0">{isSel && <Check className="w-4 h-4 text-[#1E9A6C]" />}</span>
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="text-xs text-neutral-400 truncate">{o.hint}</span>}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};
