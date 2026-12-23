import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import CustomSelect, { type CustomSelectOption } from '../../components/CustomSelect';
import ClearStockLogsModal from '../../components/admin/ClearStockLogsModal';
import DateRangeCalendarModal, {
  formatThaiBERangeLabel,
} from '../../components/admin/DateRangeCalendarModal';
import ExportDropdown from '../../components/ExportDropdown';
import {
  DayGroupSkeletonList,
  ListRowSkeletonList,
} from '../../components/SkeletonLoader';
import {
  CalendarIcon,
  ChevronDownIcon,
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
import {
  fetchProducts,
  filterVisibleProducts,
  HIDDEN_PRODUCTS_CHANGE_EVENT,
} from '../../services/productService';
import {
  buildPurchaseList,
  SKIPPED_RESTOCK_CHANGE_EVENT,
} from '../../services/purchaseListService';
import { useRealtimeSync } from '../../services/realtimeService';
import { useAuth } from '../../context/AuthContext';
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator';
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
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type StockStatus,
} from '../../types/product';
import type { ProductRequest } from '../../types/request';
import './AdminReportsPage.css';
import '../user/StaffReceivePage.css';

type ReportTab = 'purchase' | 'products' | 'changes';
type ChangeCategoryChip = 'all' | 'stock' | 'manage';
type PurchaseSourceFilter = 'all' | 'restock' | 'request';
type ProductReportStatusFilter = 'all' | StockStatus;
type ProductReportSort = 'status' | 'qty_asc' | 'qty_desc';

const STATUS_SORT_WEIGHT: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  in_stock: 2,
};

const STANDARD_CATEGORY_ORDER = ['เครื่องดื่ม', 'ของใช้', 'ขนม', 'อาหาร'];

const PRODUCT_SORT_OPTIONS: CustomSelectOption<ProductReportSort>[] = [
  { value: 'status', label: 'สถานะ (ต้องเติมก่อน)' },
  { value: 'qty_asc', label: 'คงเหลือน้อย → มาก' },
  { value: 'qty_desc', label: 'คงเหลือมาก → น้อย' },
];

const PRODUCT_SORT_LABELS: Record<ProductReportSort, string> = {
  status: 'สถานะ (ต้องเติมก่อน)',
  qty_asc: 'คงเหลือน้อย → มาก',
  qty_desc: 'คงเหลือมาก → น้อย',
};

function getProductStatusBadgeTone(status: StockStatus): PdfBadgeTone {
  switch (status) {
    case 'in_stock':
      return 'green';
    case 'low':
      return 'amber';
    case 'out':
      return 'red';
  }
}

function countProductStatuses(items: Product[]): {
  all: number;
  in_stock: number;
  low: number;
  out: number;
} {
  let in_stock = 0;
  let low = 0;
  let out = 0;
  for (const item of items) {
    const st = getProductStatus(item);
    if (st === 'in_stock') in_stock += 1;
    else if (st === 'low') low += 1;
    else out += 1;
  }
  return { all: items.length, in_stock, low, out };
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

  // All-products tab filters
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productStatusFilter, setProductStatusFilter] =
    useState<ProductReportStatusFilter>('all');
  const [productSort, setProductSort] = useState<ProductReportSort>('status');
  const [includeHiddenProducts, setIncludeHiddenProducts] = useState(false);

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
  const [textModal, setTextModal] = useState<TextReportPayload | null>(null);
  const [copiedInModal, setCopiedInModal] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [historyEntries, setHistoryEntries] = useState<StockHistoryEntry[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [isLoadingBase, setIsLoadingBase] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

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
    } finally {
      setIsLoadingBase(false);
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
    } finally {
      setIsLoadingHistory(false);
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
    const onHiddenChange = () => {
      void refreshBaseData();
    };
    window.addEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
    window.addEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, onHiddenChange);
    return () => {
      window.removeEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
      window.removeEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, onHiddenChange);
    };
  }, [refreshBaseData]);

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

  // Tab 1: Purchase list items (Restock products merged with Approved employee requests — zero duplicates)
  const purchaseItems = useMemo<PurchaseListItem[]>(
    () => buildPurchaseList(products, requests),
    [products, requests, skippedRev],
  );

  // Tab 2: All products report dataset
  const activeProducts = useMemo(() => filterVisibleProducts(products), [products]);
  const hiddenProductsCount = products.length - activeProducts.length;
  const scopedAllProducts = useMemo(
    () => (includeHiddenProducts ? products : activeProducts),
    [includeHiddenProducts, products, activeProducts],
  );

  const productCategoryOptions = useMemo<CustomSelectOption<string>[]>(() => {
    const counts = new Map<string, number>();
    for (const item of scopedAllProducts) {
      const label = getDisplayCategoryLabel(item);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    const sortedLabels = Array.from(counts.keys()).sort((a, b) => {
      if (a === 'ไม่ระบุ' && b !== 'ไม่ระบุ') return 1;
      if (b === 'ไม่ระบุ' && a !== 'ไม่ระบุ') return -1;
      const idxA = STANDARD_CATEGORY_ORDER.indexOf(a);
      const idxB = STANDARD_CATEGORY_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b, 'th');
    });

    return [
      { value: 'all', label: `หมวดหมู่ทั้งหมด (${scopedAllProducts.length})` },
      ...sortedLabels.map((label) => ({
        value: label,
        label: `${label} (${counts.get(label) ?? 0})`,
      })),
    ];
  }, [scopedAllProducts]);

  useEffect(() => {
    if (
      productCategoryFilter !== 'all' &&
      !productCategoryOptions.some((opt) => opt.value === productCategoryFilter)
    ) {
      setProductCategoryFilter('all');
    }
  }, [productCategoryFilter, productCategoryOptions]);

  useEffect(() => {
    if (hiddenProductsCount === 0 && includeHiddenProducts) {
      setIncludeHiddenProducts(false);
    }
  }, [hiddenProductsCount, includeHiddenProducts]);

  const categoryScopedProducts = useMemo(() => {
    if (productCategoryFilter === 'all') return scopedAllProducts;
    return scopedAllProducts.filter(
      (item) => getDisplayCategoryLabel(item) === productCategoryFilter,
    );
  }, [scopedAllProducts, productCategoryFilter]);

  const productStatusCounts = useMemo(
    () => countProductStatuses(categoryScopedProducts),
    [categoryScopedProducts],
  );

  const filteredAllProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = categoryScopedProducts.filter((item) => {
      const status = getProductStatus(item);
      if (productStatusFilter !== 'all' && status !== productStatusFilter) {
        return false;
      }
      if (query) {
        const text = [
          item.name,
          getDisplayCategoryLabel(item),
          item.unit,
          STATUS_LABELS[status],
          item.trackingType === 'quantity' ? 'นับจำนวน' : 'ติดตามสถานะ',
          item.isHidden ? 'ไม่ใช้งาน' : '',
        ]
          .join(' ')
          .toLowerCase();
        return text.includes(query);
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (productSort === 'qty_asc' || productSort === 'qty_desc') {
        const aIsQty = a.trackingType === 'quantity';
        const bIsQty = b.trackingType === 'quantity';
        if (aIsQty !== bIsQty) return aIsQty ? -1 : 1;
        if (aIsQty && bIsQty && a.quantity !== b.quantity) {
          return productSort === 'qty_asc'
            ? a.quantity - b.quantity
            : b.quantity - a.quantity;
        }
        return (
          STATUS_SORT_WEIGHT[getProductStatus(a)] -
            STATUS_SORT_WEIGHT[getProductStatus(b)] ||
          a.name.localeCompare(b.name, 'th')
        );
      }
      return (
        STATUS_SORT_WEIGHT[getProductStatus(a)] -
          STATUS_SORT_WEIGHT[getProductStatus(b)] ||
        a.name.localeCompare(b.name, 'th')
      );
    });
  }, [categoryScopedProducts, productStatusFilter, searchQuery, productSort]);

  const reportTabsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.reports-tab--active', axis: 'x' },
    [activeTab, purchaseItems.length, scopedAllProducts.length],
  );

  const purchaseChipsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.staff-receive-chip--active', axis: 'both' },
    [activeTab, sourceFilter, purchaseItems.length],
  );

  const productsChipsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.staff-receive-chip--active', axis: 'both' },
    [
      activeTab,
      productStatusFilter,
      productCategoryFilter,
      includeHiddenProducts,
      productStatusCounts.all,
      productStatusCounts.in_stock,
      productStatusCounts.low,
      productStatusCounts.out,
    ],
  );

  const changesChipsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.changes-chip--active', axis: 'both' },
    [activeTab, categoryChip],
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

  // Tab 3: Client-side category & keyword filter on server-filtered history entries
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

    if (activeTab === 'products') {
      const counts = countProductStatuses(filteredAllProducts);
      const filterParts: string[] = [];
      if (productCategoryFilter !== 'all') {
        filterParts.push(`หมวดหมู่: ${productCategoryFilter}`);
      }
      if (productStatusFilter !== 'all') {
        filterParts.push(`สถานะ: ${STATUS_LABELS[productStatusFilter]}`);
      }
      if (includeHiddenProducts) {
        filterParts.push('รวมสินค้าไม่ใช้งาน');
      }
      if (searchQuery.trim()) {
        filterParts.push(`คำค้นหา: "${searchQuery.trim()}"`);
      }

      const lines: string[] = [
        'รายงานสินค้าทั้งหมด - SiamIT Stock',
        `ทั้งหมด ${filteredAllProducts.length} รายการ (มีพอ ${counts.in_stock} · ใกล้หมด ${counts.low} · หมด ${counts.out})`,
      ];
      if (filterParts.length > 0) {
        lines.push(`เงื่อนไข: ${filterParts.join(' | ')}`);
      }
      lines.push('------------------------------');

      if (filteredAllProducts.length === 0) {
        lines.push('ไม่พบรายการสินค้าตามตัวกรองที่เลือก');
      } else {
        filteredAllProducts.forEach((product, index) => {
          const category = getDisplayCategoryLabel(product);
          const status = STATUS_LABELS[getProductStatus(product)];
          const qtyDetail =
            product.trackingType === 'quantity'
              ? `คงเหลือ ${product.quantity} ${product.unit} (ขั้นต่ำ ${product.minStock} ${product.unit})`
              : 'ติดตามตามสถานะ';
          const hiddenTag = product.isHidden ? ' [ไม่ใช้งาน]' : '';
          lines.push(
            `${index + 1}. ${product.name}${hiddenTag} [${category}] — ${qtyDetail} · สถานะ: ${status}`,
          );
        });
      }

      return {
        title: 'ส่งออกข้อความ: สินค้าทั้งหมด',
        content: lines.join('\n'),
        filename: 'siamit-all-products.txt',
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

    if (activeTab === 'products') {
      const counts = countProductStatuses(filteredAllProducts);
      const filterSummary: string[] = [];
      if (productCategoryFilter !== 'all') {
        filterSummary.push(`หมวดหมู่: ${productCategoryFilter}`);
      }
      if (productStatusFilter !== 'all') {
        filterSummary.push(`สถานะ: ${STATUS_LABELS[productStatusFilter]}`);
      }
      if (productSort !== 'status') {
        filterSummary.push(`เรียงตาม: ${PRODUCT_SORT_LABELS[productSort]}`);
      }
      if (includeHiddenProducts) {
        filterSummary.push('รวมสินค้าไม่ใช้งาน');
      }
      if (searchQuery.trim()) {
        filterSummary.push(`คำค้นหา: "${searchQuery.trim()}"`);
      }

      const title = 'รายงานสินค้าทั้งหมด';
      const subtitleBase = `ทั้งหมด ${filteredAllProducts.length} รายการ (มีพอ ${counts.in_stock} · ใกล้หมด ${counts.low} · หมด ${counts.out})`;
      const subtitle =
        filterSummary.length > 0
          ? `${subtitleBase} · ${filterSummary.join(' · ')}`
          : subtitleBase;

      if (format === 'xls') {
        const headers = [
          'ลำดับ',
          'ชื่อสินค้า',
          'หมวดหมู่',
          'รูปแบบการนับ',
          'คงเหลือ',
          'ขั้นต่ำ',
          'หน่วยนับ',
          'สถานะ',
          ...(includeHiddenProducts ? ['การใช้งาน'] : []),
        ];
        const rows = filteredAllProducts.map((product, index) => {
          const isQty = product.trackingType === 'quantity';
          const status = getProductStatus(product);
          const row = [
            String(index + 1),
            product.name,
            getDisplayCategoryLabel(product),
            isQty ? 'นับจำนวน' : 'ติดตามสถานะ',
            isQty ? String(product.quantity) : '-',
            isQty ? String(product.minStock) : '-',
            isQty ? product.unit : '-',
            STATUS_LABELS[status],
          ];
          if (includeHiddenProducts) {
            row.push(product.isHidden ? 'ไม่ใช้งาน' : 'ใช้งานอยู่');
          }
          return row;
        });

        exportReportToExcel(title, subtitle, headers, rows, 'siamit-all-products.xls');
        showToast('ดาวน์โหลดไฟล์สินค้าทั้งหมด (.xls) เรียบร้อยแล้ว');
      } else {
        const opened = exportFormattedReportToPdf({
          documentTag: 'รายงานสินค้าคงคลัง',
          title,
          subtitle: 'สรุปรายการสินค้า จำนวนคงเหลือ และสถานะสต๊อกทั้งหมดในระบบ',
          printedBy: user?.name,
          filterSummary,
          summaryItems: [
            {
              label: 'สินค้าทั้งหมด',
              value: `${filteredAllProducts.length} รายการ`,
              tone: 'slate',
            },
            {
              label: 'สถานะมีพอ',
              value: `${counts.in_stock} รายการ`,
              tone: 'green',
            },
            {
              label: 'ใกล้หมด / หมด',
              value: `${counts.low} / ${counts.out} รายการ`,
              tone: counts.out > 0 ? 'red' : 'amber',
            },
          ],
          columns: [
            { label: 'ลำดับ', width: '46px', align: 'center' },
            { label: 'สินค้า', align: 'left' },
            { label: 'หมวดหมู่', width: '104px', align: 'center' },
            { label: 'คงเหลือ', width: '98px', align: 'right' },
            { label: 'ขั้นต่ำ', width: '82px', align: 'right' },
            { label: 'สถานะ', width: '88px', align: 'center' },
          ],
          rows: filteredAllProducts.map((product, idx) => {
            const status = getProductStatus(product);
            const isQty = product.trackingType === 'quantity';
            const statusBadges: PdfBadge[] = [
              {
                text: STATUS_LABELS[status],
                tone: getProductStatusBadgeTone(status),
              },
            ];
            const subNotes: string[] = [isQty ? 'นับจำนวน' : 'ติดตามตามสถานะ'];
            if (product.isHidden) {
              subNotes.push('ไม่ใช้งาน');
            }

            return [
              { text: String(idx + 1), align: 'center', nowrap: true },
              {
                text: product.name,
                subText: subNotes.join(' · '),
                emphasis: true,
              },
              {
                text: '',
                badges: [{ text: getDisplayCategoryLabel(product), tone: 'slate' }],
                align: 'center',
              },
              {
                text: isQty ? `${product.quantity} ${product.unit}` : 'ตามสถานะ',
                align: 'right',
                emphasis: isQty,
                nowrap: true,
              },
              {
                text: isQty ? `${product.minStock} ${product.unit}` : '-',
                align: 'right',
                nowrap: true,
              },
              {
                text: '',
                badges: statusBadges,
                align: 'center',
              },
            ];
          }),
          emptyMessage: 'ไม่พบรายการสินค้าตามเงื่อนไขที่เลือก',
          footerNote: 'เอกสารสรุปรายการสินค้าทั้งหมดจากระบบ SiamIT Stock',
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

  const searchPlaceholder =
    activeTab === 'purchase'
      ? 'ค้นหาชื่อสินค้า หรือชื่อผู้ขอ...'
      : activeTab === 'products'
        ? 'ค้นหาชื่อสินค้า หมวดหมู่ หรือหน่วยนับ...'
        : 'ค้นหาชื่อสินค้า';

  const searchAriaLabel =
    activeTab === 'purchase'
      ? 'ค้นหาชื่อสินค้า หรือชื่อผู้ขอ'
      : activeTab === 'products'
        ? 'ค้นหาชื่อสินค้า หมวดหมู่ หรือหน่วยนับ'
        : 'ค้นหาชื่อสินค้า';

  const searchExportBar = (
    <div className="reports-search-row">
      <div className="reports-search-box">
        <input
          type="search"
          className="reports-search-box__input"
          placeholder={searchPlaceholder}
          aria-label={searchAriaLabel}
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

      <ExportDropdown
        onExportText={handleOpenTextExport}
        onExportExcel={() => handleExport('xls')}
        onExportPdf={() => handleExport('pdf')}
        closeSignal={activeTab}
      />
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
              : activeTab === 'products'
                ? 'สรุปรายการสินค้าทั้งหมดในคลัง พร้อมจำนวนคงเหลือและสถานะสำหรับส่งออกข้อมูล'
                : 'ตรวจสอบรายการย้อนหลังและส่งออกข้อมูล'}
          </p>
        </header>

        {/* Main 3-Tab Switcher */}
        <div
          ref={reportTabsIndicator.containerRef}
          className={`reports-tabs sliding-track ${
            reportTabsIndicator.isReady ? 'reports-tabs--has-indicator' : ''
          }`}
          role="tablist"
          aria-label="ประเภทรายงาน"
          data-tour="reports-tabs"
        >
          <span
            aria-hidden="true"
            className={`sliding-pill sliding-pill--blue ${
              reportTabsIndicator.isAnimated ? 'sliding-pill--animated' : ''
            } ${reportTabsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
            style={reportTabsIndicator.indicatorStyle}
          />
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'purchase'}
            data-tour="reports-tab-purchase"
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
            aria-selected={activeTab === 'products'}
            data-tour="reports-tab-products"
            className={`reports-tab ${
              activeTab === 'products' ? 'reports-tab--active' : ''
            }`}
            onClick={() => setActiveTab('products')}
          >
            สินค้าทั้งหมด ({scopedAllProducts.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'changes'}
            data-tour="reports-tab-changes"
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
          <div key="tab-purchase" className="reports-tab-panel tab-panel-transition">
            <div
              ref={purchaseChipsIndicator.containerRef}
              className={`staff-receive-chips sliding-track ${
                purchaseChipsIndicator.isReady ? 'staff-receive-chips--has-indicator' : ''
              }`}
              role="group"
              aria-label="กรองที่มา"
            >
              <span
                aria-hidden="true"
                className={`sliding-pill sliding-pill--navy sliding-pill--round ${
                  purchaseChipsIndicator.isAnimated ? 'sliding-pill--animated' : ''
                } ${purchaseChipsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
                style={purchaseChipsIndicator.indicatorStyle}
              />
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

              <div key={sourceFilter} className="tab-panel-transition">
              {isLoadingBase ? (
                <ListRowSkeletonList count={4} label="กำลังโหลดรายการซื้อ..." />
              ) : filteredPurchaseItems.length === 0 ? (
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
              </div>
            </section>
          </div>
        ) : activeTab === 'products' ? (
          /* Tab 2: สินค้าทั้งหมด (Full inventory summary & export) */
          <div key="tab-products" className="reports-tab-panel tab-panel-transition">
            <div className="changes-filter-grid" data-tour="reports-products-filters">
              <div className="changes-filter-col">
                <label htmlFor="report-product-category" className="changes-filter-label">
                  หมวดหมู่
                </label>
                <CustomSelect
                  id="report-product-category"
                  value={productCategoryFilter}
                  options={productCategoryOptions}
                  onChange={setProductCategoryFilter}
                  ariaLabel="กรองตามหมวดหมู่สินค้า"
                  variant="card"
                />
              </div>

              <div className="changes-filter-col">
                <label htmlFor="report-product-sort" className="changes-filter-label">
                  เรียงลำดับ
                </label>
                <CustomSelect
                  id="report-product-sort"
                  value={productSort}
                  options={PRODUCT_SORT_OPTIONS}
                  onChange={setProductSort}
                  ariaLabel="เรียงลำดับสินค้า"
                  variant="card"
                />
              </div>
            </div>

            <div className="changes-chips-row">
              <div
                ref={productsChipsIndicator.containerRef}
                className={`staff-receive-chips sliding-track ${
                  productsChipsIndicator.isReady ? 'staff-receive-chips--has-indicator' : ''
                }`}
                role="group"
                aria-label="กรองตามสถานะสินค้า"
              >
                <span
                  aria-hidden="true"
                  className={`sliding-pill sliding-pill--navy sliding-pill--round ${
                    productsChipsIndicator.isAnimated ? 'sliding-pill--animated' : ''
                  } ${productsChipsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
                  style={productsChipsIndicator.indicatorStyle}
                />
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    productStatusFilter === 'all' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setProductStatusFilter('all')}
                >
                  ทั้งหมด ({productStatusCounts.all})
                </button>
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    productStatusFilter === 'in_stock' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setProductStatusFilter('in_stock')}
                >
                  มีพอ ({productStatusCounts.in_stock})
                </button>
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    productStatusFilter === 'low' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setProductStatusFilter('low')}
                >
                  ใกล้หมด ({productStatusCounts.low})
                </button>
                <button
                  type="button"
                  className={`staff-receive-chip ${
                    productStatusFilter === 'out' ? 'staff-receive-chip--active' : ''
                  }`}
                  onClick={() => setProductStatusFilter('out')}
                >
                  หมด ({productStatusCounts.out})
                </button>
              </div>

              {hiddenProductsCount > 0 && (
                <button
                  type="button"
                  className={`all-products-hidden-toggle ${
                    includeHiddenProducts ? 'all-products-hidden-toggle--active' : ''
                  }`}
                  aria-pressed={includeHiddenProducts}
                  onClick={() => setIncludeHiddenProducts((prev) => !prev)}
                >
                  {includeHiddenProducts
                    ? `ซ่อนไม่ใช้งาน (${hiddenProductsCount})`
                    : `รวมไม่ใช้งาน (${hiddenProductsCount})`}
                </button>
              )}
            </div>

            <section className="purchase-table-card" aria-label="ตารางรายการสินค้าทั้งหมด">
              <div className="purchase-table-head">
                <span>สินค้า ({filteredAllProducts.length} รายการ)</span>
                <span>คงเหลือ / สถานะ</span>
              </div>

              <div
                key={`${productCategoryFilter}-${productStatusFilter}-${productSort}-${includeHiddenProducts}`}
                className="tab-panel-transition"
              >
                {isLoadingBase ? (
                  <ListRowSkeletonList count={5} label="กำลังโหลดรายการสินค้าทั้งหมด..." />
                ) : filteredAllProducts.length === 0 ? (
                  <div className="reports-empty-inline">
                    {searchQuery.trim() ||
                    productCategoryFilter !== 'all' ||
                    productStatusFilter !== 'all'
                      ? 'ไม่พบรายการสินค้าที่ตรงกับตัวกรอง'
                      : 'ยังไม่มีรายการสินค้าในระบบ'}
                  </div>
                ) : (
                  <ul className="purchase-table-list">
                    {filteredAllProducts.map((product) => {
                      const status = getProductStatus(product);
                      const isQty = product.trackingType === 'quantity';
                      const categoryLabel = getDisplayCategoryLabel(product);

                      return (
                        <li
                          key={product.id}
                          className={`purchase-table-row all-products-row ${
                            product.isHidden ? 'all-products-row--hidden' : ''
                          }`}
                        >
                          <div className="purchase-table-row__left">
                            <div className="all-products-row__info">
                              <div className="purchase-table-row__title">
                                <strong className="all-products-row__name">
                                  {product.name}
                                </strong>
                                <span className="all-products-cat-pill">
                                  {categoryLabel}
                                </span>
                                {product.isHidden && (
                                  <span className="all-products-hidden-pill">
                                    ไม่ใช้งาน
                                  </span>
                                )}
                              </div>
                              <span className="all-products-row__sub">
                                {isQty
                                  ? `นับจำนวน · ขั้นต่ำ ${product.minStock} ${product.unit}`
                                  : 'ติดตามตามสถานะ'}
                              </span>
                            </div>
                          </div>

                          <div className="all-products-row__right">
                            {isQty ? (
                              <span className="purchase-table-row__qty">
                                {product.quantity} {product.unit}
                              </span>
                            ) : (
                              <span className="all-products-row__qty-muted">
                                ตามสถานะ
                              </span>
                            )}
                            <span
                              className={`all-products-status-pill all-products-status-pill--${status}`}
                            >
                              <span
                                className={`all-products-status-pill__dot all-products-status-pill__dot--${status}`}
                                aria-hidden="true"
                              />
                              <span>{STATUS_LABELS[status]}</span>
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Tab 3: ประวัติการเปลี่ยนแปลง */
          <section
            key="tab-changes"
            className="changes-section tab-panel-transition"
            aria-label="ประวัติการเปลี่ยนแปลงสต๊อก"
          >
            <div className="changes-filter-grid" data-tour="reports-changes-filters">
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
              <div
                ref={changesChipsIndicator.containerRef}
                className={`changes-chips sliding-track ${
                  changesChipsIndicator.isReady ? 'changes-chips--has-indicator' : ''
                }`}
                role="group"
                aria-label="กรองประเภทการเปลี่ยนแปลง"
              >
                <span
                  aria-hidden="true"
                  className={`sliding-pill sliding-pill--blue sliding-pill--round ${
                    changesChipsIndicator.isAnimated ? 'sliding-pill--animated' : ''
                  } ${changesChipsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
                  style={changesChipsIndicator.indicatorStyle}
                />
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
            {isLoadingHistory ? (
              <DayGroupSkeletonList count={2} label="กำลังโหลดประวัติการเปลี่ยนแปลง..." />
            ) : groupedHistory.length === 0 ? (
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
