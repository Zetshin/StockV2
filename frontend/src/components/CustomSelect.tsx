import { useEffect, useRef, useState } from 'react';
import './CustomSelect.css';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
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
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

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

    const estimatedHeight = Math.min(220, options.length * 42 + 16);
    const spaceBelow = lowerBound - rect.bottom - 10;
    const spaceAbove = rect.top - upperBound - 10;

    setOpenUpward(spaceBelow < estimatedHeight && spaceAbove > spaceBelow);
  };

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      computePlacement();
    }
    setOpen((prev) => !prev);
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
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="custom-select__value">{selectedOption?.label ?? ''}</span>
        <ChevronIcon rotated={open} />
      </button>

      {open && (
        <ul
          className={`custom-select__menu ${
            openUpward ? 'custom-select__menu--top' : 'custom-select__menu--bottom'
          }`}
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`custom-select__option ${
                    isSelected ? 'custom-select__option--active' : ''
                  }`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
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
  );
}
