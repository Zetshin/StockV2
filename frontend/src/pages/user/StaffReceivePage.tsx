import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import BulkCancelPurchaseModal from '../../components/admin/BulkCancelPurchaseModal';
import BulkReceiveModal from '../../components/admin/BulkReceiveModal';
import CancelPurchaseModal from '../../components/admin/CancelPurchaseModal';
import ExtraReceiveModal from '../../components/admin/ExtraReceiveModal';
import ReceivePurchaseModal, {
  type PurchaseListItem,
  type ReceivePurchasePayload,
} from '../../components/admin/ReceivePurchaseModal';
import ProductFormModal from '../../components/ProductFormModal';
import UserLayout from '../../components/UserLayout';
import { ListRowSkeletonList } from '../../components/SkeletonLoader';
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator';
import {
  fetchProducts,
  filterVisibleProducts,
  updateProductApi,
} from '../../services/productService';
import {
  addExtraPendingProducts,
  buildPurchaseList,
  cancelPurchaseItemAndSync,
  cancelPurchaseItemsBulk,
  clearExtraReceiveMeta,
  getSkippedRestockProducts,
  receivePurchaseItemAndSync,
  receivePurchaseItemsBulk,
  restoreAllSkippedRestockProducts,
  restoreSkippedRestockProduct,
  SKIPPED_RESTOCK_CHANGE_EVENT,
  type ExtraPendingProductInput,
} from '../../services/purchaseListService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  fetchAllRequests,
  fetchApprovedRequests,
} from '../../services/requestService';
import {
  getProductStatus,
  type Product,
  type ProductFormValues,
} from '../../types/product';
import type { ProductRequest } from '../../types/request';
import './UserProductsPage.css';
import './StaffReceivePage.css';

interface StaffReceivePageProps {
  mode?: 'staff' | 'admin';
}

type SourceFilter = 'all' | 'restock' | 'request';
type SelectionMode = 'none' | 'receive' | 'cancel';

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

export default function StaffReceivePage({
  mode = 'staff',
}: StaffReceivePageProps) {
  const isAdminMode = mode === 'admin';
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [approvedRequests, setApprovedRequests] = useState<ProductRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const [receivingItem, setReceivingItem] = useState<PurchaseListItem | null>(null);
  const [isReceiving, setIsReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const [cancellingItem, setCancellingItem] = useState<PurchaseListItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [bulkReceiveOpen, setBulkReceiveOpen] = useState(false);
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

  // Extra new products added to the receive list
  const [extraReceiveOpen, setExtraReceiveOpen] = useState(false);
  const [isExtraReceiving, setIsExtraReceiving] = useState(false);
  const [extraProgress, setExtraProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [extraError, setExtraError] = useState<string | null>(null);

  // Edit existing product directly from receive list row
  const [editingRowProduct, setEditingRowProduct] = useState<Product | null>(null);

  const [skippedRev, setSkippedRev] = useState(0);

  const chipIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.staff-receive-chip--active', axis: 'both' },
    [sourceFilter, products.length, approvedRequests.length, skippedRev],
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const refreshData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const [prods, reqs] = await Promise.all([
        fetchProducts(),
        isAdminMode ? fetchAllRequests() : fetchApprovedRequests(),
      ]);
      setProducts(prods);
      setApprovedRequests(reqs);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดรายการรับเข้าคลังได้',
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAdminMode]);

  useEffect(() => {
    void refreshData(true);
  }, [refreshData]);

  useRealtimeSync(['products', 'requests'], () => {
    void refreshData(false);
  });

  useEffect(() => {
    const onSkippedChange = () => setSkippedRev((rev) => rev + 1);
    window.addEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
    return () =>
      window.removeEventListener(SKIPPED_RESTOCK_CHANGE_EVENT, onSkippedChange);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const headerNotif = useMemo(() => {
    const visible = filterVisibleProducts(products);
    const urgentItems = visible.filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter(
      (item) => getProductStatus(item) === 'out',
    ).length;
    return { urgentItems, outCount };
  }, [products]);

  const purchaseItems = useMemo<PurchaseListItem[]>(
    () => buildPurchaseList(products, approvedRequests),
    [products, approvedRequests, skippedRev],
  );

  const skippedRestockProducts = useMemo(
    () => getSkippedRestockProducts(products, approvedRequests),
    [products, approvedRequests, skippedRev],
  );

  const counts = useMemo(() => {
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

  const filteredItems = useMemo(() => {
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
        const text =
          `${item.productName} ${item.sourceLabel} ${item.subDetail} ${item.quantityText}`.toLowerCase();
        return text.includes(query);
      }
      return true;
    });
  }, [purchaseItems, sourceFilter, searchQuery]);

  const selectedItems = useMemo(
    () => filteredItems.filter((item) => selectedIds.includes(item.id)),
    [filteredItems, selectedIds],
  );

  const allVisibleSelected =
    filteredItems.length > 0 &&
    filteredItems.every((item) => selectedIds.includes(item.id));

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
    const visibleIds = filteredItems.map((item) => item.id);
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
    if (isBulkCancelling || selectedItems.length === 0) return;
    setIsBulkCancelling(true);
    setBulkCancelError(null);
    setBulkCancelProgress({ done: 0, total: selectedItems.length });

    try {
      const result = await cancelPurchaseItemsBulk(
        selectedItems,
        options,
        (done, total) => setBulkCancelProgress({ done, total }),
      );
      setSkippedRev((rev) => rev + 1);
      await refreshData(false);

      if (result.failed.length === 0) {
        showToast(`ยกเลิกรายการที่ไม่ได้ซื้อ ${result.succeeded} รายการเรียบร้อยแล้ว`);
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

  const handleOpenReceive = (item: PurchaseListItem) => {
    setReceiveError(null);
    setReceivingItem(item);
  };

  const handleOpenCancel = (item: PurchaseListItem) => {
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
      await refreshData(false);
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

  const handleConfirmCancel = async (options: {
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
      await refreshData(false);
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
      await refreshData(false);

      if (result.failed.length === 0) {
        showToast(`รับสินค้าเข้าคลัง ${result.succeeded} รายการเรียบร้อยแล้ว`);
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

  const handleConfirmAddExtraPending = async (
    items: ExtraPendingProductInput[],
  ) => {
    if (isExtraReceiving || items.length === 0) return;
    setIsExtraReceiving(true);
    setExtraError(null);
    setExtraProgress({ done: 0, total: items.length });

    try {
      const result = await addExtraPendingProducts(items, (done, total) =>
        setExtraProgress({ done, total }),
      );
      setSkippedRev((rev) => rev + 1);
      await refreshData(false);

      if (result.failed.length === 0) {
        showToast(
          items.length === 1
            ? `เพิ่ม "${items[0].productName}" เข้ารายการรอรับเข้าคลังแล้ว`
            : `เพิ่มสินค้าใหม่ ${result.succeeded} รายการเข้ารายการรอรับเข้าคลังแล้ว`,
        );
        setExtraReceiveOpen(false);
      } else {
        setExtraError(
          `เพิ่มสำเร็จ ${result.succeeded} รายการ · ไม่สำเร็จ ${result.failed.length} รายการ (${result.failed.map((f) => f.name).join(', ')})`,
        );
      }
    } catch (err) {
      setExtraError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเพิ่มสินค้าใหม่ลงรายการรับเข้าคลังได้',
      );
    } finally {
      setIsExtraReceiving(false);
      setExtraProgress(null);
    }
  };

  const handleSubmitEditRowProduct = async (values: ProductFormValues) => {
    if (!editingRowProduct) return;
    const updated = await updateProductApi(editingRowProduct.id, values, {
      isAdmin: true,
    });
    if (
      (updated.trackingType === 'quantity' && updated.quantity > 0) ||
      (updated.trackingType === 'status' && updated.manualStatus !== 'out')
    ) {
      clearExtraReceiveMeta(updated.id);
    }
    setEditingRowProduct(null);
    setSkippedRev((rev) => rev + 1);
    await refreshData(false);
    showToast(`แก้ไขข้อมูล "${updated.name}" เรียบร้อยแล้ว`);
  };

  const pageMain = (
    <main className="staff-receive-page">
      <header className="staff-receive-page__heading">
        <h1>รับเข้าคลัง</h1>
        <p>รายการสินค้าที่ต้องเติมและคำขอที่แอดมินอนุมัติแล้ว</p>
      </header>

      {/* Top Overview + Add New Product CTA (mirrors Products page top row) */}
      <div className="staff-receive-top-row">
        <section
          className="staff-receive-summary"
          aria-label="สรุปรายการรอรับเข้าคลัง"
          data-tour="receive-summary"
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
        </section>

        <button
          type="button"
          className="staff-add-receive-btn"
          onClick={() => {
            setExtraError(null);
            setExtraReceiveOpen(true);
          }}
        >
          + เพิ่มสินค้า
        </button>
      </div>

      {/* Search, Source Filter & Batch Mode Toggles */}
      <section className="staff-receive-controls" aria-label="ค้นหาและตัวกรอง" data-tour="receive-controls">
        <div className="staff-receive-search">
          <span className="staff-receive-search__icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="staff-receive-search__input"
            placeholder="ค้นหาชื่อสินค้า หรือชื่อผู้ขอ..."
            aria-label="ค้นหาชื่อสินค้า หรือชื่อผู้ขอ"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="staff-receive-search__clear"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหา"
            >
              ✕
            </button>
          )}
        </div>

        <div className="staff-receive-toolbar-row">
          <div
            ref={chipIndicator.containerRef}
            className={`staff-receive-chips sliding-track ${
              chipIndicator.isReady ? 'staff-receive-chips--has-indicator' : ''
            }`}
            role="group"
            aria-label="กรองที่มา"
          >
            <span
              aria-hidden="true"
              className={`sliding-pill sliding-pill--navy sliding-pill--round ${
                chipIndicator.isAnimated ? 'sliding-pill--animated' : ''
              } ${chipIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
              style={chipIndicator.indicatorStyle}
            />
            <button
              type="button"
              className={`staff-receive-chip ${
                sourceFilter === 'all' ? 'staff-receive-chip--active' : ''
              }`}
              onClick={() => setSourceFilter('all')}
            >
              ทั้งหมด ({counts.all})
            </button>
            <button
              type="button"
              className={`staff-receive-chip ${
                sourceFilter === 'restock' ? 'staff-receive-chip--active' : ''
              }`}
              onClick={() => setSourceFilter('restock')}
            >
              เติมสต๊อก ({counts.restock})
            </button>
            <button
              type="button"
              className={`staff-receive-chip ${
                sourceFilter === 'request' ? 'staff-receive-chip--active' : ''
              }`}
              onClick={() => setSourceFilter('request')}
            >
              คำขอพนักงาน ({counts.request})
            </button>
          </div>

          {filteredItems.length > 0 && (
            <div className="staff-receive-batch-actions">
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
                {selectMode === 'receive' ? 'ปิดโหมดรับเข้า' : 'รับเข้าหลายรายการ'}
              </button>
            </div>
          )}
        </div>
      </section>

      {selectMode !== 'none' && filteredItems.length > 0 && (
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
              <span>เลือกทั้งหมด ({filteredItems.length})</span>
            </button>
            <span
              className={
                selectMode === 'receive'
                  ? 'multi-receive-bar__count'
                  : 'multi-cancel-bar__count'
              }
            >
              เลือกแล้ว {selectedItems.length} รายการ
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
                disabled={selectedItems.length === 0}
                onClick={() => {
                  setBulkError(null);
                  setBulkReceiveOpen(true);
                }}
              >
                ✓ รับเข้าที่เลือก ({selectedItems.length})
              </button>
            ) : (
              <button
                type="button"
                className="multi-cancel-bar__confirm"
                disabled={selectedItems.length === 0}
                onClick={() => {
                  setBulkCancelError(null);
                  setBulkCancelOpen(true);
                }}
              >
                ยกเลิกที่เลือก ({selectedItems.length})
              </button>
            )}
          </div>
        </div>
      )}

          {/* Purchase / Receive List Card */}
          <section className="staff-receive-card" aria-label="รายการรอรับเข้าคลัง" data-tour="receive-list">
            <div className="staff-receive-card__head">
              <span>สินค้า</span>
              <span>จำนวน / รับเข้าคลัง</span>
            </div>

            <div key={sourceFilter} className="tab-panel-transition">
            {isLoading ? (
              <ListRowSkeletonList count={4} label="กำลังโหลดรายการรอรับเข้าคลัง..." />
            ) : loadError ? (
              <div className="staff-receive-empty">{loadError}</div>
            ) : filteredItems.length === 0 ? (
              <div className="staff-receive-empty">
                {searchQuery.trim() || sourceFilter !== 'all' ? (
                  'ไม่พบรายการที่ตรงกับตัวกรอง'
                ) : (
                  <div className="staff-receive-empty__inner">
                    <span>ยังไม่มีรายการที่ต้องเติมหรือรอรับเข้าคลังในขณะนี้</span>
                    <span className="staff-receive-empty__hint">
                      หากมีสินค้าใหม่ที่ซื้อมาเพิ่มเติม สามารถกดปุ่ม “+ เพิ่มสินค้า” เพื่อเพิ่มลงรายการรับเข้าคลังได้ทันที
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <ul className="staff-receive-list">
                {filteredItems.map((item) => {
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
                            {item.isAddedFromReceive && (
                              <span className="staff-source-pill staff-source-pill--extra">
                                ซื้อเพิ่ม
                              </span>
                            )}
                          </div>
                          <span className="staff-receive-row__sub">
                            {item.subDetail}
                          </span>
                        </div>
                      </div>

                      <div className="staff-receive-row__actions">
                        <span className="staff-receive-row__qty">
                          {item.quantityText}
                        </span>
                        {!isSelectable && (
                          <div className="staff-receive-row__btns">
                            {item.product && (
                              <button
                                type="button"
                                className="staff-edit-btn"
                                onClick={() => setEditingRowProduct(item.product!)}
                              >
                                แก้ไข
                              </button>
                            )}
                            <button
                              type="button"
                              className="staff-cancel-btn"
                              onClick={() => handleOpenCancel(item)}
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="button"
                              className="staff-receive-btn"
                              onClick={() => handleOpenReceive(item)}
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
            </div>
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
        </main>
  );

  const overlays = (
    <>
      <ReceivePurchaseModal
        item={receivingItem}
        existingProducts={products}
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
        onConfirm={handleConfirmCancel}
      />

      <BulkReceiveModal
        isOpen={bulkReceiveOpen}
        items={selectedItems}
        mode="selected"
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
        items={selectedItems}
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

      <ExtraReceiveModal
        isOpen={extraReceiveOpen}
        products={products}
        isSubmitting={isExtraReceiving}
        progress={extraProgress}
        errorMessage={extraError}
        onClose={() => {
          if (!isExtraReceiving) {
            setExtraReceiveOpen(false);
            setExtraError(null);
          }
        }}
        onConfirm={handleConfirmAddExtraPending}
      />

      <ProductFormModal
        isOpen={Boolean(editingRowProduct)}
        editingProduct={editingRowProduct}
        existingProducts={products}
        canEditAdminFields
        onClose={() => setEditingRowProduct(null)}
        onSubmit={handleSubmitEditRowProduct}
      />

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </>
  );

  if (isAdminMode) {
    return (
      <AdminLayout receiveCount={purchaseItems.length}>
        {pageMain}
        {overlays}
      </AdminLayout>
    );
  }

  return (
    <UserLayout
      urgentItems={headerNotif.urgentItems}
      badgeCount={headerNotif.outCount}
      onSelectNotification={(item) =>
        navigate(`/user/products/${item.id}/status`)
      }
    >
      <div className="user-shell__container">{pageMain}</div>
      {overlays}
    </UserLayout>
  );
}
