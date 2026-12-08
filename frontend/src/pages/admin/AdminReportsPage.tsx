import { useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import CustomSelect, { type CustomSelectOption } from '../../components/CustomSelect';
import DateRangeCalendarModal, {
  formatThaiBERangeLabel,
} from '../../components/admin/DateRangeCalendarModal';
import {
  formatThaiDateHeader,
  loadStockHistory,
} from '../../services/historyService';
import { filterVisibleProducts, loadProducts } from '../../services/productService';
import {
  copyTextToClipboard,
  exportReportToExcel,
  exportReportToPdf,
  exportReportToTxt,
} from '../../services/reportExportService';
import { loadRequests } from '../../services/requestService';
import { loadManagedUsers } from '../../services/userService';
import type { HistoryActionType, StockHistoryEntry } from '../../types/history';
import { getProductStatus, STATUS_LABELS, type StockStatus } from '../../types/product';
import './AdminReportsPage.css';

type ReportTab = 'purchase' | 'changes';
type ChangeCategoryChip = 'all' | 'stock' | 'manage';

interface PurchaseListItem {
  id: string;
  productName: string;
  sourceLabel: 'เติมสต๊อก' | 'คำขอพนักงาน';
  quantityText: string;
}

function XlsFileIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 2v5h5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="6.5" y="12.5" width="11" height="6.5" rx="1.5" fill="currentColor" />
      <text
        x="12"
        y="17.4"
        textAnchor="middle"
        fill="#15803d"
        fontSize="5.2"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        XLS
      </text>
    </svg>
  );
}

function PdfFileIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 2v5h5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="6.5" y="12.5" width="11" height="6.5" rx="1.5" fill="currentColor" />
      <text
        x="12"
        y="17.4"
        textAnchor="middle"
        fill="#dc2626"
        fontSize="5.2"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        PDF
      </text>
    </svg>
  );
}

function TxtFileIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 2v5h5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="6.5" y="12.5" width="11" height="6.5" rx="1.5" fill="currentColor" />
      <text
        x="12"
        y="17.4"
        textAnchor="middle"
        fill="#2563eb"
        fontSize="5.2"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        TXT
      </text>
    </svg>
  );
}

function CalendarIcon() {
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
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function ChevronDownIcon() {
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

function ActorIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

type ChangeCardTone = 'pos' | 'neg' | 'warn' | 'info' | 'muted';

function getChangeCardTone(
  entry: StockHistoryEntry,
  delta: number,
  isQty: boolean,
): ChangeCardTone {
  if (entry.actionType === 'adjust_qty' && isQty) {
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

function getChangeBadgeClass(actionType: HistoryActionType): string {
  switch (actionType) {
    case 'adjust_qty':
      return 'change-action-badge--blue';
    case 'update_status':
      return 'change-action-badge--amber';
    case 'add_product':
      return 'change-action-badge--green';
    case 'edit_product':
    case 'unhide_product':
      return 'change-action-badge--indigo';
    case 'hide_product':
      return 'change-action-badge--muted';
    case 'delete_product':
      return 'change-action-badge--red';
    default:
      return 'change-action-badge--blue';
  }
}

function ChangeStatusPill({
  status,
  muted = false,
}: {
  status: StockStatus;
  muted?: boolean;
}) {
  return (
    <span
      className={`change-status-pill change-status-pill--${status} ${
        muted ? 'change-status-pill--muted' : ''
      }`}
    >
      <span className="change-status-pill__dot" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

function describeEntryForExport(item: StockHistoryEntry): string {
  if (
    item.actionType === 'adjust_qty' &&
    typeof item.previousQuantity === 'number' &&
    typeof item.newQuantity === 'number'
  ) {
    const delta = item.newQuantity - item.previousQuantity;
    const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
    const u = item.unit || 'ชิ้น';
    return `${item.previousQuantity} -> ${item.newQuantity} ${u} (${deltaStr} ${u}), เหลือ ${item.newQuantity} ${u}`;
  }
  if (item.actionType === 'update_status' && item.newStatus) {
    return item.previousStatus
      ? `${STATUS_LABELS[item.previousStatus]} -> ${STATUS_LABELS[item.newStatus]}`
      : STATUS_LABELS[item.newStatus];
  }
  return item.detailNote?.replace(/\n/g, ' · ') || item.actionLabel;
}

export default function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('purchase');
  const [searchQuery, setSearchQuery] = useState('');

  // Change-log filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState('all');
  const [categoryChip, setCategoryChip] = useState<ChangeCategoryChip>('all');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [textModal, setTextModal] = useState<{
    title: string;
    content: string;
    filename: string;
  } | null>(null);
  const [copiedInModal, setCopiedInModal] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const products = useMemo(() => filterVisibleProducts(loadProducts()), []);
  const requests = useMemo(() => loadRequests(), []);
  const historyEntries = useMemo(() => loadStockHistory(), []);
  const managedUsers = useMemo(() => loadManagedUsers(), []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  // Tab 1: Purchase list items (Restock products + Approved employee requests)
  const purchaseItems = useMemo<PurchaseListItem[]>(() => {
    const list: PurchaseListItem[] = [];

    for (const prod of products) {
      const st = getProductStatus(prod);
      if (st === 'out' || st === 'low') {
        const needed =
          prod.trackingType === 'quantity'
            ? Math.max(1, prod.minStock - prod.quantity)
            : 1;
        list.push({
          id: `restock-${prod.id}`,
          productName: prod.name,
          sourceLabel: 'เติมสต๊อก',
          quantityText: `${needed} ${prod.unit}`,
        });
      }
    }

    for (const req of requests) {
      if (req.status === 'approved') {
        list.push({
          id: `req-${req.id}`,
          productName: req.productName,
          sourceLabel: 'คำขอพนักงาน',
          quantityText: `${req.quantity} ${req.unit}`,
        });
      }
    }

    return list;
  }, [products, requests]);

  const filteredPurchaseItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return purchaseItems;
    return purchaseItems.filter((item) =>
      `${item.productName} ${item.sourceLabel} ${item.quantityText}`
        .toLowerCase()
        .includes(query),
    );
  }, [purchaseItems, searchQuery]);

  // Unique staff options for dropdown
  const staffOptions = useMemo(() => {
    const names = new Set<string>();
    for (const entry of historyEntries) {
      if (entry.actorName.trim()) names.add(entry.actorName.trim());
    }
    for (const u of managedUsers) {
      if (u.name.trim()) names.add(u.name.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [historyEntries, managedUsers]);

  const staffSelectOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: 'all', label: 'พนักงานทั้งหมด' },
      ...staffOptions.map((staff) => ({ value: staff, label: staff })),
    ],
    [staffOptions],
  );

  // Tab 2: Filtered history entries
  const filteredHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return historyEntries
      .filter((entry) => {
        if (startDate && entry.dateKey < startDate) return false;
        if (endDate && entry.dateKey > endDate) return false;
        if (selectedStaff !== 'all' && entry.actorName !== selectedStaff) {
          return false;
        }
        if (
          categoryChip === 'stock' &&
          entry.actionType !== 'adjust_qty' &&
          entry.actionType !== 'update_status'
        ) {
          return false;
        }
        if (
          categoryChip === 'manage' &&
          entry.actionType !== 'add_product' &&
          entry.actionType !== 'edit_product' &&
          entry.actionType !== 'delete_product' &&
          entry.actionType !== 'hide_product' &&
          entry.actionType !== 'unhide_product'
        ) {
          return false;
        }
        if (query) {
          const text = [
            entry.productName,
            entry.actorName,
            entry.actionLabel,
            entry.detailNote ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return text.includes(query);
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [historyEntries, startDate, endDate, selectedStaff, categoryChip, searchQuery]);

  const groupedHistory = useMemo(() => {
    const map = new Map<string, StockHistoryEntry[]>();
    for (const item of filteredHistory) {
      const bucket = map.get(item.dateKey);
      if (bucket) bucket.push(item);
      else map.set(item.dateKey, [item]);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredHistory]);

  useEffect(() => {
    if (!textModal) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTextModal(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [textModal]);

  const buildPlainTextReport = (): {
    title: string;
    content: string;
    filename: string;
  } => {
    if (activeTab === 'purchase') {
      const lines: string[] = [
        'รายการซื้อสินค้า - SiamIT Stock',
        `รวมรายการเติมสต๊อกและคำขอพนักงาน (${filteredPurchaseItems.length} รายการ)`,
        '------------------------------',
      ];

      if (filteredPurchaseItems.length === 0) {
        lines.push('ไม่พบรายการที่ต้องจัดซื้อ');
      } else {
        filteredPurchaseItems.forEach((item, index) => {
          lines.push(
            `${index + 1}. ${item.productName} — ${item.quantityText} (${item.sourceLabel})`,
          );
        });
      }

      return {
        title: 'ส่งออกข้อความ: รายการซื้อสินค้า',
        content: lines.join('\n'),
        filename: 'siamit-purchase-list.txt',
      };
    }

    const rangeText =
      startDate || endDate
        ? formatThaiBERangeLabel(startDate, endDate)
        : 'ทุกช่วงวันที่';
    const staffText =
      selectedStaff === 'all' ? 'พนักงานทั้งหมด' : `พนักงาน: ${selectedStaff}`;

    const lines: string[] = [
      'ประวัติการเปลี่ยนแปลงสต๊อก - SiamIT Stock',
      `ช่วงวันที่: ${rangeText} | ${staffText} (${filteredHistory.length} รายการ)`,
      '------------------------------',
    ];

    if (groupedHistory.length === 0) {
      lines.push('ไม่พบประวัติการเปลี่ยนแปลงตามตัวกรองที่เลือก');
    } else {
      groupedHistory.forEach(([dateKey, items], groupIdx) => {
        if (groupIdx > 0) lines.push('');
        lines.push(`[${formatThaiDateHeader(dateKey)} · ${items.length} รายการ]`);
        items.forEach((item, idx) => {
          const detail = describeEntryForExport(item).replace(/->/g, '→');
          lines.push(
            `${idx + 1}. ${item.productName} | ${item.actionLabel} | ${detail} (${item.timeLabel} · โดย ${item.actorName})`,
          );
        });
      });
    }

    return {
      title: 'ส่งออกข้อความ: ประวัติการเปลี่ยนแปลง',
      content: lines.join('\n'),
      filename: 'siamit-stock-changes.txt',
    };
  };

  const handleOpenTextExport = async () => {
    const report = buildPlainTextReport();
    setTextModal(report);
    const copied = await copyTextToClipboard(report.content);
    setCopiedInModal(copied);
    showToast(
      copied
        ? 'คัดลอกข้อความรายงานเรียบร้อยแล้ว'
        : 'สร้างข้อความรายงานพร้อมคัดลอกแล้ว',
    );
  };

  const handleCopyFromModal = async () => {
    if (!textModal) return;
    const copied = await copyTextToClipboard(textModal.content);
    setCopiedInModal(copied);
    showToast(
      copied ? 'คัดลอกข้อความเรียบร้อยแล้ว' : 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกเอง',
    );
  };

  const handleDownloadTxtFromModal = () => {
    if (!textModal) return;
    exportReportToTxt(textModal.content, textModal.filename);
    showToast(`ดาวน์โหลดไฟล์ ${textModal.filename} เรียบร้อยแล้ว`);
  };

  const handleExport = (format: 'xls' | 'pdf') => {
    if (activeTab === 'purchase') {
      const title = 'รายงานรายการซื้อสินค้า';
      const subtitle = `รวมรายการเติมสต๊อกและคำขอพนักงาน (${filteredPurchaseItems.length} รายการ)`;
      const headers = ['สินค้า', 'ที่มา', 'จำนวนที่ต้องซื้อ'];
      const rows = filteredPurchaseItems.map((item) => [
        item.productName,
        item.sourceLabel,
        item.quantityText,
      ]);

      if (format === 'xls') {
        exportReportToExcel(title, subtitle, headers, rows, 'siamit-purchase-list.xls');
        showToast('ดาวน์โหลดไฟล์รายการซื้อ (.xls) เรียบร้อยแล้ว');
      } else {
        const opened = exportReportToPdf(title, subtitle, headers, rows);
        showToast(
          opened
            ? 'เปิดหน้าต่างสำหรับพิมพ์ / บันทึกเป็น PDF แล้ว'
            : 'กรุณาอนุญาตป๊อปอัปเพื่อส่งออกเป็น PDF',
        );
      }
      return;
    }

    const rangeText =
      startDate || endDate
        ? `ช่วงวันที่ ${formatThaiBERangeLabel(startDate, endDate)}`
        : 'ทุกช่วงวันที่';
    const staffText =
      selectedStaff === 'all' ? 'พนักงานทั้งหมด' : `พนักงาน: ${selectedStaff}`;
    const title = 'รายงานประวัติการเปลี่ยนแปลงสต๊อก';
    const subtitle = `${rangeText} · ${staffText} (${filteredHistory.length} รายการ)`;
    const headers = ['วันที่', 'เวลา', 'สินค้า', 'ประเภท', 'รายละเอียด', 'ผู้ดำเนินการ'];
    const rows = filteredHistory.map((item) => [
      formatThaiDateHeader(item.dateKey),
      item.timeLabel,
      item.productName,
      item.actionLabel,
      describeEntryForExport(item),
      item.actorName,
    ]);

    if (format === 'xls') {
      exportReportToExcel(title, subtitle, headers, rows, 'siamit-stock-changes.xls');
      showToast('ดาวน์โหลดไฟล์ประวัติการเปลี่ยนแปลง (.xls) เรียบร้อยแล้ว');
    } else {
      const opened = exportReportToPdf(title, subtitle, headers, rows);
      showToast(
        opened
          ? 'เปิดหน้าต่างสำหรับพิมพ์ / บันทึกเป็น PDF แล้ว'
          : 'กรุณาอนุญาตป๊อปอัปเพื่อส่งออกเป็น PDF',
      );
    }
  };

  const dateRangeLabel = formatThaiBERangeLabel(startDate, endDate);

  return (
    <AdminLayout>
      <main className="admin-reports-page">
        <header className="reports-header">
          <h1>รายงาน</h1>
          <p>
            {activeTab === 'purchase'
              ? 'รวมรายการเติมสต๊อกและคำขอพนักงาน'
              : 'ตรวจสอบรายการย้อนหลังและส่งออกข้อมูล'}
          </p>
        </header>

        {/* Main 2-Tab Switcher */}
        <div className="reports-tabs" role="tablist" aria-label="ประเภทรายงาน">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'purchase'}
            className={`reports-tab ${
              activeTab === 'purchase' ? 'reports-tab--active' : ''
            }`}
            onClick={() => setActiveTab('purchase')}
          >
            รายการซื้อ
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'changes'}
            className={`reports-tab ${
              activeTab === 'changes' ? 'reports-tab--active' : ''
            }`}
            onClick={() => setActiveTab('changes')}
          >
            ประวัติการเปลี่ยนแปลง
          </button>
        </div>

        {/* Search Input + XLS / PDF Export Buttons */}
        <div className="reports-search-row">
          <div className="reports-search-box">
            <input
              type="search"
              className="reports-search-box__input"
              placeholder="ค้นหาชื่อสินค้า"
              aria-label="ค้นหาชื่อสินค้า"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="reports-search-box__clear"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
              >
                ✕
              </button>
            )}
          </div>

          <div className="reports-export-actions">
            <button
              type="button"
              className="export-icon-btn export-icon-btn--txt"
              onClick={() => void handleOpenTextExport()}
              aria-label="คัดลอกหรือส่งออกเป็นข้อความ (.txt)"
              title="คัดลอก / ส่งออกข้อความ (.txt)"
            >
              <TxtFileIcon />
            </button>
            <button
              type="button"
              className="export-icon-btn export-icon-btn--xls"
              onClick={() => handleExport('xls')}
              aria-label="ส่งออกเป็นไฟล์ Excel (.xls)"
              title="ส่งออก Excel (.xls)"
            >
              <XlsFileIcon />
            </button>
            <button
              type="button"
              className="export-icon-btn export-icon-btn--pdf"
              onClick={() => handleExport('pdf')}
              aria-label="ส่งออกเป็นไฟล์ PDF"
              title="พิมพ์ / ส่งออก PDF"
            >
              <PdfFileIcon />
            </button>
          </div>
        </div>

        {activeTab === 'purchase' ? (
          /* Tab 1: รายการซื้อ */
          <section className="purchase-table-card" aria-label="ตารางรายการซื้อ">
            <div className="purchase-table-head">
              <span>สินค้า</span>
              <span>จำนวน</span>
            </div>

            {filteredPurchaseItems.length === 0 ? (
              <div className="reports-empty-inline">
                ไม่พบรายการที่ต้องจัดซื้อในขณะนี้
              </div>
            ) : (
              <ul className="purchase-table-list">
                {filteredPurchaseItems.map((item) => (
                  <li key={item.id} className="purchase-table-row">
                    <div className="purchase-table-row__info">
                      <strong>{item.productName}</strong>
                      <span>{item.sourceLabel}</span>
                    </div>
                    <span className="purchase-table-row__qty">{item.quantityText}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          /* Tab 2: ประวัติการเปลี่ยนแปลง */
          <section className="changes-section" aria-label="ประวัติการเปลี่ยนแปลงสต๊อก">
            <div className="changes-filter-grid">
              <div className="changes-filter-col">
                <span className="changes-filter-label">ช่วงวันที่</span>
                <button
                  type="button"
                  className={`changes-select-trigger ${
                    startDate || endDate ? 'changes-select-trigger--active' : ''
                  }`}
                  onClick={() => setCalendarOpen(true)}
                >
                  <span className="changes-select-trigger__left">
                    <span className="changes-select-trigger__icon">
                      <CalendarIcon />
                    </span>
                    <span className="changes-select-trigger__text">
                      {dateRangeLabel}
                    </span>
                  </span>
                  <span className="changes-select-trigger__chevron">
                    <ChevronDownIcon />
                  </span>
                </button>
              </div>

              <div className="changes-filter-col">
                <label htmlFor="report-staff-filter" className="changes-filter-label">
                  พนักงาน
                </label>
                <CustomSelect
                  id="report-staff-filter"
                  value={selectedStaff}
                  options={staffSelectOptions}
                  onChange={setSelectedStaff}
                  ariaLabel="กรองตามพนักงาน"
                  variant="card"
                />
              </div>
            </div>

            {/* 3 Category Filter Chips */}
            <div className="changes-chips" role="group" aria-label="กรองประเภทการเปลี่ยนแปลง">
              <button
                type="button"
                className={`changes-chip ${
                  categoryChip === 'all' ? 'changes-chip--active' : ''
                }`}
                onClick={() => setCategoryChip('all')}
              >
                ทั้งหมด
              </button>
              <button
                type="button"
                className={`changes-chip ${
                  categoryChip === 'stock' ? 'changes-chip--active' : ''
                }`}
                onClick={() => setCategoryChip('stock')}
              >
                นับสต๊อก
              </button>
              <button
                type="button"
                className={`changes-chip ${
                  categoryChip === 'manage' ? 'changes-chip--active' : ''
                }`}
                onClick={() => setCategoryChip('manage')}
              >
                จัดการสินค้า
              </button>

              <span className="changes-chips__total">
                พบ {filteredHistory.length} รายการ
              </span>
            </div>

            {/* Date-Grouped Change Cards */}
            {groupedHistory.length === 0 ? (
              <div className="reports-empty-box">
                <p>ไม่พบประวัติการเปลี่ยนแปลงตามตัวกรองที่เลือก</p>
              </div>
            ) : (
              <div className="changes-day-list">
                {groupedHistory.map(([dateKey, items]) => (
                  <section key={dateKey} className="changes-day-group">
                    <header className="changes-day-header">
                      <h2 className="changes-day-header__title">
                        <span className="changes-day-header__dot" aria-hidden="true" />
                        {formatThaiDateHeader(dateKey)}
                      </h2>
                      <span className="changes-day-header__count">
                        {items.length} รายการ
                      </span>
                    </header>

                    <ul className="changes-day-items">
                      {items.map((item) => {
                        const isQty =
                          item.actionType === 'adjust_qty' &&
                          typeof item.previousQuantity === 'number' &&
                          typeof item.newQuantity === 'number';
                        const delta = isQty
                          ? (item.newQuantity ?? 0) - (item.previousQuantity ?? 0)
                          : 0;
                        const unit = item.unit || 'ชิ้น';
                        const deltaText =
                          delta > 0
                            ? `+${delta} ${unit}`
                            : delta < 0
                              ? `${delta} ${unit}`
                              : `0 ${unit}`;
                        const cardTone = getChangeCardTone(item, delta, isQty);
                        const badgeClass = getChangeBadgeClass(item.actionType);
                        const showNote =
                          !isQty &&
                          !(item.actionType === 'update_status' && item.newStatus) &&
                          Boolean(item.detailNote);

                        return (
                          <li
                            key={item.id}
                            className={`change-entry-card change-entry-card--${cardTone}`}
                          >
                            <div className="change-entry__top">
                              <div className="change-entry__title-wrap">
                                <h3 className="change-entry__name">
                                  {item.productName}
                                </h3>
                                <span
                                  className={`change-action-badge ${badgeClass}`}
                                >
                                  {item.actionLabel}
                                </span>
                              </div>

                              <span className="change-entry__time">
                                <ClockIcon />
                                {item.timeLabel}
                              </span>
                            </div>

                            {isQty && (
                              <div className="change-entry__detail-box change-entry__detail-box--qty">
                                <div className="change-qty-flow">
                                  <span className="change-qty-flow__prev">
                                    เดิม <strong>{item.previousQuantity}</strong>
                                  </span>
                                  <span className="change-flow-arrow" aria-hidden="true">
                                    <ArrowRightIcon />
                                  </span>
                                  <span className="change-qty-flow__next">
                                    คงเหลือ{' '}
                                    <strong>
                                      {item.newQuantity} {unit}
                                    </strong>
                                  </span>
                                </div>

                                <span
                                  className={`change-delta-pill ${
                                    delta > 0
                                      ? 'change-delta-pill--pos'
                                      : delta < 0
                                        ? 'change-delta-pill--neg'
                                        : 'change-delta-pill--zero'
                                  }`}
                                >
                                  {deltaText}
                                </span>
                              </div>
                            )}

                            {item.actionType === 'update_status' && item.newStatus && (
                              <div className="change-entry__detail-box change-entry__detail-box--status">
                                <div className="change-status-flow">
                                  {item.previousStatus ? (
                                    <>
                                      <ChangeStatusPill
                                        status={item.previousStatus}
                                        muted
                                      />
                                      <span
                                        className="change-flow-arrow"
                                        aria-hidden="true"
                                      >
                                        <ArrowRightIcon />
                                      </span>
                                      <ChangeStatusPill status={item.newStatus} />
                                    </>
                                  ) : (
                                    <>
                                      <span className="change-status-flow__label">
                                        สถานะใหม่
                                      </span>
                                      <ChangeStatusPill status={item.newStatus} />
                                    </>
                                  )}
                                </div>
                              </div>
                            )}

                            {showNote && (
                              <div className="change-entry__detail-box change-entry__detail-box--note">
                                <p className="change-entry__multiline">
                                  {item.detailNote}
                                </p>
                              </div>
                            )}

                            <div className="change-entry__footer">
                              <span className="change-entry__actor">
                                <span
                                  className="change-entry__actor-icon"
                                  aria-hidden="true"
                                >
                                  <ActorIcon />
                                </span>
                                โดย <strong>{item.actorName}</strong>
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <DateRangeCalendarModal
        isOpen={calendarOpen}
        startDate={startDate}
        endDate={endDate}
        onClose={() => setCalendarOpen(false)}
        onApply={(nextStart, nextEnd) => {
          setStartDate(nextStart);
          setEndDate(nextEnd);
          setCalendarOpen(false);
        }}
      />

      {textModal && (
        <div
          className="text-export-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="text-export-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTextModal(null);
          }}
        >
          <div className="text-export-modal">
            <div className="text-export-modal__header">
              <h2 id="text-export-title">{textModal.title}</h2>
              <button
                type="button"
                className="text-export-modal__close"
                onClick={() => setTextModal(null)}
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </div>

            <textarea
              className="text-export-modal__textarea"
              value={textModal.content}
              readOnly
              rows={11}
              aria-label="ข้อความรายงานที่จัดเรียงแล้ว"
              onFocus={(e) => e.currentTarget.select()}
            />

            <div className="text-export-modal__actions">
              <button
                type="button"
                className="text-export-btn text-export-btn--download"
                onClick={handleDownloadTxtFromModal}
              >
                ดาวน์โหลด .txt
              </button>
              <button
                type="button"
                className="text-export-btn text-export-btn--copy"
                onClick={() => void handleCopyFromModal()}
              >
                {copiedInModal ? '✓ คัดลอกข้อความแล้ว' : 'คัดลอกข้อความ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="admin-reports-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
