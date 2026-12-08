import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../../components/BottomNav';
import UserHeader from '../../components/UserHeader';
import { useAuth } from '../../context/AuthContext';
import {
  formatShortThaiDate,
  formatThaiDateHeader,
  loadStockHistory,
  toDateKey,
} from '../../services/historyService';
import { filterVisibleProducts, loadProducts } from '../../services/productService';
import {
  DATE_PRESET_LABELS,
  type DateRangePreset,
  type HistoryActionType,
  type StockHistoryEntry,
} from '../../types/history';
import { getProductStatus, STATUS_LABELS, type StockStatus } from '../../types/product';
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

function ClockIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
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
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </svg>
  );
}

function HistoryListIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

type CardTone = 'pos' | 'neg' | 'warn' | 'info' | 'muted';

function getEntryTone(entry: StockHistoryEntry, delta: number, hasQtyDelta: boolean): CardTone {
  if (entry.actionType === 'adjust_qty' && hasQtyDelta) {
    if (delta > 0) return 'pos';
    if (delta < 0) return 'neg';
    return 'info';
  }
  if (entry.actionType === 'update_status') {
    if (entry.newStatus === 'out') return 'neg';
    if (entry.newStatus === 'low') return 'warn';
    if (entry.newStatus === 'in_stock') return 'pos';
    return 'info';
  }
  if (entry.actionType === 'add_product') return 'pos';
  if (entry.actionType === 'delete_product') return 'neg';
  if (entry.actionType === 'hide_product') return 'muted';
  return 'info';
}

function getActionBadgeTone(actionType: HistoryActionType): string {
  switch (actionType) {
    case 'adjust_qty':
      return 'history-action-badge--blue';
    case 'update_status':
      return 'history-action-badge--amber';
    case 'add_product':
      return 'history-action-badge--green';
    case 'edit_product':
    case 'unhide_product':
      return 'history-action-badge--indigo';
    case 'hide_product':
      return 'history-action-badge--muted';
    case 'delete_product':
      return 'history-action-badge--red';
    default:
      return 'history-action-badge--blue';
  }
}

function StatusPill({ status, muted = false }: { status: StockStatus; muted?: boolean }) {
  return (
    <span
      className={`history-status-pill history-status-pill--${status} ${
        muted ? 'history-status-pill--muted' : ''
      }`}
    >
      <span className="history-status-pill__dot" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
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
  const [entries] = useState<StockHistoryEntry[]>(() => loadStockHistory());
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [dateMenuOpen, setDateMenuOpen] = useState(false);

  const dateMenuRef = useRef<HTMLDivElement | null>(null);

  const headerNotif = useMemo(() => {
    const products = filterVisibleProducts(loadProducts());
    const urgentItems = products.filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter(
      (item) => getProductStatus(item) === 'out',
    ).length;
    return { urgentItems, outCount };
  }, []);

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

  const summaryStats = useMemo(() => {
    let adjustCount = 0;
    let statusCount = 0;
    let otherCount = 0;
    for (const entry of filteredEntries) {
      if (entry.actionType === 'adjust_qty') adjustCount += 1;
      else if (entry.actionType === 'update_status') statusCount += 1;
      else otherCount += 1;
    }
    return { adjustCount, statusCount, otherCount };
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
            <div className="history-summary-card__main">
              <span className="history-summary-card__icon" aria-hidden="true">
                <HistoryListIcon />
              </span>
              <div className="history-summary-card__text">
                <div className="history-summary-card__count-row">
                  <span className="history-summary-card__count">
                    {filteredEntries.length}
                  </span>
                  <span className="history-summary-card__label">รายการที่คุณทำ</span>
                </div>
                <span className="history-summary-card__sub">
                  ช่วงแสดงผล: {datePreset === 'all' ? 'ทั้งหมด' : dateTriggerLabel}
                </span>
              </div>
            </div>

            {filteredEntries.length > 0 && (
              <div className="history-summary-card__chips" aria-label="แยกตามประเภทการทำรายการ">
                {summaryStats.adjustCount > 0 && (
                  <span className="history-summary-chip history-summary-chip--blue">
                    ปรับยอด <strong>{summaryStats.adjustCount}</strong>
                  </span>
                )}
                {summaryStats.statusCount > 0 && (
                  <span className="history-summary-chip history-summary-chip--amber">
                    เปลี่ยนสถานะ <strong>{summaryStats.statusCount}</strong>
                  </span>
                )}
                {summaryStats.otherCount > 0 && (
                  <span className="history-summary-chip history-summary-chip--green">
                    จัดการสินค้า <strong>{summaryStats.otherCount}</strong>
                  </span>
                )}
              </div>
            )}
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
                <span className="history-search-box__icon" aria-hidden="true">
                  <SearchIcon />
                </span>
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
            {groupedByDate.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">ไม่พบรายการประวัติ</p>
                <p className="empty-state__desc">
                  ลองปรับช่วงวันที่หรือคำค้นหา หรืออัปเดตสต๊อกที่หน้าสินค้า
                </p>
              </div>
            ) : (
              groupedByDate.map(([dateKey, items]) => (
                <section key={dateKey} className="history-day-group">
                  <header className="history-day-header">
                    <h2 className="history-day-header__title">
                      <span className="history-day-header__dot" aria-hidden="true" />
                      {formatThaiDateHeader(dateKey)}
                    </h2>
                    <span className="history-day-header__count">
                      {items.length} รายการ
                    </span>
                  </header>

                  <ul className="history-day-list">
                    {items.map((item) => {
                      const hasQtyDelta =
                        item.actionType === 'adjust_qty' &&
                        typeof item.previousQuantity === 'number' &&
                        typeof item.newQuantity === 'number';
                      const delta = hasQtyDelta
                        ? (item.newQuantity ?? 0) - (item.previousQuantity ?? 0)
                        : 0;
                      const unit = item.unit || 'ชิ้น';
                      const deltaLabel =
                        delta > 0
                          ? `+${delta} ${unit}`
                          : delta < 0
                            ? `${delta} ${unit}`
                            : `0 ${unit}`;
                      const cardTone = getEntryTone(item, delta, hasQtyDelta);
                      const badgeToneClass = getActionBadgeTone(item.actionType);
                      const showNote =
                        !hasQtyDelta &&
                        !(item.actionType === 'update_status' && item.newStatus) &&
                        Boolean(item.detailNote);

                      return (
                        <li
                          key={item.id}
                          className={`history-entry-card history-entry-card--${cardTone}`}
                        >
                          <div className="history-entry__top">
                            <div className="history-entry__title-wrap">
                              <h3 className="history-entry__name">{item.productName}</h3>
                              <span
                                className={`history-action-badge ${badgeToneClass}`}
                              >
                                {item.actionLabel}
                              </span>
                            </div>

                            <span className="history-entry__time">
                              <ClockIcon />
                              {item.timeLabel}
                            </span>
                          </div>

                          {hasQtyDelta && (
                            <div className="history-entry__detail history-entry__detail--qty">
                              <div className="history-qty-flow">
                                <span className="history-qty-flow__prev">
                                  เดิม{' '}
                                  <strong>{item.previousQuantity}</strong>
                                </span>
                                <span className="history-flow-arrow" aria-hidden="true">
                                  <ArrowRightIcon />
                                </span>
                                <span className="history-qty-flow__next">
                                  คงเหลือ{' '}
                                  <strong>
                                    {item.newQuantity} {unit}
                                  </strong>
                                </span>
                              </div>

                              <span
                                className={`history-delta-pill ${
                                  delta > 0
                                    ? 'history-delta-pill--pos'
                                    : delta < 0
                                      ? 'history-delta-pill--neg'
                                      : 'history-delta-pill--zero'
                                }`}
                              >
                                {deltaLabel}
                              </span>
                            </div>
                          )}

                          {item.actionType === 'update_status' && item.newStatus && (
                            <div className="history-entry__detail history-entry__detail--status">
                              <div className="history-status-flow">
                                {item.previousStatus ? (
                                  <>
                                    <StatusPill status={item.previousStatus} muted />
                                    <span className="history-flow-arrow" aria-hidden="true">
                                      <ArrowRightIcon />
                                    </span>
                                    <StatusPill status={item.newStatus} />
                                  </>
                                ) : (
                                  <>
                                    <span className="history-status-flow__label">
                                      สถานะใหม่
                                    </span>
                                    <StatusPill status={item.newStatus} />
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {showNote && (
                            <div className="history-entry__detail history-entry__detail--note">
                              <p className="history-entry__note">{item.detailNote}</p>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            )}
          </section>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
