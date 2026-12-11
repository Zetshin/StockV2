import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import CustomSelect, { type CustomSelectOption } from '../../components/CustomSelect';
import ClearStockLogsModal from '../../components/admin/ClearStockLogsModal';
import DateRangeCalendarModal, {
  formatThaiBERangeLabel,
} from '../../components/admin/DateRangeCalendarModal';
import {
  CalendarIcon,
  ChevronDownIcon,
  ExportIcon,
  PdfFileIcon,
  TxtFileIcon,
  XlsFileIcon,
} from '../../components/admin/ReportIcons';
import TextReportModal, {
  type TextReportPayload,
} from '../../components/admin/TextReportModal';
import BulkCancelPurchaseModal from '../../components/admin/BulkCancelPurchaseModal';
import BulkReceiveModal from '../../components/admin/BulkReceiveModal';
import CancelPurchaseModal from '../../components/admin/CancelPurchaseModal';
import ReceivePurchaseModal, {
  type PurchaseListItem,
  type ReceivePurchasePayload,
} from '../../components/admin/ReceivePurchaseModal';
import {
  deleteStockLogsByRangeApi,
  fetchAllStockHistory,
  formatThaiDateHeader,
} from '../../services/historyService';
import { fetchProducts } from '../../services/productService';
import {
  buildPurchaseList,
  cancelPurchaseItemAndSync,
  cancelPurchaseItemsBulk,
  getSkippedRestockProducts,
  receivePurchaseItemAndSync,
  receivePurchaseItemsBulk,
  restoreAllSkippedRestockProducts,
  restoreSkippedRestockProduct,
  SKIPPED_RESTOCK_CHANGE_EVENT,
} from '../../services/purchaseListService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  copyTextToClipboard,
  exportReportToExcel,
  exportReportToPdf,
  exportReportToTxt,
} from '../../services/reportExportService';
import { fetchAllRequests } from '../../services/requestService';
import { fetchManagedUsers } from '../../services/userService';
import type { StockHistoryEntry } from '../../types/history';
import type { ManagedUser } from '../../types/managedUser';
import { STATUS_LABELS, type Product } from '../../types/product';
import type { ProductRequest } from '../../types/request';
import './AdminReportsPage.css';
import '../user/StaffReceivePage.css';

type ReportTab = 'purchase' | 'changes';
type ChangeCategoryChip = 'all' | 'stock' | 'manage';
type PurchaseSourceFilter = 'all' | 'restock' | 'request';
type SelectionMode = 'none' | 'receive' | 'cancel';

function PackageCheckIcon() {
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
      <path d="M16.5 9.4 7.55 4.24" />
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <polyline points="3.29 7 12 12 20.71 7" />
      <line x1="12" y1="22" x2="12" y2="12" />
    </svg>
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
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ReportTab>('purchase');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<PurchaseSourceFilter>('all');

  // Change-log filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('all');
  const [categoryChip, setCategoryChip] = useState<ChangeCategoryChip>('all');

  // Clear logs modal state
  const [clearLogsOpen, setClearLogsOpen] = useState(false);
  const [clearStartDate, setClearStartDate] = useState('');
  const [clearEndDate, setClearEndDate] = useState('');
  const [clearLogsError, setClearLogsError] = useState<string | null>(null);
  const [isClearingLogs, setIsClearingLogs] = useState(false);

  // Receive-to-stock modal state
  const [receivingItem, setReceivingItem] = useState<PurchaseListItem | null>(null);
  const [isReceiving, setIsReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  // Cancel unpurchased item modal state
  const [cancellingItem, setCancellingItem] = useState<PurchaseListItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Bulk receive modal state
  const [bulkReceiveOpen, setBulkReceiveOpen] = useState(false);
  const [bulkReceiveMode, setBulkReceiveMode] = useState<'all' | 'selected'>('all');
  const [isBulkReceiving, setIsBulkReceiving] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Multi-select state (receive or cancel)
  const [selectMode, setSelectMode] = useState<SelectionMode>('none');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [isBulkCancelling, setIsBulkCancelling] = useState(false);
  const [bulkCancelProgress, setBulkCancelProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [bulkCancelError, setBulkCancelError] = useState<string | null>(null);

  const [skippedRev, setSkippedRev] = useState(0);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [textModal, setTextModal] = useState<TextReportPayload | null>(null);
  const [copiedInModal, setCopiedInModal] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [historyEntries, setHistoryEntries] = useState<StockHistoryEntry[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const refreshBaseData = useCallback(async () => {
    try {
      const [prods, reqs, users] = await Promise.all([
        fetchProducts(),
        fetchAllRequests(),
        fetchManagedUsers(),
      ]);
      setProducts(prods);
      setRequests(reqs);
      setManagedUsers(users);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลรายงานได้');
    }
  }, [showToast]);

  const refreshHistoryData = useCallback(async () => {
    try {
      const logs = await fetchAllStockHistory({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        userId: selectedStaffId !== 'all' ? selectedStaffId : undefined,
        limit: 2000,
      });
      setHistoryEntries(logs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติการเปลี่ยนแปลงได้');
    }
  }, [startDate, endDate, selectedStaffId, showToast]);

  useEffect(() => {
    void refreshBaseData();
  }, [refreshBaseData]);

  useEffect(() => {
    void refreshHistoryData();
  }, [refreshHistoryData]);

  useRealtimeSync(['products', 'requests', 'users'], () => {
    void refreshBaseData();
  });

  useRealtimeSync(['logs'], () => {
    void refreshHistoryData();
  });

  useEffect(() => {
    const onSkippedChange = () => setSkippedRev((rev) => rev + 1);
    window.addEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
    return () =>
      window.removeEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
  }, []);

  useEffect(() => {
    const state = location.state as { highlightQuery?: string } | null;
    if (state?.highlightQuery) {
      setActiveTab('purchase');
      setSearchQuery(state.highlightQuery);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    setExportMenuOpen(false);
    setSelectMode('none');
    setSelectedIds([]);
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Tab 1: Purchase list items (Restock products merged with Approved employee requests — zero duplicates)
  const purchaseItems = useMemo<PurchaseListItem[]>(
    () => buildPurchaseList(products, requests),
    [products, requests, skippedRev],
  );

  const skippedRestockProducts = useMemo(
    () => getSkippedRestockProducts(products, requests),
    [products, requests, skippedRev],
  );

  const handleOpenReceiveModal = (item: PurchaseListItem) => {
    setReceiveError(null);
    setReceivingItem(item);
  };

  const handleOpenCancelModal = (item: PurchaseListItem) => {
    setCancelError(null);
    setCancellingItem(item);
  };

  const handleConfirmReceive = async (payload: ReceivePurchasePayload) => {
    if (!receivingItem || isReceiving) return;
    setIsReceiving(true);
    setReceiveError(null);

    try {
      const { toastMessage: summaryToast } = await receivePurchaseItemAndSync(
        receivingItem,
        payload,
        products,
      );
      showToast(summaryToast);
      setReceivingItem(null);
      await Promise.all([refreshBaseData(), refreshHistoryData()]);
    } catch (err) {
      setReceiveError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถบันทึกรับสินค้าเข้าคลังได้',
      );
    } finally {
      setIsReceiving(false);
    }
  };

  const handleConfirmCancelPurchase = async (options: {
    removeProductFromStock: boolean;
  }) => {
    if (!cancellingItem || isCancelling) return;
    setIsCancelling(true);
    setCancelError(null);

    try {
      const { toastMessage: summaryToast } = await cancelPurchaseItemAndSync(
        cancellingItem,
        options,
      );
      showToast(summaryToast);
      setCancellingItem(null);
      setSkippedRev((rev) => rev + 1);
      await Promise.all([refreshBaseData(), refreshHistoryData()]);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกรายการได้',
      );
    } finally {
      setIsCancelling(false);
    }
  };

  const handleConfirmBulkReceive = async (
    targetItems: PurchaseListItem[],
    sharedNote: string,
  ) => {
    if (isBulkReceiving || targetItems.length === 0) return;
    setIsBulkReceiving(true);
    setBulkError(null);
    setBulkProgress({ done: 0, total: targetItems.length });

    try {
      const result = await receivePurchaseItemsBulk(
        targetItems,
        sharedNote,
        products,
        (done, total) => setBulkProgress({ done, total }),
      );
      await Promise.all([refreshBaseData(), refreshHistoryData()]);

      if (result.failed.length === 0) {
        showToast(
          `รับสินค้าเข้าคลัง ${result.succeeded} รายการเรียบร้อยแล้ว`,
        );
        setBulkReceiveOpen(false);
        setSelectedIds([]);
        setSelectMode('none');
      } else {
        setBulkError(
          `รับเข้าคลังสำเร็จ ${result.succeeded} รายการ · ไม่สำเร็จ ${result.failed.length} รายการ (${result.failed.map((f) => f.name).join(', ')})`,
        );
      }
    } catch (err) {
      setBulkError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถรับสินค้าเข้าคลังตามที่เลือกได้',
      );
    } finally {
      setIsBulkReceiving(false);
      setBulkProgress(null);
    }
  };

  const purchaseCounts = useMemo(() => {
    let restock = 0;
    let request = 0;
    for (const item of purchaseItems) {
      if (item.sourceType === 'restock') restock += 1;
      if (
        item.sourceType === 'request' ||
        (item.linkedRequests && item.linkedRequests.length > 0)
      ) {
        request += 1;
      }
    }
    return { all: purchaseItems.length, restock, request };
  }, [purchaseItems]);

  const filteredPurchaseItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return purchaseItems.filter((item) => {
      if (sourceFilter === 'restock' && item.sourceType !== 'restock') {
        return false;
      }
      if (
        sourceFilter === 'request' &&
        item.sourceType !== 'request' &&
        !(item.linkedRequests && item.linkedRequests.length > 0)
      ) {
        return false;
      }
      if (query) {
        return `${item.productName} ${item.sourceLabel} ${item.subDetail} ${item.quantityText}`
          .toLowerCase()
          .includes(query);
      }
      return true;
    });
  }, [purchaseItems, sourceFilter, searchQuery]);

  const selectedPurchaseItems = useMemo(
    () =>
      filteredPurchaseItems.filter((item) => selectedIds.includes(item.id)),
    [filteredPurchaseItems, selectedIds],
  );

  const allVisibleSelected =
    filteredPurchaseItems.length > 0 &&
    filteredPurchaseItems.every((item) => selectedIds.includes(item.id));

  const toggleSelectionMode = (target: 'receive' | 'cancel') => {
    setSelectedIds([]);
    setSelectMode((prev) => (prev === target ? 'none' : target));
  };

  const closeSelectionMode = () => {
    setSelectMode('none');
    setSelectedIds([]);
  };

  const handleToggleSelectId = (itemId: string) => {
    setSelectedIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId],
    );
  };

  const handleToggleSelectAllVisible = () => {
    const visibleIds = filteredPurchaseItems.map((item) => item.id);
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleConfirmBulkCancel = async (options: {
    removeAllRestockFromStock: boolean;
    autoRemoveZeroStockFromRequests: boolean;
  }) => {
    if (isBulkCancelling || selectedPurchaseItems.length === 0) return;
    setIsBulkCancelling(true);
    setBulkCancelError(null);
    setBulkCancelProgress({ done: 0, total: selectedPurchaseItems.length });

    try {
      const result = await cancelPurchaseItemsBulk(
        selectedPurchaseItems,
        options,
        (done, total) => setBulkCancelProgress({ done, total }),
      );
      setSkippedRev((rev) => rev + 1);
      await Promise.all([refreshBaseData(), refreshHistoryData()]);

      if (result.failed.length === 0) {
        showToast(
          `ยกเลิกรายการที่ไม่ได้ซื้อ ${result.succeeded} รายการเรียบร้อยแล้ว`,
        );
        setBulkCancelOpen(false);
        setSelectedIds([]);
        setSelectMode('none');
      } else {
        setBulkCancelError(
          `ยกเลิกสำเร็จ ${result.succeeded} รายการ · ไม่สำเร็จ ${result.failed.length} รายการ (${result.failed.map((f) => f.name).join(', ')})`,
        );
      }
    } catch (err) {
      setBulkCancelError(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกรายการที่เลือกได้',
      );
    } finally {
      setIsBulkCancelling(false);
      setBulkCancelProgress(null);
    }
  };

  // Staff dropdown options backed by managed users (for server-side user_id filtering)
  const staffOptions = useMemo(() => {
    return [...managedUsers].sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [managedUsers]);

  const staffSelectOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: 'all', label: 'พนักงานทั้งหมด' },
      ...staffOptions.map((staff) => ({ value: staff.id, label: staff.name })),
    ],
    [staffOptions],
  );

  const selectedStaffName = useMemo(() => {
    if (selectedStaffId === 'all') return null;
    return staffOptions.find((u) => u.id === selectedStaffId)?.name ?? null;
  }, [selectedStaffId, staffOptions]);

  // Tab 2: Client-side category & keyword filter on server-filtered history entries
  const filteredHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return historyEntries
      .filter((entry) => {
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
  }, [historyEntries, categoryChip, searchQuery]);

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
          const sourceDisplay =
            item.linkedRequests && item.linkedRequests.length > 0
              ? `${item.sourceLabel} / คำขอพนักงาน`
              : item.sourceLabel;
          lines.push(
            `${index + 1}. ${item.productName} — ${item.quantityText} (${sourceDisplay})`,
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
      selectedStaffId === 'all'
        ? 'พนักงานทั้งหมด'
        : `พนักงาน: ${selectedStaffName ?? selectedStaffId}`;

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
      selectedStaffId === 'all'
        ? 'พนักงานทั้งหมด'
        : `พนักงาน: ${selectedStaffName ?? selectedStaffId}`;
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

  const handleOpenClearLogs = () => {
    setClearStartDate(startDate);
    setClearEndDate(endDate || startDate);
    setClearLogsError(null);
    setClearLogsOpen(true);
  };

  const handleConfirmClearLogs = async () => {
    if (isClearingLogs) return;
    if (!clearStartDate || !clearEndDate) {
      setClearLogsError('กรุณาเลือกวันที่เริ่มต้นและวันที่สิ้นสุด');
      return;
    }
    const [from, to] =
      clearStartDate <= clearEndDate
        ? [clearStartDate, clearEndDate]
        : [clearEndDate, clearStartDate];

    setIsClearingLogs(true);
    setClearLogsError(null);
    try {
      const result = await deleteStockLogsByRangeApi(from, to);
      setClearLogsOpen(false);
      await refreshHistoryData();
      showToast(
        result.deleted > 0
          ? `ล้างประวัติสต๊อกเรียบร้อยแล้ว (${result.deleted} รายการ)`
          : 'ไม่พบประวัติในช่วงวันที่ที่เลือก',
      );
    } catch (err) {
      setClearLogsError(err instanceof Error ? err.message : 'ไม่สามารถล้างประวัติได้');
    } finally {
      setIsClearingLogs(false);
    }
  };

  const dateRangeLabel = formatThaiBERangeLabel(startDate, endDate);

  const searchExportBar = (
    <div className="reports-search-row">
      <div className="reports-search-box">
        <input
          type="search"
          className="reports-search-box__input"
          placeholder={
            activeTab === 'purchase'
              ? 'ค้นหาชื่อสินค้า หรือชื่อผู้ขอ...'
              : 'ค้นหาชื่อสินค้า'
          }
          aria-label={
            activeTab === 'purchase'
              ? 'ค้นหาชื่อสินค้า หรือชื่อผู้ขอ'
              : 'ค้นหาชื่อสินค้า'
          }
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

      <div className="reports-export-dropdown" ref={exportMenuRef}>
        <button
          type="button"
          className={`export-trigger-btn ${
            exportMenuOpen ? 'export-trigger-btn--open' : ''
          }`}
          onClick={() => setExportMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={exportMenuOpen}
        >
          <ExportIcon />
          <span>ส่งออก</span>
          <span
            className={`export-trigger-btn__chevron ${
              exportMenuOpen ? 'export-trigger-btn__chevron--open' : ''
            }`}
          >
            <ChevronDownIcon />
          </span>
        </button>

        {exportMenuOpen && (
          <div
            className="export-dropdown-menu"
            role="menu"
            aria-label="เลือกประเภทไฟล์ส่งออก"
          >
            <div className="export-dropdown-menu__header">
              ประเภทไฟล์ส่งออก
            </div>

            <button
              type="button"
              role="menuitem"
              className="export-menu-item export-menu-item--txt"
              onClick={() => {
                setExportMenuOpen(false);
                void handleOpenTextExport();
              }}
            >
              <span className="export-menu-item__icon export-menu-item__icon--txt">
                <TxtFileIcon />
              </span>
              <span className="export-menu-item__body">
                <span className="export-menu-item__title-row">
                  <strong className="export-menu-item__title">Text</strong>
                  <span className="export-menu-item__badge export-menu-item__badge--txt">
                    .TXT
                  </span>
                </span>
                <span className="export-menu-item__desc">
                  คัดลอกข้อความหรือบันทึกไฟล์ข้อความ
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="export-menu-item export-menu-item--xls"
              onClick={() => {
                setExportMenuOpen(false);
                handleExport('xls');
              }}
            >
              <span className="export-menu-item__icon export-menu-item__icon--xls">
                <XlsFileIcon />
              </span>
              <span className="export-menu-item__body">
                <span className="export-menu-item__title-row">
                  <strong className="export-menu-item__title">Excel</strong>
                  <span className="export-menu-item__badge export-menu-item__badge--xls">
                    .XLS
                  </span>
                </span>
                <span className="export-menu-item__desc">
                  ไฟล์ตาราง Microsoft Excel สำหรับสรุปข้อมูล
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="export-menu-item export-menu-item--pdf"
              onClick={() => {
                setExportMenuOpen(false);
                handleExport('pdf');
              }}
            >
              <span className="export-menu-item__icon export-menu-item__icon--pdf">
                <PdfFileIcon />
              </span>
              <span className="export-menu-item__body">
                <span className="export-menu-item__title-row">
                  <strong className="export-menu-item__title">PDF</strong>
                  <span className="export-menu-item__badge export-menu-item__badge--pdf">
                    .PDF
                  </span>
                </span>
                <span className="export-menu-item__desc">
                  เหมาะสำหรับเอกสารและการพิมพ์
                </span>
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AdminLayout>
      <main className="admin-reports-page">
        <header className="reports-header">
          <h1>รายงาน</h1>
          <p>
            {activeTab === 'purchase'
              ? 'รายการสินค้าที่ต้องเติมและคำขอที่อนุมัติแล้ว พร้อมรับเข้าคลัง'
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
            รายการซื้อ ({purchaseItems.length})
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

        {activeTab === 'purchase' ? (
          /* Tab 1: รายการซื้อ / รับเข้าคลัง (mirrors StaffReceivePage) */
          <>
            {/* Summary Card */}
            <section
              className="staff-receive-summary"
              aria-label="สรุปรายการรอรับเข้าคลัง"
            >
              <div className="staff-receive-summary__main">
                <span className="staff-receive-summary__icon" aria-hidden="true">
                  <PackageCheckIcon />
                </span>
                <div className="staff-receive-summary__text">
                  <div className="staff-receive-summary__count-row">
                    <span className="staff-receive-summary__count">
                      {purchaseItems.length}
                    </span>
                    <span className="staff-receive-summary__label">
                      รายการรอเติม / รับเข้าคลัง
                    </span>
                  </div>
                  <span className="staff-receive-summary__sub">
                    กด “รับเข้าคลัง” เมื่อของมาส่ง หรือ “ยกเลิก” หากไม่ได้ซื้อสินค้ามา
                  </span>
                </div>
              </div>

              {filteredPurchaseItems.length > 0 && (
                <div className="staff-receive-summary__actions">
                  <button
                    type="button"
                    className={`multi-cancel-toggle-btn ${
                      selectMode === 'cancel' ? 'multi-cancel-toggle-btn--active' : ''
                    }`}
                    onClick={() => toggleSelectionMode('cancel')}
                  >
                    {selectMode === 'cancel' ? 'ปิดโหมดยกเลิก' : 'ยกเลิกหลายรายการ'}
                  </button>
                  <button
                    type="button"
                    className={`multi-receive-toggle-btn ${
                      selectMode === 'receive' ? 'multi-receive-toggle-btn--active' : ''
                    }`}
                    onClick={() => toggleSelectionMode('receive')}
                  >
                    {selectMode === 'receive' ? 'ปิดโหมดรับเข้า' : 'เลือกรับเข้า'}
                  </button>
                  <button
                    type="button"
                    className="staff-receive-all-btn"
                    onClick={() => {
                      setBulkError(null);
                      setBulkReceiveMode('all');
                      setBulkReceiveOpen(true);
                    }}
                  >
                    ✓ รับเข้าคลังทั้งหมด ({filteredPurchaseItems.length})
                  </button>
                </div>
              )}
            </section>

            {selectMode !== 'none' && filteredPurchaseItems.length > 0 && (
              <div
                className={
                  selectMode === 'receive' ? 'multi-receive-bar' : 'multi-cancel-bar'
                }
                role="region"
                aria-label={
                  selectMode === 'receive'
                    ? 'แถบเลือกรับสินค้าเข้าคลังหลายรายการ'
                    : 'แถบยกเลิกหลายรายการ'
                }
              >
                <div className="multi-cancel-bar__left">
                  <button
                    type="button"
                    className="multi-cancel-bar__select-all"
                    onClick={handleToggleSelectAllVisible}
                  >
                    <span
                      className={`multi-select-checkbox ${
                        selectMode === 'receive' ? 'multi-select-checkbox--green' : ''
                      } ${allVisibleSelected ? 'multi-select-checkbox--checked' : ''}`}
                      aria-hidden="true"
                    >
                      {allVisibleSelected ? '✓' : ''}
                    </span>
                    <span>เลือกทั้งหมด ({filteredPurchaseItems.length})</span>
                  </button>
                  <span
                    className={
                      selectMode === 'receive'
                        ? 'multi-receive-bar__count'
                        : 'multi-cancel-bar__count'
                    }
                  >
                    เลือกแล้ว {selectedPurchaseItems.length} รายการ
                  </span>
                </div>

                <div className="multi-cancel-bar__actions">
                  <button
                    type="button"
                    className="multi-cancel-bar__exit"
                    onClick={closeSelectionMode}
                  >
                    ปิด
                  </button>
                  {selectMode === 'receive' ? (
                    <button
                      type="button"
                      className="multi-receive-bar__confirm"
                      disabled={selectedPurchaseItems.length === 0}
                      onClick={() => {
                        setBulkError(null);
                        setBulkReceiveMode('selected');
                        setBulkReceiveOpen(true);
                      }}
                    >
                      ✓ รับเข้าที่เลือก ({selectedPurchaseItems.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="multi-cancel-bar__confirm"
                      disabled={selectedPurchaseItems.length === 0}
                      onClick={() => {
                        setBulkCancelError(null);
                        setBulkCancelOpen(true);
                      }}
                    >
                      ยกเลิกที่เลือก ({selectedPurchaseItems.length})
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Search + Export Row & Source Filter Chips */}
            <section className="staff-receive-controls" aria-label="ค้นหาและตัวกรอง">
              {searchExportBar}

              <div className="staff-receive-chips" role="group" aria-label="กรองที่มา">
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    sourceFilter === 'all' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setSourceFilter('all')}
                >
                  ทั้งหมด ({purchaseCounts.all})
                </button>
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    sourceFilter === 'restock' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setSourceFilter('restock')}
                >
                  เติมสต๊อก ({purchaseCounts.restock})
                </button>
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    sourceFilter === 'request' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setSourceFilter('request')}
                >
                  คำขอพนักงาน ({purchaseCounts.request})
                </button>
              </div>
            </section>

            {/* Purchase / Receive List Card */}
            <section className="staff-receive-card" aria-label="ตารางรายการซื้อ">
              <div className="staff-receive-card__head">
                <span>สินค้า</span>
                <span>จำนวน / รับเข้าคลัง</span>
              </div>

              {filteredPurchaseItems.length === 0 ? (
                <div className="staff-receive-empty">
                  {searchQuery.trim() || sourceFilter !== 'all'
                    ? 'ไม่พบรายการที่ตรงกับตัวกรอง'
                    : 'ยังไม่มีรายการที่ต้องเติมหรือรอรับเข้าคลังในขณะนี้'}
                </div>
              ) : (
                <ul className="staff-receive-list">
                  {filteredPurchaseItems.map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    const isSelectable = selectMode !== 'none';
                    return (
                      <li
                        key={item.id}
                        className={`staff-receive-row ${
                          isSelectable ? 'staff-receive-row--selectable' : ''
                        } ${
                          selectMode === 'receive' && isSelected
                            ? 'staff-receive-row--selected-receive'
                            : selectMode === 'cancel' && isSelected
                              ? 'staff-receive-row--selected'
                              : ''
                        }`}
                        onClick={
                          isSelectable ? () => handleToggleSelectId(item.id) : undefined
                        }
                      >
                        <div className="staff-receive-row__left">
                          {isSelectable && (
                            <button
                              type="button"
                              className={`multi-select-checkbox ${
                                selectMode === 'receive'
                                  ? 'multi-select-checkbox--green'
                                  : ''
                              } ${isSelected ? 'multi-select-checkbox--checked' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSelectId(item.id);
                              }}
                              aria-pressed={isSelected}
                              aria-label={`เลือกรายการ ${item.productName}`}
                            >
                              {isSelected ? '✓' : ''}
                            </button>
                          )}

                          <div className="staff-receive-row__info">
                            <div className="staff-receive-row__title">
                              <strong>{item.productName}</strong>
                              <span
                                className={`staff-source-pill staff-source-pill--${item.sourceType}`}
                              >
                                {item.sourceLabel}
                              </span>
                              {item.linkedRequests && item.linkedRequests.length > 0 && (
                                <span className="staff-source-pill staff-source-pill--request">
                                  คำขอพนักงาน
                                </span>
                              )}
                            </div>
                            <span className="staff-receive-row__sub">{item.subDetail}</span>
                          </div>
                        </div>

                        <div className="staff-receive-row__actions">
                          <span className="staff-receive-row__qty">{item.quantityText}</span>
                          {!isSelectable && (
                            <div className="staff-receive-row__btns">
                              <button
                                type="button"
                                className="staff-cancel-btn"
                                onClick={() => handleOpenCancelModal(item)}
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                className="staff-receive-btn"
                                onClick={() => handleOpenReceiveModal(item)}
                              >
                                รับเข้าคลัง
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {skippedRestockProducts.length > 0 && (
              <section
                className="skipped-restock-bar"
                aria-label="รายการที่ยกเลิกรอบนี้"
              >
                <div className="skipped-restock-bar__head">
                  <span>
                    ยกเลิก/ข้ามรอบนี้ไว้ ({skippedRestockProducts.length} รายการ)
                  </span>
                  <button
                    type="button"
                    className="skipped-restock-bar__restore-all"
                    onClick={() => {
                      restoreAllSkippedRestockProducts();
                      setSkippedRev((rev) => rev + 1);
                      showToast('นำรายการที่ข้ามไว้กลับมาแสดงทั้งหมดแล้ว');
                    }}
                  >
                    คืนกลับทั้งหมด
                  </button>
                </div>
                <div className="skipped-restock-bar__chips">
                  {skippedRestockProducts.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      className="skipped-restock-chip"
                      onClick={() => {
                        restoreSkippedRestockProduct(prod.id);
                        setSkippedRev((rev) => rev + 1);
                        showToast(`คืน "${prod.name}" กลับสู่รายการรับเข้าคลังแล้ว`);
                      }}
                    >
                      <span>{prod.name}</span>
                      <span className="skipped-restock-chip__action">คืนกลับ</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          /* Tab 2: ประวัติการเปลี่ยนแปลง */
          <>
            {searchExportBar}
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
                  value={selectedStaffId}
                  options={staffSelectOptions}
                  onChange={setSelectedStaffId}
                  ariaLabel="กรองตามพนักงาน"
                  variant="card"
                />
              </div>
            </div>

            {/* 3 Category Filter Chips + Clear Logs Action */}
            <div className="changes-chips-row">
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
              </div>

              <button
                type="button"
                className="changes-clear-logs-btn"
                onClick={handleOpenClearLogs}
              >
                ล้างประวัติ
              </button>
            </div>

            {/* Date-Grouped Change Cards */}
            {groupedHistory.length === 0 ? (
              <div className="reports-empty-box">
                <p>ไม่พบประวัติการเปลี่ยนแปลงตามตัวกรองที่เลือก</p>
              </div>
            ) : (
              <div className="changes-day-list">
                {groupedHistory.map(([dateKey, items]) => (
                  <article key={dateKey} className="changes-day-card">
                    <h2 className="changes-day-card__header">
                      {formatThaiDateHeader(dateKey)} · {items.length} รายการ
                    </h2>

                    <ul className="changes-day-card__items">
                      {items.map((item) => {
                        const isQty =
                          item.actionType === 'adjust_qty' &&
                          typeof item.previousQuantity === 'number' &&
                          typeof item.newQuantity === 'number';
                        const delta = isQty
                          ? (item.newQuantity ?? 0) - (item.previousQuantity ?? 0)
                          : 0;
                        const deltaText =
                          delta > 0
                            ? `+${delta} ${item.unit || 'ชิ้น'}`
                            : `${delta} ${item.unit || 'ชิ้น'}`;

                        return (
                          <li key={item.id} className="change-entry">
                            <h3 className="change-entry__name">{item.productName}</h3>

                            {isQty && (
                              <>
                                <p className="change-entry__detail">
                                  <span>
                                    {item.previousQuantity} → {item.newQuantity}{' '}
                                    {item.unit || 'ชิ้น'}
                                  </span>
                                  <span
                                    className={`change-entry__delta ${
                                      delta > 0 ? 'change-entry__delta--pos' : ''
                                    }`}
                                  >
                                    {deltaText}
                                  </span>
                                </p>
                                <p className="change-entry__sub">
                                  เหลือ {item.newQuantity} {item.unit || 'ชิ้น'}
                                </p>
                                {item.detailNote && (
                                  <p className="change-entry__note-tag">
                                    {item.detailNote}
                                  </p>
                                )}
                              </>
                            )}

                            {item.actionType === 'update_status' && item.newStatus && (
                              <>
                                <p className="change-entry__detail">
                                  {item.previousStatus
                                    ? `${STATUS_LABELS[item.previousStatus]} → ${STATUS_LABELS[item.newStatus]}`
                                    : STATUS_LABELS[item.newStatus]}
                                </p>
                                {item.detailNote && (
                                  <p className="change-entry__note-tag">
                                    {item.detailNote}
                                  </p>
                                )}
                              </>
                            )}

                            {(item.actionType === 'add_product' ||
                              item.actionType === 'edit_product' ||
                              item.actionType === 'delete_product' ||
                              item.actionType === 'hide_product' ||
                              item.actionType === 'unhide_product') &&
                              item.detailNote && (
                                <p className="change-entry__multiline">
                                  {item.detailNote}
                                </p>
                              )}

                            <p className="change-entry__meta">
                              {item.timeLabel} · {item.actionLabel} · โดย{' '}
                              {item.actorName}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </section>
          </>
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

      <ClearStockLogsModal
        isOpen={clearLogsOpen}
        startDate={clearStartDate}
        endDate={clearEndDate}
        error={clearLogsError}
        isSubmitting={isClearingLogs}
        onChangeStartDate={(value) => {
          setClearStartDate(value);
          if (clearLogsError) setClearLogsError(null);
        }}
        onChangeEndDate={(value) => {
          setClearEndDate(value);
          if (clearLogsError) setClearLogsError(null);
        }}
        onClose={() => setClearLogsOpen(false)}
        onConfirm={() => void handleConfirmClearLogs()}
      />

      <TextReportModal
        report={textModal}
        copied={copiedInModal}
        onClose={() => setTextModal(null)}
        onDownload={handleDownloadTxtFromModal}
        onCopy={() => void handleCopyFromModal()}
      />

      <ReceivePurchaseModal
        item={receivingItem}
        isSubmitting={isReceiving}
        errorMessage={receiveError}
        onClose={() => {
          if (!isReceiving) {
            setReceivingItem(null);
            setReceiveError(null);
          }
        }}
        onConfirm={handleConfirmReceive}
      />

      <CancelPurchaseModal
        item={cancellingItem}
        isSubmitting={isCancelling}
        errorMessage={cancelError}
        onClose={() => {
          if (!isCancelling) {
            setCancellingItem(null);
            setCancelError(null);
          }
        }}
        onConfirm={handleConfirmCancelPurchase}
      />

      <BulkReceiveModal
        isOpen={bulkReceiveOpen}
        items={
          bulkReceiveMode === 'selected'
            ? selectedPurchaseItems
            : filteredPurchaseItems
        }
        mode={bulkReceiveMode}
        isSubmitting={isBulkReceiving}
        progress={bulkProgress}
        errorMessage={bulkError}
        onClose={() => {
          if (!isBulkReceiving) {
            setBulkReceiveOpen(false);
            setBulkError(null);
          }
        }}
        onConfirm={handleConfirmBulkReceive}
      />

      <BulkCancelPurchaseModal
        isOpen={bulkCancelOpen}
        items={selectedPurchaseItems}
        isSubmitting={isBulkCancelling}
        progress={bulkCancelProgress}
        errorMessage={bulkCancelError}
        onClose={() => {
          if (!isBulkCancelling) {
            setBulkCancelOpen(false);
            setBulkCancelError(null);
          }
        }}
        onConfirm={handleConfirmBulkCancel}
      />

      {toastMessage && (
        <div className="admin-reports-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
