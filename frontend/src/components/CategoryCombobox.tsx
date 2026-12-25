import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  addCategoryToStore,
  analyzeCategoryQuery,
  isBuiltInCategory,
  removeCategoryFromStore,
  restoreCategoryToStore,
  type CategoryOption,
} from '../services/categoryService';
import './UnitCombobox.css';

interface CategoryComboboxProps {
  id?: string;
  value: string;
  categories: CategoryOption[];
  hasError?: boolean;
  disabled?: boolean;
  onChange: (nextCategoryLabel: string) => void;
  onCategoriesChange: (nextCategories: CategoryOption[]) => void;
}

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`unit-combo__chevron ${rotated ? 'unit-combo__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function AlertCircleIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function CheckCircleIcon() {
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
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export default function CategoryCombobox({
  id = 'product-category',
  value,
  categories,
  hasError = false,
  disabled = false,
  onChange,
  onCategoriesChange,
}: CategoryComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dismissedSimilarFor, setDismissedSimilarFor] = useState<string | null>(null);
  const [recentlyAddedCategory, setRecentlyAddedCategory] = useState<string | null>(null);
  const [recentlyRemovedCategory, setRecentlyRemovedCategory] =
    useState<CategoryOption | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addedTimerRef = useRef<number | null>(null);
  const removedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
      if (removedTimerRef.current !== null) {
        window.clearTimeout(removedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
  }, [disabled, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
      panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 10);

    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [isOpen]);

  const trimmedQuery = searchQuery.trim();

  const { exactMatch, similarMatch, filteredUnits: filteredCategories } = useMemo(
    () => analyzeCategoryQuery(categories, searchQuery),
    [categories, searchQuery],
  );

  const showSimilarWarning = Boolean(
    trimmedQuery &&
      !exactMatch &&
      similarMatch &&
      dismissedSimilarFor !== trimmedQuery,
  );

  const showCreateButton = Boolean(
    trimmedQuery && !exactMatch && !showSimilarWarning,
  );

  const handleSelectExisting = (categoryName: string) => {
    onChange(categoryName);
    setRecentlyAddedCategory(null);
    setSearchQuery('');
    setDismissedSimilarFor(null);
    setIsOpen(false);
  };

  const handleCreateCategory = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const updated = addCategoryToStore(categories, clean);
    onCategoriesChange(updated);
    onChange(clean);
    setRecentlyRemovedCategory(null);
    setRecentlyAddedCategory(clean);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setRecentlyAddedCategory(null);
    }, 4500);
    setSearchQuery('');
    setDismissedSimilarFor(null);
    setIsOpen(false);
  };

  const handleRemoveCategory = (cat: CategoryOption) => {
    if (isBuiltInCategory(cat.name)) return;
    const updated = removeCategoryFromStore(categories, cat.name);
    onCategoriesChange(updated);
    if (value.trim().toLowerCase() === cat.name.trim().toLowerCase()) {
      onChange('');
    }
    setRecentlyAddedCategory(null);
    setRecentlyRemovedCategory(cat);
    if (removedTimerRef.current !== null) {
      window.clearTimeout(removedTimerRef.current);
    }
    removedTimerRef.current = window.setTimeout(() => {
      setRecentlyRemovedCategory(null);
    }, 6000);
  };

  const handleUndoRemove = () => {
    if (!recentlyRemovedCategory) return;
    const restored = restoreCategoryToStore(categories, recentlyRemovedCategory);
    onCategoriesChange(restored);
    setRecentlyRemovedCategory(null);
    if (removedTimerRef.current !== null) {
      window.clearTimeout(removedTimerRef.current);
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (exactMatch) {
      handleSelectExisting(exactMatch.name);
      return;
    }
    if (showCreateButton) {
      handleCreateCategory(trimmedQuery);
    }
  };

  return (
    <div className="unit-combo" ref={rootRef}>
      <button
        id={id}
        type="button"
        className={`unit-combo__trigger ${isOpen ? 'unit-combo__trigger--open' : ''} ${
          hasError ? 'unit-combo__trigger--error' : ''
        }`}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setIsOpen((prev) => {
            const next = !prev;
            if (next) {
              setSearchQuery('');
              setDismissedSimilarFor(null);
            }
            return next;
          });
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span
          className={`unit-combo__value ${
            !value ? 'unit-combo__value--placeholder' : ''
          }`}
        >
          {value || 'เลือกประเภทสินค้า'}
        </span>
        <ChevronDownIcon rotated={isOpen} />
      </button>

      {isOpen && (
        <div
          ref={panelRef}
          className="unit-combo__panel"
          role="region"
          aria-label="ค้นหาหรือเพิ่มประเภทสินค้า"
        >
          {/* Search Input */}
          <div className="unit-combo__search">
            <span className="unit-combo__search-icon">
              <SearchIcon />
            </span>
            <input
              ref={searchInputRef}
              type="text"
              className="unit-combo__search-input"
              placeholder="ค้นหาหรือพิมพ์ประเภทสินค้าใหม่..."
              aria-label="ค้นหาหรือพิมพ์ประเภทสินค้าใหม่"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDismissedSimilarFor(null);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {/* Similar Category Warning */}
          {showSimilarWarning && similarMatch && (
            <div className="unit-combo__warning" role="alert">
              <div className="unit-combo__warning-row">
                <span className="unit-combo__warning-icon">
                  <AlertCircleIcon />
                </span>
                <p className="unit-combo__warning-text">
                  คล้ายกับประเภท <strong>&ldquo;{similarMatch.name}&rdquo;</strong> ที่มีอยู่แล้ว
                </p>
              </div>
              <div className="unit-combo__warning-actions">
                <button
                  type="button"
                  className="unit-combo__warning-btn unit-combo__warning-btn--use"
                  onClick={() => handleSelectExisting(similarMatch.name)}
                >
                  ใช้ &ldquo;{similarMatch.name}&rdquo;
                </button>
                <button
                  type="button"
                  className="unit-combo__warning-btn unit-combo__warning-btn--new"
                  onClick={() => setDismissedSimilarFor(trimmedQuery)}
                >
                  สร้างประเภทใหม่
                </button>
              </div>
            </div>
          )}

          {/* Create New Category Option */}
          {showCreateButton && (
            <button
              type="button"
              className="unit-combo__create-btn"
              onClick={() => handleCreateCategory(trimmedQuery)}
            >
              <PlusIcon />
              <span>เพิ่มประเภท &ldquo;{trimmedQuery}&rdquo; ลงในรายการ</span>
            </button>
          )}

          {/* Category Options List */}
          {filteredCategories.length > 0 && (
            <ul className="unit-combo__list" role="listbox" aria-label="รายการประเภทสินค้า">
              {filteredCategories.map((cat) => {
                const isSelected = value.toLowerCase() === cat.name.toLowerCase();
                const canDelete = !isBuiltInCategory(cat.name);
                return (
                  <li
                    key={cat.name}
                    role="option"
                    aria-selected={isSelected}
                    className="unit-combo__option-row"
                  >
                    <button
                      type="button"
                      className={`unit-combo__option ${
                        isSelected ? 'unit-combo__option--selected' : ''
                      }`}
                      onClick={() => handleSelectExisting(cat.name)}
                    >
                      <span className="unit-combo__option-name">{cat.name}</span>
                      {isSelected && (
                        <span className="unit-combo__option-check" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className="unit-combo__delete-btn"
                        aria-label={`ลบประเภท ${cat.name}`}
                        title="ลบประเภทนี้"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleRemoveCategory(cat);
                        }}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Subtle Added Confirmation Pill */}
      {recentlyAddedCategory && (
        <div className="unit-combo__added-note" role="status">
          <CheckCircleIcon />
          <span>เพิ่มประเภท &ldquo;{recentlyAddedCategory}&rdquo; ลงในรายการแล้ว</span>
        </div>
      )}

      {/* Subtle Removed Confirmation Pill with Undo */}
      {recentlyRemovedCategory && (
        <div className="unit-combo__removed-note" role="status">
          <span>ลบประเภท &ldquo;{recentlyRemovedCategory.name}&rdquo; ออกจากรายการแล้ว</span>
          <button
            type="button"
            className="unit-combo__undo-btn"
            onClick={handleUndoRemove}
          >
            เลิกทำ
          </button>
        </div>
      )}
    </div>
  );
}
