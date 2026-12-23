import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminRequestCard from '../../components/admin/AdminRequestCard';
import AdminReviewModal, {
  type ApproveProductConfig,
} from '../../components/admin/AdminReviewModal';
import { RequestCardSkeletonList } from '../../components/SkeletonLoader';
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator';
import {
  createProductApi,
  fetchProducts,
  setProductsHidden,
} from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  approveProductRequestApi,
  fetchAllRequests,
  rejectProductRequestApi,
  updateProductRequestItemsApi,
} from '../../services/requestService';
import { incrementUnitUsage, loadUnits } from '../../services/unitService';
import type { Product } from '../../types/product';
import type {
  AdminHistoryFilter,
  ProductRequest,
  ProductRequestItemDecisionInput,
  ProductRequestLineItem,
} from '../../types/request';
import './AdminRequestsPage.css';

type AdminRequestTab = 'pending' | 'history';

function SearchIcon() {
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
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export default function AdminRequestsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminRequestTab>('pending');
  const [historyFilter, setHistoryFilter] = useState<AdminHistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [reviewState, setReviewState] = useState<{
    mode: 'approve' | 'reject' | null;
    request: ProductRequest | null;
    selectedItemIds?: string[];
  }>({ mode: null, request: null });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const mainTabsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.admin-req-tab--active', axis: 'x' },
    [activeTab, requests.length],
  );

  const historyPillsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.admin-history-pill--active', axis: 'both' },
    [activeTab, historyFilter, requests],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const refreshRequests = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const [list, prodList] = await Promise.all([
        fetchAllRequests(),
        fetchProducts(),
      ]);
      setRequests(list);
      setProducts(prodList);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดคำขอสินค้าได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshRequests(true);
  }, [refreshRequests]);

  useRealtimeSync(['requests', 'products'], () => {
    void refreshRequests(false);
  });

  const pendingRequests = useMemo(
    () => requests.filter((item) => item.status === 'pending'),
    [requests],
  );

  const historyRequests = useMemo(
    () => requests.filter((item) => item.status !== 'pending'),
    [requests],
  );

  const historyCounts = useMemo(() => {
    let approved = 0;
    let partial = 0;
    let rejected = 0;
    for (const item of historyRequests) {
      if (item.status === 'approved') {
        if (item.isPartiallyApproved) partial += 1;
        else approved += 1;
      } else if (item.status === 'rejected') {
        rejected += 1;
      }
    }
    return {
      all: historyRequests.length,
      approved,
      partial,
      rejected,
    };
  }, [historyRequests]);

  const matchesSearch = (item: ProductRequest, query: string) => {
    if (!query) return true;
    const itemNames = item.items.map((line) => line.productName).join(' ');
    const itemNotes = item.items.map((line) => line.reviewNote ?? '').join(' ');
    const searchable = [
      item.requesterName,
      item.department ?? '',
      item.productName,
      itemNames,
      itemNotes,
      item.unit,
      item.reason ?? '',
      item.extraNote ?? '',
      item.adminComment ?? '',
      item.rejectReason ?? '',
      item.reviewedBy ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return searchable.includes(query);
  };

  const filteredPending = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return pendingRequests.filter((item) => matchesSearch(item, query));
  }, [pendingRequests, searchQuery]);

  const filteredHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return historyRequests.filter((item) => {
      if (historyFilter === 'approved') {
        if (item.status !== 'approved' || item.isPartiallyApproved) return false;
      } else if (historyFilter === 'partial') {
        if (item.status !== 'approved' || !item.isPartiallyApproved) return false;
      } else if (historyFilter === 'rejected') {
        if (item.status !== 'rejected') return false;
      }
      return matchesSearch(item, query);
    });
  }, [historyRequests, historyFilter, searchQuery]);

  const handleConfirmReview = async (
    note: string,
    approveConfigs?: Record<string, ApproveProductConfig>,
    itemDecisions?: ProductRequestItemDecisionInput[],
  ) => {
    if (!reviewState.mode || !reviewState.request) return;
    const target = reviewState.request;

    if (reviewState.mode === 'approve') {
      const approvedIdSet =
        itemDecisions && itemDecisions.length > 0
          ? new Set(
              itemDecisions
                .filter((d) => d.status === 'APPROVED')
                .map((d) => d.id),
            )
          : new Set(target.items.map((line) => line.id));

      const approvedLines = target.items.filter((line) =>
        approvedIdSet.has(line.id),
      );
      const rejectedLines = target.items.filter(
        (line) => !approvedIdSet.has(line.id),
      );
      const createdProducts: Product[] = [];
      const unhideIds: string[] = [];
      const knownNames = new Set(
        products.map((prod) => prod.name.trim().toLowerCase()),
      );

      for (const line of approvedLines) {
        const key = line.productName.trim().toLowerCase();
        const existing = products.find(
          (prod) => prod.name.trim().toLowerCase() === key,
        );

        if (existing) {
          if (existing.isHidden) {
            unhideIds.push(existing.id);
          }
          continue;
        }

        if (knownNames.has(key)) {
          continue;
        }
        knownNames.add(key);

        const cfg = approveConfigs?.[key];
        const trackingType = cfg?.trackingType ?? 'quantity';
        const minStock =
          trackingType === 'quantity' ? Math.max(0, cfg?.minStock ?? 0) : 0;
        const category = cfg?.category ?? line.category ?? 'uncategorized';

        const createdProduct = await createProductApi(
          {
            name: line.productName,
            category,
            trackingType,
            quantity: 0,
            minStock,
            unit: line.unit || 'ชิ้น',
            manualStatus: 'out',
          },
          `เพิ่มสินค้าใหม่จากการอนุมัติคำขอพนักงาน (${target.requesterName})`,
        );

        if (trackingType === 'quantity' && line.unit.trim()) {
          incrementUnitUsage(loadUnits(), line.unit.trim());
        }
        createdProducts.push(createdProduct);
      }

      if (unhideIds.length > 0) {
        setProducts((prev) => setProductsHidden(prev, unhideIds, false));
      }
      if (createdProducts.length > 0) {
        setProducts((prev) => [...createdProducts, ...prev]);
      }

      const isPartial = rejectedLines.length > 0;
      const approveComment = isPartial
        ? createdProducts.length > 0
          ? `อนุมัติ ${approvedLines.length}/${target.items.length} รายการ · เพิ่มสินค้าใหม่ ${createdProducts.length} รายการรอเติมสต๊อก`
          : `อนุมัติ ${approvedLines.length}/${target.items.length} รายการ · รอจัดซื้อเพิ่มเข้าคลัง`
        : createdProducts.length > 0
          ? `อนุมัติแล้ว · เพิ่มสินค้าใหม่ ${createdProducts.length} รายการรอเติมสต๊อก`
          : 'อนุมัติแล้ว · รอจัดซื้อเพิ่มเข้าคลัง';

      const updated = await approveProductRequestApi(
        target.id,
        approveComment,
        itemDecisions,
      );
      setRequests((prev) =>
        prev.map((item) => (item.id === target.id ? updated : item)),
      );
      showToast(
        isPartial
          ? createdProducts.length > 0
            ? `อนุมัติ ${approvedLines.length} รายการ และไม่อนุมัติ ${rejectedLines.length} รายการ (เพิ่มสินค้าใหม่ ${createdProducts.length} รายการ)`
            : `อนุมัติ ${approvedLines.length} รายการ และไม่อนุมัติ ${rejectedLines.length} รายการเรียบร้อยแล้ว`
          : createdProducts.length > 0
            ? `อนุมัติและเพิ่มสินค้าใหม่ ${createdProducts.length} รายการเข้าหน้าสินค้าแล้ว`
            : `อนุมัติคำขอ "${target.productName}" แล้ว (แสดงในรายงาน › รายการซื้อ)`,
      );
    } else {
      const updated = await rejectProductRequestApi(target.id, note);
      setRequests((prev) => prev.map((item) => (item.id === target.id ? updated : item)));
      showToast(`ปฏิเสธคำขอ "${target.productName}" เรียบร้อยแล้ว`);
    }

    setReviewState({ mode: null, request: null });
  };

  const handleUpdateRequestItems = async (
    requestId: string,
    nextItems: ProductRequestLineItem[],
  ) => {
    const prev = requests.find((r) => r.id === requestId);
    const updated = await updateProductRequestItemsApi(requestId, nextItems);
    setRequests((list) =>
      list.map((item) => (item.id === requestId ? updated : item)),
    );
    const removedCount = prev
      ? Math.max(0, prev.items.length - updated.items.length)
      : 0;
    showToast(
      removedCount > 0
        ? `แก้ไขคำขอแล้ว (เอาออก ${removedCount} รายการ · เหลือ ${updated.items.length} รายการ)`
        : 'บันทึกการแก้ไขรายการสินค้าในคำขอเรียบร้อยแล้ว',
    );
  };

  const handleGoToPurchaseList = (target: ProductRequest) => {
    const firstApproved =
      target.items.find((line) => line.status !== 'rejected') ?? target.items[0];
    navigate('/admin/reports', {
      state: { highlightQuery: firstApproved?.productName || target.productName },
    });
  };

  return (
    <AdminLayout pendingRequestCount={pendingRequests.length}>
      <main className="admin-requests-page">
        {/* Top Search + Main Tabs Toolbar */}
        <div className="admin-req-controls" data-tour="admin-req-controls">
          <div className="admin-req-search">
            <span className="admin-req-search__icon">
              <SearchIcon />
            </span>
            <input
              type="search"
              className="admin-req-search__input"
              placeholder="ค้นหาชื่อพนักงาน หรือรายการสินค้า..."
              aria-label="ค้นหาชื่อพนักงาน หรือรายการสินค้า"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="admin-req-search__clear"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
              >
                ✕
              </button>
            )}
          </div>

          <div
            ref={mainTabsIndicator.containerRef}
            className={`admin-req-tabs sliding-track ${
              mainTabsIndicator.isReady ? 'admin-req-tabs--has-indicator' : ''
            }`}
            role="tablist"
            aria-label="ประเภทคำขอสินค้า"
          >
            <span
              aria-hidden="true"
              className={`sliding-pill sliding-pill--navy ${
                mainTabsIndicator.isAnimated ? 'sliding-pill--animated' : ''
              } ${mainTabsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
              style={mainTabsIndicator.indicatorStyle}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pending'}
              data-tour="admin-req-tab-pending"
              className={`admin-req-tab ${
                activeTab === 'pending' ? 'admin-req-tab--active' : ''
              }`}
              onClick={() => setActiveTab('pending')}
            >
              คำขอสินค้า ({pendingRequests.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              data-tour="admin-req-tab-history"
              className={`admin-req-tab ${
                activeTab === 'history' ? 'admin-req-tab--active' : ''
              }`}
              onClick={() => setActiveTab('history')}
            >
              ประวัติคำขอสินค้า ({historyRequests.length})
            </button>
          </div>
        </div>

        {/* Sub-filter Pills for History Tab */}
        {activeTab === 'history' && (
          <div
            ref={historyPillsIndicator.containerRef}
            className={`admin-history-pills sliding-track tab-panel-transition ${
              historyPillsIndicator.isReady ? 'admin-history-pills--has-indicator' : ''
            }`}
            role="group"
            aria-label="กรองประวัติคำขอ"
          >
            <span
              aria-hidden="true"
              className={`sliding-pill sliding-pill--navy sliding-pill--round ${
                historyPillsIndicator.isAnimated ? 'sliding-pill--animated' : ''
              } ${historyPillsIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
              style={historyPillsIndicator.indicatorStyle}
            />
            <button
              type="button"
              className={`admin-history-pill ${
                historyFilter === 'all' ? 'admin-history-pill--active' : ''
              }`}
              onClick={() => setHistoryFilter('all')}
            >
              ทั้งหมด ({historyCounts.all})
            </button>

            <button
              type="button"
              className={`admin-history-pill ${
                historyFilter === 'approved' ? 'admin-history-pill--active' : ''
              }`}
              onClick={() => setHistoryFilter('approved')}
            >
              อนุมัติแล้ว ({historyCounts.approved})
            </button>

            {(historyCounts.partial > 0 || historyFilter === 'partial') && (
              <button
                type="button"
                className={`admin-history-pill ${
                  historyFilter === 'partial' ? 'admin-history-pill--active' : ''
                }`}
                onClick={() => setHistoryFilter('partial')}
              >
                อนุมัติบางส่วน ({historyCounts.partial})
              </button>
            )}

            <button
              type="button"
              className={`admin-history-pill ${
                historyFilter === 'rejected' ? 'admin-history-pill--active' : ''
              }`}
              onClick={() => setHistoryFilter('rejected')}
            >
              ไม่อนุมัติ ({historyCounts.rejected})
            </button>
          </div>
        )}

        {/* Cards List / Empty State */}
        <div
          key={`${activeTab}-${historyFilter}`}
          className="tab-panel-transition"
          data-tour="admin-req-content"
        >
        {isLoading ? (
          <section className="admin-req-grid" aria-label="กำลังโหลดคำขอสินค้า">
            <RequestCardSkeletonList count={3} label="กำลังโหลดคำขอสินค้า..." />
          </section>
        ) : loadError ? (
          <div className="admin-req-empty">
            <p>{loadError}</p>
          </div>
        ) : activeTab === 'pending' ? (
          filteredPending.length === 0 ? (
            <div className="admin-req-empty">
              <p>
                {searchQuery.trim()
                  ? 'ไม่พบคำขอสินค้าที่ตรงกับคำค้นหา'
                  : 'ยังไม่มีคำขอสินค้าจากพนักงาน'}
              </p>
            </div>
          ) : (
            <section className="admin-req-grid" aria-label="รายการคำขอที่รอตรวจสอบ">
              {filteredPending.map((item) => (
                <AdminRequestCard
                  key={item.id}
                  request={item}
                  onApproveClick={(req, selectedIds) =>
                    setReviewState({
                      mode: 'approve',
                      request: req,
                      selectedItemIds: selectedIds,
                    })
                  }
                  onRejectClick={(req) =>
                    setReviewState({ mode: 'reject', request: req })
                  }
                  onSaveItems={handleUpdateRequestItems}
                />
              ))}
            </section>
          )
        ) : filteredHistory.length === 0 ? (
          <div className="admin-req-empty">
            <p>ไม่พบประวัติคำขอสินค้า</p>
          </div>
        ) : (
          <section className="admin-req-grid" aria-label="ประวัติคำขอสินค้า">
            {filteredHistory.map((item) => (
              <AdminRequestCard
                key={item.id}
                request={item}
                onGoToPurchaseListClick={handleGoToPurchaseList}
              />
            ))}
          </section>
        )}
        </div>
      </main>

      <AdminReviewModal
        mode={reviewState.mode}
        request={reviewState.request}
        initialSelectedItemIds={reviewState.selectedItemIds}
        products={products}
        onClose={() => setReviewState({ mode: null, request: null })}
        onConfirm={handleConfirmReview}
      />

      {toastMessage && (
        <div className="admin-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
