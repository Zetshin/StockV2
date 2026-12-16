import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import './CustomSelect.css';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  searchText?: string;
  isPlaceholder?: boolean;
}

interface CustomSelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: CustomSelectOption<T>[];
  onChange: (nextValue: T) => void;
  ariaLabel?: string;
  variant?: 'soft' | 'outlined' | 'card';
  hasError?: boolean;
  disabled?: boolean;
  preferredPlacement?: 'auto' | 'top' | 'bottom';
  searchable?: boolean;
  searchPlaceholder?: string;
  emptySearchText?: string;
}

function ChevronIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      className={`custom-select__chevron ${
        rotated ? 'custom-select__chevron--open' : ''
      }`}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

export default function CustomSelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'soft',
  hasError = false,
  disabled = false,
  preferredPlacement = 'auto',
  searchable = false,
  searchPlaceholder = 'พิมพ์ค้นหา...',
  emptySearchText = 'ไม่พบรายการที่ค้นหา',
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shouldScrollHighlightedRef = useRef(false);

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  const filteredOptions = useMemo(() => {
    if (!searchable) return options;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return options;
    return options.filter((opt) => {
      if (opt.isPlaceholder) return false;
      const target = (opt.searchText ?? opt.label).toLowerCase();
      return target.includes(query);
    });
  }, [searchable, options, searchQuery]);

  useEffect(() => {
    if (!open) return;

    const focusTimer = searchable
      ? window.setTimeout(() => {
          const input = searchInputRef.current;
          if (input) {
            input.focus();
            const len = input.value.length;
            input.setSelectionRange(len, len);
          }
        }, 10)
      : null;

    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearchQuery('');
        setHighlightedIndex(-1);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setOpen(false);
        setSearchQuery('');
        setHighlightedIndex(-1);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      if (focusTimer !== null) {
        window.clearTimeout(focusTimer);
      }
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, searchable]);

  useEffect(() => {
    if (!open || !searchable) return;
    if (filteredOptions.length === 0) {
      setHighlightedIndex(-1);
      return;
    }
    if (searchQuery.trim()) {
      setHighlightedIndex(0);
    } else {
      const selectedIdx = filteredOptions.findIndex((opt) => opt.value === value);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
    }
  }, [open, searchable, searchQuery, filteredOptions, value]);

  useEffect(() => {
    if (!open || highlightedIndex < 0 || !shouldScrollHighlightedRef.current) return;
    shouldScrollHighlightedRef.current = false;
    const listEl = listRef.current;
    const optionEl = optionRefs.current[highlightedIndex];
    if (!listEl || !optionEl) return;
    const optTop = optionEl.offsetTop;
    const optBottom = optTop + optionEl.offsetHeight;
    if (optTop < listEl.scrollTop) {
      listEl.scrollTop = optTop;
    } else if (optBottom > listEl.scrollTop + listEl.clientHeight) {
      listEl.scrollTop = optBottom - listEl.clientHeight;
    }
  }, [open, highlightedIndex]);

  const computePlacement = () => {
    if (preferredPlacement === 'top') {
      setOpenUpward(true);
      return;
    }
    if (preferredPlacement === 'bottom') {
      setOpenUpward(false);
      return;
    }
    const triggerEl = triggerRef.current;
    if (!triggerEl) {
      setOpenUpward(false);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const scrollParent = findScrollParent(triggerEl);
    const parentRect = scrollParent?.getBoundingClientRect();

    const lowerBound = parentRect
      ? Math.min(window.innerHeight, parentRect.bottom)
      : window.innerHeight;
    const upperBound = parentRect ? Math.max(0, parentRect.top) : 0;

    const searchExtra = searchable ? 54 : 0;
    const estimatedHeight =
      Math.min(220, options.length * 42 + 16) + searchExtra;
    const spaceBelow = lowerBound - rect.bottom - 10;
    const spaceAbove = rect.top - upperBound - 10;

    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  };

  const handleSelectOption = (nextValue: T) => {
    onChange(nextValue);
    setOpen(false);
    setSearchQuery('');
    setHighlightedIndex(-1);
  };

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      computePlacement();
      setSearchQuery('');
      setOpen(true);
    } else {
      setOpen(false);
      setSearchQuery('');
      setHighlightedIndex(-1);
    }
  };

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled || !searchable || open) return;
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      computePlacement();
      setSearchQuery(event.key);
      setOpen(true);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      computePlacement();
      setSearchQuery('');
      setOpen(true);
    }
  };

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollHighlightedRef.current = true;
      setHighlightedIndex((prev) =>
        prev < filteredOptions.length - 1 ? prev + 1 : 0,
      );
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredOptions.length === 0) return;
      shouldScrollHighlightedRef.current = true;
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredOptions.length - 1,
      );
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (filteredOptions.length === 0) return;
      const target =
        filteredOptions[highlightedIndex] ?? filteredOptions[0];
      if (target) {
        handleSelectOption(target.value);
        triggerRef.current?.focus();
      }
    }
  };

  return (
    <div
      className={`custom-select custom-select--${variant} ${
        open ? 'custom-select--open' : ''
      }`}
      ref={rootRef}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`custom-select__trigger ${
          open ? 'custom-select__trigger--open' : ''
        } ${hasError ? 'custom-select__trigger--error' : ''}`}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="custom-select__value">{selectedOption?.label ?? ''}</span>
        <ChevronIcon rotated={open} />
      </button>

      {open && (
        <div
          className={`custom-select__menu ${
            openUpward ? 'custom-select__menu--top' : 'custom-select__menu--bottom'
          } ${searchable ? 'custom-select__menu--searchable' : ''}`}
        >
          {searchable && (
            <div className="custom-select__search">
              <span className="custom-select__search-icon">
                <SearchIcon />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                className="custom-select__search-input"
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="custom-select__search-clear"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="ล้างคำค้นหา"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div className="custom-select__empty" role="status">
              {searchQuery.trim()
                ? `${emptySearchText} "${searchQuery.trim()}"`
                : emptySearchText}
            </div>
          ) : (
            <ul
              ref={listRef}
              className="custom-select__list"
              role="listbox"
              aria-label={ariaLabel}
            >
              {filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = searchable && idx === highlightedIndex;
                return (
                  <li key={opt.value} role="option" aria-selected={isSelected}>
                    <button
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      className={`custom-select__option ${
                        isSelected ? 'custom-select__option--active' : ''
                      } ${isHighlighted ? 'custom-select__option--highlighted' : ''}`}
                      onMouseEnter={() => {
                        if (searchable) setHighlightedIndex(idx);
                      }}
                      onClick={() => handleSelectOption(opt.value)}
                    >
                      <span className="custom-select__option-label">{opt.label}</span>
                      {isSelected && (
                        <span className="custom-select__check" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
