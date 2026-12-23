import { useEffect, useRef, useState } from 'react';
import { getProductStatus, type Product, type StockStatus } from '../types/product';
import './ProductToolbarControls.css';

export type ProductSortOption =
  | 'status'
  | 'qty_asc'
  | 'qty_desc'
  | 'name_asc'
  | 'updated_desc';

export type ProductViewMode = 'card' | 'compact';

const VIEW_MODE_STORAGE_KEY = 'siamit_product_view_mode_v1';

const STATUS_SORT_WEIGHT: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  in_stock: 2,
};

export const PRODUCT_SORT_OPTIONS: Array<{
  value: ProductSortOption;
  label: string;
  shortLabel: string;
}> = [
  { value: 'status', label: 'สถานะ (หมดก่อน)', shortLabel: 'เรียง' },
  { value: 'qty_asc', label: 'คงเหลือน้อย → มาก', shortLabel: 'น้อย→มาก' },
  { value: 'qty_desc', label: 'คงเหลือมาก → น้อย', shortLabel: 'มาก→น้อย' },
  { value: 'name_asc', label: 'ชื่อสินค้า ก–ฮ', shortLabel: 'ก–ฮ' },
  { value: 'updated_desc', label: 'อัปเดตล่าสุด', shortLabel: 'ล่าสุด' },
];

export function loadSavedProductViewMode(): ProductViewMode {
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return raw === 'compact' ? 'compact' : 'card';
  } catch {
    return 'card';
  }
}

export function saveProductViewMode(mode: ProductViewMode): void {
  try {
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function getEffectiveQuantityScore(product: Product): number {
  if (product.trackingType === 'quantity') {
    return product.quantity;
  }
  const st = getProductStatus(product);
  if (st === 'out') return -1;
  if (st === 'low') return 0.5;
  return Number.MAX_SAFE_INTEGER;
}

export function sortProducts(
  items: Product[],
  sortBy: ProductSortOption,
): Product[] {
  const list = [...items];

  list.sort((a, b) => {
    if (sortBy === 'name_asc') {
      return a.name.localeCompare(b.name, 'th');
    }

    if (sortBy === 'updated_desc') {
      const timeA = Date.parse(a.updatedAt) || 0;
      const timeB = Date.parse(b.updatedAt) || 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.name.localeCompare(b.name, 'th');
    }

    if (sortBy === 'qty_asc') {
      const qa = getEffectiveQuantityScore(a);
      const qb = getEffectiveQuantityScore(b);
      if (qa !== qb) return qa - qb;
      return a.name.localeCompare(b.name, 'th');
    }

    if (sortBy === 'qty_desc') {
      const qa = getEffectiveQuantityScore(a);
      const qb = getEffectiveQuantityScore(b);
      if (qa !== qb) return qb - qa;
      return a.name.localeCompare(b.name, 'th');
    }

    // Default: 'status' (out -> low -> in_stock, tie-break by Thai name)
    const statusDiff =
      STATUS_SORT_WEIGHT[getProductStatus(a)] - STATUS_SORT_WEIGHT[getProductStatus(b)];
    if (statusDiff !== 0) return statusDiff;
    return a.name.localeCompare(b.name, 'th');
  });

  return list;
}

function SortIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3 16 4 4 4-4" />
      <path d="M7 20V4" />
      <path d="M11 4h10" />
      <path d="M11 8h7" />
      <path d="M11 12h4" />
    </svg>
  );
}

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`sort-pill__chevron ${rotated ? 'sort-pill__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CardViewIcon() {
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
      <rect x="3" y="4" width="18" height="7" rx="2" />
      <rect x="3" y="13" width="18" height="7" rx="2" />
    </svg>
  );
}

function CompactViewIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

interface ProductSortDropdownProps {
  value: ProductSortOption;
  onChange: (next: ProductSortOption) => void;
}

export function ProductSortDropdown({ value, onChange }: ProductSortDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuAlign, setMenuAlign] = useState<'left' | 'right'>('left');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && dropdownRef.current) {
        const rect = dropdownRef.current.getBoundingClientRect();
        const menuWidth = 216;
        const overflowsRight = rect.left + menuWidth > window.innerWidth - 16;
        const fitsFromRight = rect.right - menuWidth >= 16;
        setMenuAlign(overflowsRight && fitsFromRight ? 'right' : 'left');
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const current =
    PRODUCT_SORT_OPTIONS.find((opt) => opt.value === value) ?? PRODUCT_SORT_OPTIONS[0];
  const isCustomSort = value !== 'status';

  return (
    <div className="sort-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className={`sort-pill ${isCustomSort ? 'sort-pill--active' : ''}`}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`เรียงลำดับสินค้า: ${current.label}`}
        title={`เรียงตาม: ${current.label}`}
      >
        <SortIcon />
        <span>{current.shortLabel}</span>
        <ChevronDownIcon rotated={isOpen} />
      </button>

      {isOpen && (
        <ul
          className={`sort-dropdown__menu sort-dropdown__menu--${menuAlign}`}
          role="listbox"
          aria-label="เลือกวิธีเรียงลำดับสินค้า"
        >
          {PRODUCT_SORT_OPTIONS.map((option) => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`sort-dropdown__item ${
                    isSelected ? 'sort-dropdown__item--active' : ''
                  }`}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                >
                  <span>{option.label}</span>
                  {isSelected && (
                    <span className="sort-dropdown__check" aria-hidden="true">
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

interface ProductViewToggleProps {
  mode: ProductViewMode;
  onChange: (next: ProductViewMode) => void;
}

export function ProductViewToggle({ mode, onChange }: ProductViewToggleProps) {
  return (
    <div
      className="view-mode-toggle"
      role="group"
      aria-label="สลับมุมมองรายการสินค้า"
    >
      <button
        type="button"
        className={`view-mode-toggle__btn ${
          mode === 'card' ? 'view-mode-toggle__btn--active' : ''
        }`}
        aria-pressed={mode === 'card'}
        aria-label="มุมมองการ์ดปกติ"
        title="มุมมองการ์ดปกติ"
        onClick={() => onChange('card')}
      >
        <CardViewIcon />
        <span className="view-mode-toggle__label">การ์ด</span>
      </button>
      <button
        type="button"
        className={`view-mode-toggle__btn ${
          mode === 'compact' ? 'view-mode-toggle__btn--active' : ''
        }`}
        aria-pressed={mode === 'compact'}
        aria-label="มุมมองกระชับ"
        title="มุมมองกระชับ (เห็นรายการได้มากขึ้น)"
        onClick={() => onChange('compact')}
      >
        <CompactViewIcon />
        <span className="view-mode-toggle__label">กระชับ</span>
      </button>
    </div>
  );
}
