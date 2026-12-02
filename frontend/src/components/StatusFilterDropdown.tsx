import { useEffect, useRef, useState } from 'react';
import type { StockStatus } from '../types/product';
import './StatusFilterDropdown.css';

export type ProductStatusFilter = 'all' | StockStatus;

interface StatusFilterDropdownProps {
  outCount: number;
  lowCount: number;
  inStockCount: number;
  totalCount: number;
  activeStatus: ProductStatusFilter;
  onChangeStatus: (next: ProductStatusFilter) => void;
}

const FILTER_OPTIONS: Array<{
  value: ProductStatusFilter;
  menuLabel: string;
  pillLabel: string;
}> = [
  { value: 'all', menuLabel: 'สถานะทั้งหมด', pillLabel: 'สถานะ' },
  { value: 'out', menuLabel: 'หมด', pillLabel: 'หมด' },
  { value: 'low', menuLabel: 'ใกล้หมด', pillLabel: 'ใกล้หมด' },
  { value: 'in_stock', menuLabel: 'มีพอ', pillLabel: 'มีพอ' },
];

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`status-pill__chevron ${rotated ? 'status-pill__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default function StatusFilterDropdown({
  outCount,
  lowCount,
  inStockCount,
  totalCount,
  activeStatus,
  onChangeStatus,
}: StatusFilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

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

  const counts: Record<ProductStatusFilter, number> = {
    all: totalCount,
    out: outCount,
    low: lowCount,
    in_stock: inStockCount,
  };

  const currentOption =
    FILTER_OPTIONS.find((opt) => opt.value === activeStatus) ?? FILTER_OPTIONS[0];

  return (
    <div className="status-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className={`status-pill status-pill--${activeStatus}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span>{currentOption.pillLabel}</span>
        <ChevronDownIcon rotated={isOpen} />
      </button>

      {isOpen && (
        <ul
          className="status-dropdown__menu"
          role="listbox"
          aria-label="เลือกกรองตามสถานะสินค้า"
        >
          {FILTER_OPTIONS.map((option) => {
            const isSelected = activeStatus === option.value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`status-dropdown__item ${
                    isSelected ? 'status-dropdown__item--active' : ''
                  }`}
                  onClick={() => {
                    onChangeStatus(option.value);
                    setIsOpen(false);
                  }}
                >
                  <span className="status-dropdown__item-left">
                    {option.value !== 'all' && (
                      <span
                        className={`status-dropdown__dot status-dropdown__dot--${option.value}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{option.menuLabel}</span>
                  </span>

                  <span className="status-dropdown__item-right">
                    <span className="status-dropdown__count">
                      {counts[option.value]}
                    </span>
                    {isSelected && (
                      <span className="status-dropdown__check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
