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
import type { PurchaseListItem } from '../../components/admin/ReceivePurchaseModal';
import {
  deleteStockLogsByRangeApi,
  fetchAllStockHistory,
  formatThaiDateHeader,
} from '../../services/historyService';
import { fetchProducts } from '../../services/productService';
import {
  buildPurchaseList,
  SKIPPED_RESTOCK_CHANGE_EVENT,
} from '../../services/purchaseListService';
import { useRealtimeSync } from '../../services/realtimeService';
import { useAuth } from '../../context/AuthContext';
import {
  copyTextToClipboard,
  exportFormattedReportToPdf,
  exportReportToExcel,
  exportReportToTxt,
  type PdfBadge,
  type PdfBadgeTone,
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

function getHistoryBadgeTone(
  actionType: StockHistoryEntry['actionType'],
): PdfBadgeTone {
  switch (actionType) {
    case 'adjust_qty':
      return 'blue';
    case 'update_status':
      return 'purple';
    case 'add_product':
      return 'green';
    case 'edit_product':
      return 'amber';
    case 'delete_product':
      return 'red';
    default:
      return 'slate';
  }
}

export default function AdminReportsPage() {
  const { user } = useAuth();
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

  // Staff dropdown options backed by managed users (for server-side user_id filtering)
  const staffOptions = useMemo(() => {
    return [...managedUsers].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return a.name.localeCompare(b.name, 'th');
    });
  }, [managedUsers]);

  const staffSelectOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: 'all', label: 'พนักงานทั้งหมด' },
      ...staffOptions.map((staff) => ({
        value: staff.id,
        label: staff.isActive ? staff.name : `${staff.name} (ปิดใช้งาน)`,
      })),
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
        const restockCount = filteredPurchaseItems.filter(
          (item) => item.sourceType === 'restock',
        ).length;
        const requestCount = filteredPurchaseItems.filter(
          (item) =>
            item.sourceType === 'request' ||
            Boolean(item.linkedRequests && item.linkedRequests.length > 0),
        ).length;

        const filterSummary: string[] = [];
        if (sourceFilter !== 'all') {
          filterSummary.push(
            `ที่มา: ${sourceFilter === 'restock' ? 'เติมสต๊อก' : 'คำขอพนักงาน'}`,
          );
        }
        if (searchQuery.trim()) {
          filterSummary.push(`คำค้นหา: "${searchQuery.trim()}"`);
        }

        const opened = exportFormattedReportToPdf({
          documentTag: 'ใบรายการจัดซื้อ',
          title,
          subtitle: 'รวมรายการเติมสต๊อกและคำขอพนักงานที่อนุมัติแล้ว',
          printedBy: user?.name,
          filterSummary,
          summaryItems: [
            {
              label: 'รายการต้องซื้อทั้งหมด',
              value: `${filteredPurchaseItems.length} รายการ`,
              tone: 'slate',
            },
            {
              label: 'รายการเติมสต๊อก',
              value: `${restockCount} รายการ`,
              tone: 'blue',
            },
            {
              label: 'จากคำขอพนักงาน',
              value: `${requestCount} รายการ`,
              tone: 'amber',
            },
          ],
          columns: [
            { label: 'ลำดับ', width: '48px', align: 'center' },
            { label: 'สินค้า', align: 'left' },
            { label: 'ที่มา', width: '142px', align: 'center' },
            { label: 'จำนวนที่ต้องซื้อ', width: '116px', align: 'right' },
            { label: 'ตรวจสอบ', width: '64px', align: 'center' },
          ],
          rows: filteredPurchaseItems.map((item, idx) => {
            const badges: PdfBadge[] = [
              {
                text: item.sourceLabel,
                tone: item.sourceType === 'restock' ? 'blue' : 'amber',
              },
            ];
            if (item.linkedRequests && item.linkedRequests.length > 0) {
              badges.push({ text: 'คำขอพนักงาน', tone: 'amber' });
            }

            return [
              { text: String(idx + 1), align: 'center', nowrap: true },
              {
                text: item.productName,
                subText: item.subDetail,
                emphasis: true,
              },
              { text: '', badges, align: 'center' },
              {
                text: item.quantityText,
                align: 'right',
                emphasis: true,
                nowrap: true,
              },
              { text: '', checkbox: true, align: 'center' },
            ];
          }),
          emptyMessage: 'ไม่พบรายการที่ต้องจัดซื้อในขณะนี้',
          footerNote: 'กรุณาตรวจสอบจำนวนสินค้าให้ครบถ้วนก่อนบันทึกรับเข้าคลัง',
          showSignOff: true,
        });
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
      const stockAdjustCount = filteredHistory.filter(
        (item) =>
          item.actionType === 'adjust_qty' || item.actionType === 'update_status',
      ).length;
      const manageProductCount = filteredHistory.length - stockAdjustCount;

      const filterSummary: string[] = [rangeText, staffText];
      if (categoryChip !== 'all') {
        filterSummary.push(
          `ประเภท: ${categoryChip === 'stock' ? 'นับสต๊อก' : 'จัดการสินค้า'}`,
        );
      }
      if (searchQuery.trim()) {
        filterSummary.push(`คำค้นหา: "${searchQuery.trim()}"`);
      }

      const opened = exportFormattedReportToPdf({
        documentTag: 'ประวัติสต๊อก',
        title,
        subtitle: `${rangeText} · ${staffText}`,
        printedBy: user?.name,
        filterSummary,
        summaryItems: [
          {
            label: 'รายการทั้งหมด',
            value: `${filteredHistory.length} รายการ`,
            tone: 'slate',
          },
          {
            label: 'นับสต๊อก / ปรับสถานะ',
            value: `${stockAdjustCount} รายการ`,
            tone: 'blue',
          },
          {
            label: 'จัดการข้อมูลสินค้า',
            value: `${manageProductCount} รายการ`,
            tone: 'green',
          },
        ],
        columns: [
          { label: 'ลำดับ', width: '44px', align: 'center' },
          { label: 'วัน / เวลา', width: '110px', align: 'left' },
          { label: 'สินค้า', width: '132px', align: 'left' },
          { label: 'ประเภท', width: '96px', align: 'center' },
          { label: 'รายละเอียด', align: 'left' },
          { label: 'ผู้ดำเนินการ', width: '96px', align: 'left' },
        ],
        rows: filteredHistory.map((item, idx) => {
          const detailText = describeEntryForExport(item).replace(/->/g, '→');
          const hasExtraNote =
            (item.actionType === 'adjust_qty' ||
              item.actionType === 'update_status') &&
            Boolean(item.detailNote);

          return [
            { text: String(idx + 1), align: 'center', nowrap: true },
            {
              text: formatThaiDateHeader(item.dateKey),
              subText: item.timeLabel,
            },
            {
              text: item.productName,
              emphasis: true,
            },
            {
              text: '',
              badges: [
                {
                  text: item.actionLabel,
                  tone: getHistoryBadgeTone(item.actionType),
                },
              ],
              align: 'center',
            },
            {
              text: detailText,
              subText: hasExtraNote ? item.detailNote : undefined,
            },
            { text: item.actorName },
          ];
        }),
        emptyMessage: 'ไม่พบประวัติการเปลี่ยนแปลงตามตัวกรองที่เลือก',
        footerNote: 'เอกสารบันทึกประวัติการเปลี่ยนแปลงคลังสินค้า SiamIT Stock',
      });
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
              ? 'รวมรายการเติมสต๊อกและคำขอที่อนุมัติแล้ว สำหรับดูสรุปและส่งออกข้อมูล'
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

        {/* Search + Export Row */}
        {searchExportBar}

        {activeTab === 'purchase' ? (
          /* Tab 1: รายการซื้อ (Read-only summary & export; receive/cancel is on /admin/receive) */
          <>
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

            <section className="purchase-table-card" aria-label="ตารางรายการซื้อ">
              <div className="purchase-table-head">
                <span>สินค้า</span>
                <span>จำนวนที่ต้องซื้อ</span>
              </div>

              {filteredPurchaseItems.length === 0 ? (
                <div className="reports-empty-inline">
                  {searchQuery.trim() || sourceFilter !== 'all'
                    ? 'ไม่พบรายการที่ตรงกับตัวกรอง'
                    : 'ไม่พบรายการที่ต้องจัดซื้อในขณะนี้'}
                </div>
              ) : (
                <ul className="purchase-table-list">
                  {filteredPurchaseItems.map((item) => (
                    <li key={item.id} className="purchase-table-row">
                      <div className="purchase-table-row__left">
                        <div className="purchase-table-row__info">
                          <div className="purchase-table-row__title">
                            <strong>{item.productName}</strong>
                            <span
                              className={`purchase-source-pill purchase-source-pill--${item.sourceType}`}
                            >
                              {item.sourceLabel}
                            </span>
                            {item.linkedRequests && item.linkedRequests.length > 0 && (
                              <span className="purchase-source-pill purchase-source-pill--request">
                                คำขอพนักงาน
                              </span>
                            )}
                          </div>
                          <span className="purchase-table-row__sub">{item.subDetail}</span>
                        </div>
                      </div>

                      <div className="purchase-table-row__actions">
                        <span className="purchase-table-row__qty">{item.quantityText}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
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

      {toastMessage && (
        <div className="admin-reports-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
