import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import {
  analyzeProductNameQuery,
  type ProductNameCandidate,
} from '../services/productNameMatchService';
import './ProductNameCombobox.css';

export interface ProductNameComboboxProps {
  id?: string;
  value: string;
  candidates: ProductNameCandidate[];
  placeholder?: string;
  hasError?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Visual variant to match ProductFormModal ('highlight') or UserRequestsPage ('outlined') */
  variant?: 'highlight' | 'outlined';
  /** Action label verb for existing product buttons */
  existingActionVerb?: 'edit' | 'use';
  /** Dismiss button label in the similar-product warning alert */
  createNewLabel?: string;
  /** Confirmation text suffix shown after user confirms creating a new name despite similarity */
  confirmedSuffix?: string;
  /** Called when user chooses to use or edit an existing matched product */
  onPickExisting?: (candidate: ProductNameCandidate) => void;
  /** Optional predicate to control which matched candidates can trigger onPickExisting */
  canPickExisting?: (candidate: ProductNameCandidate) => boolean;
  /** When true, clicking a row in the filtered list invokes onPickExisting directly */
  selectListItemDirectly?: boolean;
  onChange: (nextValue: string) => void;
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

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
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
      className={`product-name-combo__chevron ${
        rotated ? 'product-name-combo__chevron--open' : ''
      }`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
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

export default function ProductNameCombobox({
  id = 'product-name',
  value,
  candidates,
  placeholder = 'เช่น น้ำดื่ม 600 มล.',
  hasError = false,
  disabled = false,
  autoFocus = false,
  inputRef,
  variant = 'highlight',
  existingActionVerb = 'edit',
  createNewLabel = 'สร้างสินค้าใหม่',
  confirmedSuffix = 'เป็นสินค้าใหม่',
  onPickExisting,
  canPickExisting,
  selectListItemDirectly = false,
  onChange,
}: ProductNameComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dismissedSimilarFor, setDismissedSimilarFor] = useState<string | null>(
    null,
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = inputRef ?? internalInputRef;

  const trimmedQuery = value.trim();

  // Close panel and reset dismissal when value is cleared externally (e.g. after adding a draft)
  useEffect(() => {
    if (!trimmedQuery) {
      setDismissedSimilarFor(null);
    }
  }, [trimmedQuery]);

  useEffect(() => {
    if (!isOpen) return;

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
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [isOpen]);

  const { exactMatch, similarMatch, filteredItems } = useMemo(
    () => analyzeProductNameQuery(candidates, value),
    [candidates, value],
  );

  const showExactAlert = Boolean(trimmedQuery && exactMatch);
  const showSimilarWarning = Boolean(
    trimmedQuery &&
      !exactMatch &&
      similarMatch &&
      dismissedSimilarFor !== trimmedQuery,
  );
  const showConfirmedNewNote = Boolean(
    trimmedQuery &&
      !exactMatch &&
      similarMatch &&
      dismissedSimilarFor === trimmedQuery,
  );

  const formatExistingActionLabel = (item: ProductNameCandidate) => {
    if (item.source === 'draft') {
      return `แก้ไขรายการ “${item.name}”`;
    }
    if (existingActionVerb === 'use') {
      return `ใช้ “${item.name}”`;
    }
    return `แก้ไข “${item.name}”`;
  };

  const isCandidatePickable = (item: ProductNameCandidate) =>
    Boolean(onPickExisting) && (!canPickExisting || canPickExisting(item));

  const handlePickExisting = (item: ProductNameCandidate) => {
    if (!onPickExisting || !isCandidatePickable(item)) return;
    setIsOpen(false);
    setDismissedSimilarFor(null);
    onPickExisting(item);
  };

  const handleSelectListItem = (item: ProductNameCandidate) => {
    if (selectListItemDirectly && isCandidatePickable(item)) {
      handlePickExisting(item);
      return;
    }
    onChange(item.name);
    setDismissedSimilarFor(null);
    setIsOpen(true);
    window.requestAnimationFrame(() => {
      resolvedInputRef.current?.focus();
    });
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && !isOpen) {
      event.preventDefault();
      setIsOpen(true);
      return;
    }
    if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      if (!showExactAlert && !showSimilarWarning) {
        setIsOpen(false);
      }
    }
  };

  const renderExactAlert = () => {
    if (!showExactAlert || !exactMatch) return null;
    const isDraft = exactMatch.source === 'draft';
    return (
      <div className="product-name-combo__alert product-name-combo__alert--exact" role="alert">
        <div className="product-name-combo__warning-row">
          <span className="product-name-combo__alert-icon">
            <AlertCircleIcon />
          </span>
          <p className="product-name-combo__alert-text">
            {isDraft ? (
              <>
                มีสินค้า <strong>&ldquo;{exactMatch.name}&rdquo;</strong>{' '}
                อยู่ในรายการที่เตรียมเพิ่มแล้ว
              </>
            ) : (
              <>
                มีสินค้า <strong>&ldquo;{exactMatch.name}&rdquo;</strong>{' '}
                อยู่ในระบบแล้ว{exactMatch.isHidden ? ' (ไม่ใช้งาน)' : ''}
              </>
            )}
          </p>
        </div>
        {isCandidatePickable(exactMatch) && (
          <div className="product-name-combo__warning-actions">
            <button
              type="button"
              className="product-name-combo__warning-btn product-name-combo__warning-btn--exact"
              onClick={() => handlePickExisting(exactMatch)}
              disabled={disabled}
            >
              {formatExistingActionLabel(exactMatch)}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderSimilarWarning = () => {
    if (!showSimilarWarning || !similarMatch) return null;
    const isDraft = similarMatch.source === 'draft';
    return (
      <div className="product-name-combo__warning" role="alert">
        <div className="product-name-combo__warning-row">
          <span className="product-name-combo__warning-icon">
            <AlertCircleIcon />
          </span>
          <p className="product-name-combo__warning-text">
            {isDraft ? (
              <>
                คล้ายกับสินค้า <strong>&ldquo;{similarMatch.name}&rdquo;</strong>{' '}
                ในรายการที่เตรียมเพิ่ม
              </>
            ) : (
              <>
                คล้ายกับสินค้า <strong>&ldquo;{similarMatch.name}&rdquo;</strong>{' '}
                ที่มีอยู่แล้ว{similarMatch.isHidden ? ' (ไม่ใช้งาน)' : ''}
              </>
            )}
          </p>
        </div>
        <div className="product-name-combo__warning-actions">
          {isCandidatePickable(similarMatch) && (
            <button
              type="button"
              className="product-name-combo__warning-btn product-name-combo__warning-btn--use"
              onClick={() => handlePickExisting(similarMatch)}
              disabled={disabled}
            >
              {formatExistingActionLabel(similarMatch)}
            </button>
          )}
          <button
            type="button"
            className="product-name-combo__warning-btn product-name-combo__warning-btn--new"
            onClick={() => {
              setDismissedSimilarFor(trimmedQuery);
              setIsOpen(false);
            }}
            disabled={disabled}
          >
            {createNewLabel}
          </button>
        </div>
      </div>
    );
  };

  const showFloatingAlerts = !isOpen && (showExactAlert || showSimilarWarning);

  return (
    <div className="product-name-combo" ref={rootRef}>
      <div
        className={`product-name-combo__card ${
          isOpen ? 'product-name-combo__card--open' : ''
        }`}
      >
        {/* Search / Name Input */}
        <div className="product-name-combo__search">
          <span className="product-name-combo__search-icon">
            <SearchIcon />
          </span>
          <input
            ref={resolvedInputRef}
            id={id}
            type="text"
            autoComplete="off"
            className={`product-name-combo__input product-name-combo__input--${variant} ${
              hasError || showExactAlert ? 'product-name-combo__input--error' : ''
            } ${isOpen ? 'product-name-combo__input--open' : ''}`}
            placeholder={placeholder}
            value={value}
            onClick={() => {
              if (!disabled) setIsOpen(true);
            }}
            onChange={(e) => {
              onChange(e.target.value);
              setDismissedSimilarFor(null);
              if (!disabled) setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            aria-invalid={hasError || showExactAlert}
            aria-expanded={isOpen}
            aria-autocomplete="list"
            disabled={disabled}
            autoFocus={autoFocus}
          />
          <div className="product-name-combo__end-actions">
            {value.length > 0 && !disabled && (
              <button
                type="button"
                className="product-name-combo__clear-btn"
                onClick={() => {
                  onChange('');
                  setDismissedSimilarFor(null);
                  setIsOpen(true);
                  resolvedInputRef.current?.focus();
                }}
                aria-label="ล้างชื่อสินค้า"
                title="ล้างข้อความ"
              >
                ✕
              </button>
            )}
            <button
              type="button"
              className="product-name-combo__toggle-btn"
              onClick={() => {
                if (disabled) return;
                setIsOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    window.requestAnimationFrame(() => {
                      resolvedInputRef.current?.focus();
                    });
                  }
                  return next;
                });
              }}
              aria-label={isOpen ? 'ซ่อนรายการสินค้าที่มีอยู่' : 'ดูรายการสินค้าที่มีอยู่'}
              aria-expanded={isOpen}
              disabled={disabled}
              tabIndex={-1}
            >
              <ChevronDownIcon rotated={isOpen} />
            </button>
          </div>
        </div>

        {/* Open Panel Content: Duplicate / Similar Alerts + Filtered Existing Products */}
        {isOpen && (
          <div
            className="product-name-combo__panel-body"
            role="region"
            aria-label="ตรวจสอบชื่อสินค้าซ้ำและรายการที่มีอยู่"
          >
            {renderExactAlert()}
            {renderSimilarWarning()}

            {filteredItems.length > 0 ? (
              <>
                {!trimmedQuery && (
                  <div className="product-name-combo__list-caption">
                    สินค้าที่มีอยู่ในระบบ ({filteredItems.length} รายการ)
                  </div>
                )}
                <ul
                  className="product-name-combo__list"
                  role="listbox"
                  aria-label="รายการสินค้าที่คล้ายหรือมีอยู่แล้ว"
                >
                  {filteredItems.map((item) => {
                    const isExact = exactMatch?.id === item.id;
                    const isSimilar = similarMatch?.id === item.id;
                    return (
                      <li
                        key={`${item.source}-${item.id}`}
                        role="option"
                        aria-selected={isExact}
                      >
                        <button
                          type="button"
                          className={`product-name-combo__option ${
                            isExact
                              ? 'product-name-combo__option--exact'
                              : isSimilar
                                ? 'product-name-combo__option--similar'
                                : ''
                          }`}
                          onClick={() => handleSelectListItem(item)}
                          disabled={disabled}
                        >
                          <span className="product-name-combo__option-main">
                            <span className="product-name-combo__option-name">
                              {item.name}
                            </span>
                            {item.badge && (
                              <span
                                className={`product-name-combo__option-badge ${
                                  item.source === 'draft'
                                    ? 'product-name-combo__option-badge--draft'
                                    : 'product-name-combo__option-badge--hidden'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </span>
                          {item.subtitle && (
                            <span className="product-name-combo__option-meta">
                              {item.subtitle}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : trimmedQuery ? (
              <div className="product-name-combo__clear-note" role="status">
                <CheckCircleIcon />
                <span>
                  ไม่พบสินค้าชื่อซ้ำ — สามารถใช้ชื่อ &ldquo;{trimmedQuery}&rdquo; ได้
                </span>
              </div>
            ) : (
              <div className="product-name-combo__empty-note">
                ยังไม่มีรายการสินค้าในระบบ
              </div>
            )}
          </div>
        )}
      </div>

      {/* Keep unresolved duplicate/similar alerts visible even if panel is collapsed */}
      {showFloatingAlerts && (
        <div className="product-name-combo__outside-alerts">
          {renderExactAlert()}
          {renderSimilarWarning()}
        </div>
      )}

      {/* Subtle Green Confirmed New Name Pill (matches UnitCombobox added note) */}
      {showConfirmedNewNote && (
        <div className="product-name-combo__confirmed-note" role="status">
          <CheckCircleIcon />
          <span>
            ยืนยันใช้ชื่อ &ldquo;{trimmedQuery}&rdquo;
            {confirmedSuffix ? ` ${confirmedSuffix}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
