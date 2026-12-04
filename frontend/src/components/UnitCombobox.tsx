import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  addUnitToStore,
  analyzeUnitQuery,
  type UnitOption,
} from '../services/unitService';
import './UnitCombobox.css';

interface UnitComboboxProps {
  id?: string;
  value: string;
  units: UnitOption[];
  hasError?: boolean;
  onChange: (nextUnit: string) => void;
  onUnitsChange: (nextUnits: UnitOption[]) => void;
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

export default function UnitCombobox({
  id = 'req-unit',
  value,
  units,
  hasError = false,
  onChange,
  onUnitsChange,
}: UnitComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dismissedSimilarFor, setDismissedSimilarFor] = useState<string | null>(null);
  const [recentlyAddedUnit, setRecentlyAddedUnit] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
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

  const { exactMatch, similarMatch, filteredUnits } = useMemo(
    () => analyzeUnitQuery(units, searchQuery),
    [units, searchQuery],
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

  const handleSelectExisting = (unitName: string) => {
    onChange(unitName);
    setRecentlyAddedUnit(null);
    setSearchQuery('');
    setDismissedSimilarFor(null);
    setIsOpen(false);
  };

  const handleCreateUnit = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const updated = addUnitToStore(units, clean);
    onUnitsChange(updated);
    onChange(clean);
    setRecentlyAddedUnit(clean);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setRecentlyAddedUnit(null);
    }, 4500);
    setSearchQuery('');
    setDismissedSimilarFor(null);
    setIsOpen(false);
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (exactMatch) {
      handleSelectExisting(exactMatch.name);
      return;
    }
    if (showCreateButton) {
      handleCreateUnit(trimmedQuery);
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
        onClick={() => {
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
          {value || 'เลือกหน่วยนับ'}
        </span>
        <ChevronDownIcon rotated={isOpen} />
      </button>

      {isOpen && (
        <div
          className="unit-combo__panel"
          role="region"
          aria-label="ค้นหาหรือเพิ่มหน่วยนับ"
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
              placeholder="ค้นหาหรือพิมพ์หน่วยใหม่..."
              aria-label="ค้นหาหรือพิมพ์หน่วยใหม่"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDismissedSimilarFor(null);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>

          {/* Refined Similar-Unit Suggestion Alert */}
          {showSimilarWarning && similarMatch && (
            <div className="unit-combo__warning" role="alert">
              <div className="unit-combo__warning-row">
                <span className="unit-combo__warning-icon">
                  <AlertCircleIcon />
                </span>
                <p className="unit-combo__warning-text">
                  คล้ายกับหน่วย <strong>&ldquo;{similarMatch.name}&rdquo;</strong> ที่มีอยู่แล้ว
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
                  สร้างหน่วยใหม่
                </button>
              </div>
            </div>
          )}

          {/* Create New Unit Option */}
          {showCreateButton && (
            <button
              type="button"
              className="unit-combo__create-btn"
              onClick={() => handleCreateUnit(trimmedQuery)}
            >
              <PlusIcon />
              <span>เพิ่มหน่วย &ldquo;{trimmedQuery}&rdquo; ลงในรายการ</span>
            </button>
          )}

          {/* Clean Unit Options List (No Usage Count Badges) */}
          {filteredUnits.length > 0 && (
            <ul className="unit-combo__list" role="listbox" aria-label="รายการหน่วยนับ">
              {filteredUnits.map((unit) => {
                const isSelected = value.toLowerCase() === unit.name.toLowerCase();
                return (
                  <li key={unit.name} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={`unit-combo__option ${
                        isSelected ? 'unit-combo__option--selected' : ''
                      }`}
                      onClick={() => handleSelectExisting(unit.name)}
                    >
                      <span className="unit-combo__option-name">{unit.name}</span>
                      {isSelected && (
                        <span className="unit-combo__option-check" aria-hidden="true">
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

      {/* Subtle Added Confirmation Pill */}
      {recentlyAddedUnit && (
        <div className="unit-combo__added-note" role="status">
          <CheckCircleIcon />
          <span>เพิ่มหน่วย &ldquo;{recentlyAddedUnit}&rdquo; ลงในรายการแล้ว</span>
        </div>
      )}
    </div>
  );
}
