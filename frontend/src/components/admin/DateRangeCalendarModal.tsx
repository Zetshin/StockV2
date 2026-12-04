import { useEffect, useMemo, useState } from 'react';
import './DateRangeCalendarModal.css';

interface DateRangeCalendarModalProps {
  isOpen: boolean;
  startDate: string;
  endDate: string;
  onClose: () => void;
  onApply: (startDate: string, endDate: string) => void;
}

const THAI_FULL_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const WEEKDAY_HEADERS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function makeDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseDateKey(dateKey: string): { year: number; monthIndex: number; day: number } | null {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return { year: parts[0], monthIndex: parts[1] - 1, day: parts[2] };
}

export function formatThaiBEShortDayMonth(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${parsed.day} ${THAI_SHORT_MONTHS[parsed.monthIndex]}`;
}

export function formatThaiBERangeLabel(startKey: string, endKey: string): string {
  if (!startKey && !endKey) return 'เลือกช่วงวันที่';
  const start = startKey ? parseDateKey(startKey) : null;
  const end = endKey ? parseDateKey(endKey) : null;

  if (start && end) {
    const startBE = start.year + 543;
    const endBE = end.year + 543;
    if (start.year === end.year && start.monthIndex === end.monthIndex) {
      if (start.day === end.day) {
        return `${start.day} ${THAI_SHORT_MONTHS[start.monthIndex]} ${startBE}`;
      }
      return `${start.day}–${end.day} ${THAI_SHORT_MONTHS[start.monthIndex]} ${startBE}`;
    }
    if (start.year === end.year) {
      return `${start.day} ${THAI_SHORT_MONTHS[start.monthIndex]}–${end.day} ${THAI_SHORT_MONTHS[end.monthIndex]} ${startBE}`;
    }
    return `${start.day} ${THAI_SHORT_MONTHS[start.monthIndex]} ${startBE}–${end.day} ${THAI_SHORT_MONTHS[end.monthIndex]} ${endBE}`;
  }

  const single = start ?? end;
  if (!single) return 'เลือกช่วงวันที่';
  return `${single.day} ${THAI_SHORT_MONTHS[single.monthIndex]} ${single.year + 543}`;
}

export default function DateRangeCalendarModal({
  isOpen,
  startDate,
  endDate,
  onClose,
  onApply,
}: DateRangeCalendarModalProps) {
  const now = new Date();
  const initialParsed = parseDateKey(startDate) ?? {
    year: now.getFullYear(),
    monthIndex: now.getMonth(),
    day: now.getDate(),
  };

  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.monthIndex);
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);

  useEffect(() => {
    if (!isOpen) return;
    setDraftStart(startDate);
    setDraftEnd(endDate);
    const parsed = parseDateKey(startDate);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.monthIndex);
    } else {
      const today = new Date();
      setViewYear(today.getFullYear());
      setViewMonth(today.getMonth());
    }
  }, [isOpen, startDate, endDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ key: string; day: number | null; dateKey: string | null }> = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ key: `empty-${i}`, day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = makeDateKey(viewYear, viewMonth, day);
      cells.push({ key: dateKey, day, dateKey });
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!isOpen) return null;

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (clickedKey: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(clickedKey);
      setDraftEnd('');
      return;
    }

    if (clickedKey < draftStart) {
      setDraftEnd(draftStart);
      setDraftStart(clickedKey);
    } else {
      setDraftEnd(clickedKey);
    }
  };

  const handleApplyClick = () => {
    if (!draftStart && !draftEnd) {
      onApply('', '');
      return;
    }
    onApply(draftStart, draftEnd || draftStart);
  };

  const handleClearRange = () => {
    setDraftStart('');
    setDraftEnd('');
    onApply('', '');
  };

  const previewText = draftStart
    ? draftEnd
      ? `เริ่ม ${formatThaiBEShortDayMonth(draftStart)} สิ้นสุด ${formatThaiBEShortDayMonth(draftEnd)}`
      : `เริ่ม ${formatThaiBEShortDayMonth(draftStart)} (เลือกวันสิ้นสุด)`
    : 'ยังไม่ได้เลือกช่วงวันที่ (แสดงทั้งหมด)';

  return (
    <div
      className="calendar-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calendar-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="calendar-modal">
        <div className="calendar-modal__header">
          <h2 id="calendar-modal-title">เลือกช่วงวันที่</h2>
          {(draftStart || startDate) && (
            <button
              type="button"
              className="calendar-modal__clear-link"
              onClick={handleClearRange}
            >
              ล้างช่วงวันที่
            </button>
          )}
        </div>

        {/* Month Selector */}
        <div className="calendar-nav">
          <button
            type="button"
            className="calendar-nav__btn"
            onClick={handlePrevMonth}
            aria-label="เดือนก่อนหน้า"
          >
            ‹
          </button>
          <span className="calendar-nav__month">
            {THAI_FULL_MONTHS[viewMonth]} {viewYear + 543}
          </span>
          <button
            type="button"
            className="calendar-nav__btn"
            onClick={handleNextMonth}
            aria-label="เดือนถัดไป"
          >
            ›
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAY_HEADERS.map((wd) => (
            <span key={wd}>{wd}</span>
          ))}
        </div>

        {/* Day Grid */}
        <div className="calendar-days">
          {calendarCells.map((cell) => {
            if (!cell.day || !cell.dateKey) {
              return <span key={cell.key} className="calendar-day-empty" />;
            }

            const isStart = draftStart === cell.dateKey;
            const isEnd = draftEnd === cell.dateKey;
            const isInRange = Boolean(
              draftStart &&
                draftEnd &&
                cell.dateKey > draftStart &&
                cell.dateKey < draftEnd,
            );
            const isSingleSelected = isStart && (!draftEnd || draftEnd === draftStart);

            return (
              <div
                key={cell.key}
                className={`calendar-day-cell ${
                  isInRange ? 'calendar-day-cell--in-range' : ''
                } ${isStart && draftEnd && draftEnd !== draftStart ? 'calendar-day-cell--range-start' : ''} ${
                  isEnd && draftStart && draftEnd !== draftStart ? 'calendar-day-cell--range-end' : ''
                }`}
              >
                <button
                  type="button"
                  className={`calendar-day-btn ${
                    isStart || isEnd || isSingleSelected
                      ? 'calendar-day-btn--selected'
                      : ''
                  }`}
                  onClick={() => handleDayClick(cell.dateKey!)}
                  aria-pressed={isStart || isEnd}
                >
                  {cell.day}
                </button>
              </div>
            );
          })}
        </div>

        <div className="calendar-preview-pill">{previewText}</div>
        <p className="calendar-hint">แตะวันเริ่มต้นและวันสิ้นสุด</p>

        <div className="calendar-actions">
          <button
            type="button"
            className="calendar-btn calendar-btn--cancel"
            onClick={onClose}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="calendar-btn calendar-btn--apply"
            onClick={handleApplyClick}
          >
            ใช้ช่วงวันที่
          </button>
        </div>
      </div>
    </div>
  );
}
