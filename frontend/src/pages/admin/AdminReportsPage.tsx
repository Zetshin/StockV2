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
  PdfFileIcon,
  TxtFileIcon,
  XlsFileIcon,
} from '../../components/admin/ReportIcons';
import TextReportModal, {
  type TextReportPayload,
} from '../../components/admin/TextReportModal';
import ReceivePurchaseModal, {
  type PurchaseListItem,
  type ReceivePurchasePayload,
} from '../../components/admin/ReceivePurchaseModal';
import {
  deleteStockLogsByRangeApi,
  fetchAllStockHistory,
  formatThaiDateHeader,
} from '../../services/historyService';
import {
  createProductApi,
  fetchProducts,
  filterVisibleProducts,
  setProductsHidden,
  updateProductQuantityApi,
  updateProductStatusApi,
} from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  copyTextToClipboard,
  exportReportToExcel,
  exportReportToPdf,
  exportReportToTxt,
} from '../../services/reportExportService';
import {
  fetchAllRequests,
  markProductRequestPurchasedApi,
} from '../../services/requestService';
import { incrementUnitUsage, loadUnits } from '../../services/unitService';
import { fetchManagedUsers } from '../../services/userService';
import type { StockHistoryEntry } from '../../types/history';
import type { ManagedUser } from '../../types/managedUser';
import { getProductStatus, STATUS_LABELS, type Product } from '../../types/product';
import type { ProductRequest } from '../../types/request';
import './AdminReportsPage.css';

type ReportTab = 'purchase' | 'changes';
type ChangeCategoryChip = 'all' | 'stock' | 'manage';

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

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [textModal, setTextModal] = useState<TextReportPayload | null>(null);
  const [copiedInModal, setCopiedInModal] = useState(false);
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
    const state = location.state as { highlightQuery?: string } | null;
    if (state?.highlightQuery) {
      setActiveTab('purchase');
      setSearchQuery(state.highlightQuery);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Tab 1: Purchase list items (Restock products + Approved employee requests)
  const purchaseItems = useMemo<PurchaseListItem[]>(() => {
    const list: PurchaseListItem[] = [];

    for (const prod of filterVisibleProducts(products)) {
      const st = getProductStatus(prod);
      if (st === 'out' || st === 'low') {
        const needed =
          prod.trackingType === 'quantity'
            ? Math.max(1, prod.minStock - prod.quantity)
            : 1;
        list.push({
          id: `restock-${prod.id}`,
          sourceType: 'restock',
          productName: prod.name,
          sourceLabel: 'เติมสต๊อก',
          quantityText:
            prod.trackingType === 'quantity'
              ? `${needed} ${prod.unit}`
              : STATUS_LABELS[st],
          suggestedQuantity: needed,
          unit: prod.unit,
          subDetail:
            prod.trackingType === 'quantity'
              ? `คงเหลือ ${prod.quantity} / ขั้นต่ำ ${prod.minStock} ${prod.unit} · ${STATUS_LABELS[st]}`
              : `สถานะปัจจุบัน: ${STATUS_LABELS[st]}`,
          product: prod,
        });
      }
    }

    for (const req of requests) {
      if (
        req.status === 'approved' &&
        !req.isPurchased &&
        req.approvedStatusText !== 'จัดซื้อแล้ว'
      ) {
        const normalizedReqName = req.productName.trim().toLowerCase();
        const matchedProduct = products.find(
          (prod) => prod.name.trim().toLowerCase() === normalizedReqName,
        );
        list.push({
          id: `req-${req.id}`,
          sourceType: 'request',
          productName: req.productName,
          sourceLabel: 'คำขอพนักงาน',
          quantityText: `${req.quantity} ${req.unit}`,
          suggestedQuantity: Math.max(1, req.quantity || 1),
          unit: req.unit,
          subDetail: `ขอโดย ${req.requesterName}${req.reason ? ` · ${req.reason}` : ''}`,
          request: req,
          matchedProduct,
        });
      }
    }

    return list;
  }, [products, requests]);

  const handleOpenReceiveModal = (item: PurchaseListItem) => {
    setReceiveError(null);
    setReceivingItem(item);
  };

  const handleConfirmReceive = async (payload: ReceivePurchasePayload) => {
    if (!receivingItem || isReceiving) return;
    setIsReceiving(true);
    setReceiveError(null);

    try {
      if (receivingItem.sourceType === 'restock' && receivingItem.product) {
        const prod = receivingItem.product;
        const logNote = payload.note || 'รับเข้าคลังจากรายการซื้อ';

        if (prod.trackingType === 'quantity') {
          const nextQty = Number(
            (prod.quantity + payload.receivedQuantity).toFixed(2),
          );
          await updateProductQuantityApi(prod.id, nextQty, logNote);
          showToast(
            `รับ "${prod.name}" เข้าคลังแล้ว (+${payload.receivedQuantity} ${prod.unit} · คงเหลือ ${nextQty} ${prod.unit})`,
          );
        } else {
          await updateProductStatusApi(prod.id, payload.targetStatus, logNote);
          showToast(
            `รับ "${prod.name}" เข้าคลังแล้ว (สถานะ: ${STATUS_LABELS[payload.targetStatus]})`,
          );
        }
      } else if (receivingItem.sourceType === 'request' && receivingItem.request) {
        const req = receivingItem.request;
        const logNote =
          payload.note || `รับเข้าคลังจากคำขอพนักงาน (${req.requesterName})`;
        let stockSummary = '';

        if (payload.syncToInventory) {
          const matched = receivingItem.matchedProduct;
          if (matched) {
            if (matched.isHidden) {
              setProductsHidden(products, [matched.id], false);
            }
            if (matched.trackingType === 'quantity') {
              const nextQty = Number(
                (matched.quantity + payload.receivedQuantity).toFixed(2),
              );
              await updateProductQuantityApi(matched.id, nextQty, logNote);
              stockSummary = `บวกคลังเดิม +${payload.receivedQuantity} ${matched.unit} (คงเหลือ ${nextQty})`;
            } else {
              await updateProductStatusApi(
                matched.id,
                payload.targetStatus,
                logNote,
              );
              stockSummary = `อัปเดตสถานะเป็น ${STATUS_LABELS[payload.targetStatus]}`;
            }
          } else {
            await createProductApi(
              {
                name: payload.productName,
                category: payload.category,
                trackingType: payload.trackingType,
                quantity: payload.receivedQuantity,
                minStock: payload.minStock,
                unit: payload.unit,
                manualStatus: payload.targetStatus,
              },
              logNote,
            );
            if (payload.trackingType === 'quantity' && payload.unit.trim()) {
              incrementUnitUsage(loadUnits(), payload.unit.trim());
            }
            stockSummary =
              payload.trackingType === 'quantity'
                ? `เพิ่มสินค้าใหม่ ${payload.receivedQuantity} ${payload.unit}`
                : `เพิ่มสินค้าใหม่ (${STATUS_LABELS[payload.targetStatus]})`;
          }
        }

        await markProductRequestPurchasedApi(
          req.id,
          payload.note || 'จัดซื้อและรับสินค้าเข้าคลังเรียบร้อยแล้ว',
        );

        showToast(
          stockSummary
            ? `รับ "${req.productName}" เข้าคลัง (${stockSummary}) และปิดคำขอแล้ว`
            : `ปิดคำขอ "${req.productName}" เป็นจัดซื้อแล้ว`,
        );
      }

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

  const filteredPurchaseItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return purchaseItems;
    return purchaseItems.filter((item) =>
      `${item.productName} ${item.sourceLabel} ${item.quantityText}`
        .toLowerCase()
        .includes(query),
    );
  }, [purchaseItems, searchQuery]);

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
              <span>จำนวน / รับเข้าคลัง</span>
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
                      <div className="purchase-table-row__title">
                        <strong>{item.productName}</strong>
                        <span
                          className={`purchase-source-pill purchase-source-pill--${item.sourceType}`}
                        >
                          {item.sourceLabel}
                        </span>
                      </div>
                      <span className="purchase-table-row__sub">{item.subDetail}</span>
                    </div>

                    <div className="purchase-table-row__actions">
                      <span className="purchase-table-row__qty">{item.quantityText}</span>
                      <button
                        type="button"
                        className="purchase-receive-btn"
                        onClick={() => handleOpenReceiveModal(item)}
                      >
                        รับเข้าคลัง
                      </button>
                    </div>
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

      {toastMessage && (
        <div className="admin-reports-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
