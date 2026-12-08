import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../../components/BottomNav';
import UserHeader from '../../components/UserHeader';
import { useAuth } from '../../context/AuthContext';
import {
  fetchMyStockHistory,
  formatShortThaiDate,
  formatThaiDateHeader,
  toDateKey,
} from '../../services/historyService';
import { fetchProducts, filterVisibleProducts } from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  DATE_PRESET_LABELS,
  type DateRangePreset,
  type StockHistoryEntry,
} from '../../types/history';
import { getProductStatus, STATUS_LABELS, type Product } from '../../types/product';
import './UserProductsPage.css';
import './UserHistoryPage.css';

const PRESET_OPTIONS: Exclude<DateRangePreset, 'custom'>[] = [
  'all',
  'today',
  '7d',
  '30d',
];

function CalendarIcon() {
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
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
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
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`date-trigger__chevron ${rotated ? 'date-trigger__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function daysAgoKey(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return toDateKey(date);
}

export default function UserHistoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<StockHistoryEntry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [dateMenuOpen, setDateMenuOpen] = useState(false);

  const dateMenuRef = useRef<HTMLDivElement | null>(null);

  const refreshData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const [logs, prods] = await Promise.all([
        fetchMyStockHistory({ days: 365, limit: 1000 }),
        fetchProducts(),
      ]);
      setEntries(logs);
      setProducts(prods);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData(true);
  }, [refreshData]);

  useRealtimeSync(['logs', 'products'], () => {
    void refreshData(false);
  });

  const headerNotif = useMemo(() => {
    const urgentItems = filterVisibleProducts(products).filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter(
      (item) => getProductStatus(item) === 'out',
    ).length;
    return { urgentItems, outCount };
  }, [products]);

  useEffect(() => {
    if (!dateMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (dateMenuRef.current && !dateMenuRef.current.contains(event.target as Node)) {
        setDateMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDateMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [dateMenuOpen]);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const todayKey = toDateKey(new Date());

    return entries
      .filter((entry) => {
        if (datePreset === 'today' && entry.dateKey !== todayKey) {
          return false;
        }
        if (datePreset === '7d' && entry.dateKey < daysAgoKey(6)) {
          return false;
        }
        if (datePreset === '30d' && entry.dateKey < daysAgoKey(29)) {
          return false;
        }
        if (datePreset === 'custom') {
          if (customStart && entry.dateKey < customStart) return false;
          if (customEnd && entry.dateKey > customEnd) return false;
        }
        if (query) {
          const text = [entry.productName, entry.actionLabel, entry.detailNote ?? '']
            .join(' ')
            .toLowerCase();
          return text.includes(query);
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [entries, datePreset, customStart, customEnd, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, StockHistoryEntry[]>();
    for (const entry of filteredEntries) {
      const list = groups.get(entry.dateKey);
      if (list) {
        list.push(entry);
      } else {
        groups.set(entry.dateKey, [entry]);
      }
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const dateTriggerLabel = useMemo(() => {
    if (datePreset === 'all') return 'เลือกช่วงวันที่';
    if (datePreset === 'custom') {
      if (customStart && customEnd) {
        return `${formatShortThaiDate(customStart)} - ${formatShortThaiDate(customEnd)}`;
      }
      if (customStart) return `ตั้งแต่ ${formatShortThaiDate(customStart)}`;
      if (customEnd) return `ถึง ${formatShortThaiDate(customEnd)}`;
      return 'เลือกช่วงวันที่';
    }
    return DATE_PRESET_LABELS[datePreset];
  }, [datePreset, customStart, customEnd]);

  const handleSelectPreset = (preset: Exclude<DateRangePreset, 'custom'>) => {
    setDatePreset(preset);
    setCustomStart('');
    setCustomEnd('');
    setDraftStart('');
    setDraftEnd('');
    setDateMenuOpen(false);
  };

  const handleApplyCustomRange = () => {
    if (!draftStart && !draftEnd) {
      handleSelectPreset('all');
      return;
    }
    let start = draftStart;
    let end = draftEnd;
    if (start && end && start > end) {
      [start, end] = [end, start];
    }
    setCustomStart(start);
    setCustomEnd(end);
    setDatePreset('custom');
    setDateMenuOpen(false);
  };

  return (
    <div className="user-shell">
      <UserHeader
        urgentItems={headerNotif.urgentItems}
        badgeCount={headerNotif.outCount}
        onSelectNotification={(item) =>
          navigate(
            user?.role === 'user'
              ? '/user/products'
              : `/user/products/${item.id}/status`,
          )
        }
      />

      <div className="user-shell__container">
        <main className="history-page">
          <header className="history-page__heading">
            <h1>ประวัติของฉัน</h1>
            <p>ตรวจสอบรายการเปลี่ยนแปลงที่คุณทำย้อนหลัง</p>
          </header>

          {/* Summary Card */}
          <section className="history-summary-card" aria-label="สรุปจำนวนรายการ">
            <span className="history-summary-card__count">
              {filteredEntries.length}
            </span>
            <span className="history-summary-card__label">รายการที่คุณทำ</span>
          </section>

          {/* Date Range + Search Controls */}
          <section className="history-filters" aria-label="ตัวกรองประวัติ">
            <div className="history-date-group" ref={dateMenuRef}>
              <span className="history-filter-label">ช่วงวันที่</span>
              <button
                type="button"
                className={`date-trigger ${datePreset !== 'all' ? 'date-trigger--active' : ''}`}
                onClick={() => {
                  setDraftStart(customStart);
                  setDraftEnd(customEnd);
                  setDateMenuOpen((prev) => !prev);
                }}
                aria-haspopup="dialog"
                aria-expanded={dateMenuOpen}
              >
                <span className="date-trigger__left">
                  <span className="date-trigger__icon">
                    <CalendarIcon />
                  </span>
                  <span className="date-trigger__text">{dateTriggerLabel}</span>
                </span>
                <ChevronDownIcon rotated={dateMenuOpen} />
              </button>

              {dateMenuOpen && (
                <div className="date-popover" role="dialog" aria-label="เลือกช่วงวันที่">
                  <div className="date-popover__presets">
                    {PRESET_OPTIONS.map((preset) => {
                      const isSelected = datePreset === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          className={`date-popover__preset-btn ${
                            isSelected ? 'date-popover__preset-btn--active' : ''
                          }`}
                          onClick={() => handleSelectPreset(preset)}
                        >
                          <span>{DATE_PRESET_LABELS[preset]}</span>
                          {isSelected && <span>✓</span>}
                        </button>
                      );
                    })}
                  </div>

                  <div className="date-popover__custom">
                    <span className="date-popover__custom-title">กำหนดช่วงวันที่เอง</span>
                    <div className="date-popover__inputs">
                      <label>
                        <span>ตั้งแต่</span>
                        <input
                          type="date"
                          value={draftStart}
                          onChange={(e) => setDraftStart(e.target.value)}
                        />
                      </label>
                      <label>
                        <span>ถึง</span>
                        <input
                          type="date"
                          value={draftEnd}
                          onChange={(e) => setDraftEnd(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="date-popover__actions">
                      <button
                        type="button"
                        className="date-popover__btn date-popover__btn--clear"
                        onClick={() => handleSelectPreset('all')}
                      >
                        ล้างตัวกรอง
                      </button>
                      <button
                        type="button"
                        className="date-popover__btn date-popover__btn--apply"
                        onClick={handleApplyCustomRange}
                      >
                        ใช้งาน
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="history-search-group">
              <div className="history-search-box">
                <input
                  type="search"
                  className="history-search-box__input"
                  placeholder="ค้นหาชื่อสินค้า"
                  aria-label="ค้นหาชื่อสินค้า"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="history-search-box__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="ล้างคำค้นหา"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Date-Grouped History List */}
          <section className="history-groups" aria-label="รายการประวัติย้อนหลัง">
            {isLoading ? (
              <div className="empty-state">
                <p className="empty-state__title">กำลังโหลดประวัติ...</p>
              </div>
            ) : loadError ? (
              <div className="empty-state">
                <p className="empty-state__title">โหลดข้อมูลไม่สำเร็จ</p>
                <p className="empty-state__desc">{loadError}</p>
              </div>
            ) : groupedByDate.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">ไม่พบรายการประวัติ</p>
                <p className="empty-state__desc">
                  ลองปรับช่วงวันที่หรือคำค้นหา หรืออัปเดตสต๊อกที่หน้าสินค้า
                </p>
              </div>
            ) : (
              groupedByDate.map(([dateKey, items]) => (
                <article key={dateKey} className="history-day-card">
                  <h2 className="history-day-card__header">
                    {formatThaiDateHeader(dateKey)} · {items.length} รายการ
                  </h2>

                  <ul className="history-day-card__list">
                    {items.map((item) => {
                      const hasQtyDelta =
                        item.actionType === 'adjust_qty' &&
                        typeof item.previousQuantity === 'number' &&
                        typeof item.newQuantity === 'number';
                      const delta = hasQtyDelta
                        ? (item.newQuantity ?? 0) - (item.previousQuantity ?? 0)
                        : 0;
                      const deltaLabel =
                        delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '0';

                      return (
                        <li key={item.id} className="history-entry">
                          <h3 className="history-entry__name">{item.productName}</h3>

                          {hasQtyDelta && (
                            <>
                              <p className="history-entry__change">
                                <span>
                                  {item.previousQuantity} → {item.newQuantity}{' '}
                                  {item.unit || 'ชิ้น'}
                                </span>
                                <span
                                  className={`history-entry__delta ${
                                    delta > 0
                                      ? 'history-entry__delta--pos'
                                      : delta < 0
                                        ? 'history-entry__delta--neg'
                                        : ''
                                  }`}
                                >
                                  {deltaLabel}
                                </span>
                              </p>
                              <p className="history-entry__remaining">
                                เหลือ {item.newQuantity} {item.unit || 'ชิ้น'}
                              </p>
                            </>
                          )}

                          {item.actionType === 'update_status' &&
                            item.newStatus && (
                              <>
                                <p className="history-entry__change">
                                  {item.previousStatus
                                    ? `${STATUS_LABELS[item.previousStatus]} → ${STATUS_LABELS[item.newStatus]}`
                                    : STATUS_LABELS[item.newStatus]}
                                </p>
                                <p className="history-entry__remaining">
                                  สถานะปัจจุบัน: {STATUS_LABELS[item.newStatus]}
                                </p>
                              </>
                            )}

                          {(item.actionType === 'add_product' ||
                            item.actionType === 'edit_product' ||
                            item.actionType === 'delete_product' ||
                            item.actionType === 'hide_product' ||
                            item.actionType === 'unhide_product') && (
                            <p className="history-entry__remaining">
                              {item.detailNote
                                ? item.detailNote
                                : item.actionType === 'add_product' &&
                                    typeof item.newQuantity === 'number'
                                  ? `ตั้งต้น ${item.newQuantity} ${item.unit || 'ชิ้น'}`
                                  : item.actionType === 'add_product' && item.newStatus
                                    ? `สถานะ ${STATUS_LABELS[item.newStatus]}`
                                    : null}
                            </p>
                          )}

                          <p className="history-entry__meta">
                            {item.timeLabel} · {item.actionLabel}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))
            )}
          </section>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
