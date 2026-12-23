import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import CustomSelect, { type CustomSelectOption } from '../../components/CustomSelect';
import ProductNameCombobox from '../../components/ProductNameCombobox';
import RequestCard from '../../components/RequestCard';
import { RequestCardSkeletonList } from '../../components/SkeletonLoader';
import UnitCombobox from '../../components/UnitCombobox';
import UserLayout from '../../components/UserLayout';
import { useAuth } from '../../context/AuthContext';
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator';
import type { ProductNameCandidate } from '../../services/productNameMatchService';
import { fetchProducts, filterVisibleProducts } from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  cancelProductRequestApi,
  createProductRequestApi,
  fetchAllRequests,
  fetchMyRequests,
} from '../../services/requestService';
import {
  incrementUnitUsage,
  loadUnits,
  type UnitOption,
} from '../../services/unitService';
import {
  CATEGORY_LABELS,
  getDisplayCategoryLabel,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
} from '../../types/product';
import {
  REQUEST_STATUS_FILTER_LABELS,
  type NewProductRequestLineInput,
  type ProductRequest,
  type RequestStatusFilter,
} from '../../types/request';
import './UserProductsPage.css';
import './UserRequestsPage.css';

type ActiveTab = 'new' | 'mine';

const STATUS_FILTER_OPTIONS: RequestStatusFilter[] = [
  'all',
  'pending',
  'approved',
  'partial',
  'rejected',
];

const REQUEST_CATEGORY_OPTIONS: CustomSelectOption<ProductCategory>[] = [
  { value: 'uncategorized', label: 'เลือกประเภทสินค้า' },
  ...PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
    value: cat,
    label: CATEGORY_LABELS[cat],
  })),
];

function SendPlaneIcon() {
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
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </svg>
  );
}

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

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`status-filter-trigger__chevron ${
        rotated ? 'status-filter-trigger__chevron--open' : ''
      }`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

type RequestItemMode = 'new' | 'existing';

interface DraftRequestItem extends NewProductRequestLineInput {
  localId: string;
}

interface FormErrors {
  existingProductId?: string;
  productName?: string;
  category?: string;
  quantity?: string;
  unit?: string;
  draftList?: string;
}

export default function UserRequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState<ActiveTab>('mine');
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequestStatusFilter>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Multi-item request builder state
  const [itemMode, setItemMode] = useState<RequestItemMode>('new');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('uncategorized');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [draftItems, setDraftItems] = useState<DraftRequestItem[]>([]);
  const [extraNote, setExtraNote] = useState('');
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [resubmitSourceName, setResubmitSourceName] = useState<string | null>(null);

  // Cancel confirmation modal & toast
  const [cancelTarget, setCancelTarget] = useState<ProductRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const mainTabsIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.requests-tab--active', axis: 'x' },
    [activeTab],
  );

  const modeSwitchIndicator = useSlidingIndicator<HTMLDivElement>(
    { activeSelector: '.req-mode-btn--active', axis: 'x' },
    [activeTab, itemMode],
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const refreshData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const [reqs, prods] = await Promise.all([
        isAdmin ? fetchAllRequests() : fetchMyRequests(),
        fetchProducts(),
      ]);
      setRequests(reqs);
      setProducts(prods);
      setUnitOptions(loadUnits());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการคำขอได้');
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    void refreshData(true);
  }, [refreshData]);

  useRealtimeSync(['requests', 'products'], () => {
    void refreshData(false);
  });

  // Header notification stats synced with products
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

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const counts = useMemo(() => {
    const result: Record<RequestStatusFilter, number> = {
      all: requests.length,
      pending: 0,
      approved: 0,
      partial: 0,
      rejected: 0,
    };
    for (const item of requests) {
      if (item.status === 'approved' && item.isPartiallyApproved) {
        result.partial += 1;
      } else {
        result[item.status] += 1;
      }
    }
    return result;
  }, [requests]);

  const visibleStatusFilterOptions = useMemo(
    () =>
      STATUS_FILTER_OPTIONS.filter(
        (opt) =>
          opt !== 'partial' || counts.partial > 0 || statusFilter === 'partial',
      ),
    [counts.partial, statusFilter],
  );

  const visibleProducts = useMemo(
    () =>
      [...filterVisibleProducts(products)].sort((a, b) =>
        a.name.localeCompare(b.name, 'th'),
      ),
    [products],
  );

  const selectedExistingProduct = useMemo(
    () => visibleProducts.find((p) => p.id === selectedProductId) ?? null,
    [visibleProducts, selectedProductId],
  );

  const existingProductOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      { value: '', label: 'เลือกสินค้าที่มีอยู่ในคลัง', isPlaceholder: true },
      ...visibleProducts.map((prod) => {
        const st = getProductStatus(prod);
        const stockText =
          prod.trackingType === 'quantity'
            ? `เหลือ ${prod.quantity} ${prod.unit} · ${STATUS_LABELS[st]}`
            : STATUS_LABELS[st];
        return {
          value: prod.id,
          label: `${prod.name} (${stockText})`,
          searchText: `${prod.name} ${getDisplayCategoryLabel(prod)} ${prod.unit} ${STATUS_LABELS[st]}`,
        };
      }),
    ],
    [visibleProducts],
  );

  const productNameCandidates = useMemo<ProductNameCandidate[]>(() => {
    const items: ProductNameCandidate[] = [];
    for (const draft of draftItems) {
      items.push({
        id: draft.localId,
        name: draft.productName,
        subtitle: `${draft.quantity} ${draft.unit}`,
        badge: 'ในรายการคำขอ',
        source: 'draft',
      });
    }
    for (const prod of visibleProducts) {
      const st = getProductStatus(prod);
      const stockText =
        prod.trackingType === 'quantity'
          ? `คงเหลือ ${prod.quantity} ${prod.unit}`
          : STATUS_LABELS[st];
      items.push({
        id: prod.id,
        name: prod.name,
        subtitle: `${getDisplayCategoryLabel(prod)} · ${stockText}`,
        source: 'stock',
      });
    }
    return items;
  }, [draftItems, visibleProducts]);

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      if (statusFilter === 'approved') {
        if (item.status !== 'approved' || item.isPartiallyApproved) {
          return false;
        }
      } else if (statusFilter === 'partial') {
        if (item.status !== 'approved' || !item.isPartiallyApproved) {
          return false;
        }
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const itemNames = item.items.map((line) => line.productName).join(' ');
      const itemNotes = item.items.map((line) => line.reviewNote ?? '').join(' ');
      const searchable = [
        item.productName,
        itemNames,
        itemNotes,
        item.category ? CATEGORY_LABELS[item.category] : '',
        item.requesterName,
        item.unit,
        item.reason ?? '',
        item.extraNote ?? '',
        item.approvedStatusText ?? '',
        item.rejectReason ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(query);
    });
  }, [requests, statusFilter, searchQuery]);

  const hasCurrentItemInput = useMemo(() => {
    if (itemMode === 'existing') {
      return Boolean(selectedProductId || quantity.trim());
    }
    return Boolean(productName.trim() || quantity.trim() || unit.trim());
  }, [itemMode, selectedProductId, productName, quantity, unit]);

  const validateCurrentItem = (): NewProductRequestLineInput | null => {
    const errors: FormErrors = {};
    const parsedQty = Number.parseInt(quantity, 10);

    if (itemMode === 'existing') {
      if (!selectedExistingProduct) {
        errors.existingProductId = 'กรุณาเลือกสินค้าจากคลังเดิม';
      }
      if (!quantity.trim() || Number.isNaN(parsedQty) || parsedQty <= 0) {
        errors.quantity = 'กรุณาระบุจำนวนตั้งแต่ 1 ขึ้นไป';
      }
      setFormErrors(errors);
      if (Object.keys(errors).length > 0 || !selectedExistingProduct) {
        return null;
      }
      return {
        productName: selectedExistingProduct.name,
        category: selectedExistingProduct.category,
        quantity: parsedQty,
        unit: selectedExistingProduct.unit || 'ชิ้น',
        isExistingProduct: true,
      };
    }

    if (!productName.trim()) {
      errors.productName = 'กรุณากรอกชื่อสินค้า';
    }
    if (category === 'uncategorized') {
      errors.category = 'กรุณาเลือกประเภทสินค้า';
    }
    if (!quantity.trim() || Number.isNaN(parsedQty) || parsedQty <= 0) {
      errors.quantity = 'กรุณาระบุจำนวนตั้งแต่ 1 ขึ้นไป';
    }
    if (!unit.trim()) {
      errors.unit = 'กรุณาเลือกหรือเพิ่มหน่วยนับ';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }

    const trimmedName = productName.trim();
    const matchedExisting = visibleProducts.some(
      (prod) => prod.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    );

    return {
      productName: trimmedName,
      category,
      quantity: parsedQty,
      unit: unit.trim(),
      isExistingProduct: matchedExisting,
    };
  };

  const resetCurrentItemFields = () => {
    setSelectedProductId('');
    setProductName('');
    setCategory('uncategorized');
    setQuantity('');
    setUnit('');
    setFormErrors({});
  };

  const appendToDraftItems = (
    list: DraftRequestItem[],
    nextLine: NewProductRequestLineInput,
  ): DraftRequestItem[] => {
    const normalizedName = nextLine.productName.trim().toLowerCase();
    const normalizedUnit = nextLine.unit.trim().toLowerCase();
    const existingIdx = list.findIndex(
      (item) =>
        item.productName.trim().toLowerCase() === normalizedName &&
        item.unit.trim().toLowerCase() === normalizedUnit,
    );
    if (existingIdx >= 0) {
      return list.map((item, idx) =>
        idx === existingIdx
          ? {
              ...item,
              quantity: item.quantity + nextLine.quantity,
              category: item.category ?? nextLine.category,
              isExistingProduct: item.isExistingProduct || nextLine.isExistingProduct,
            }
          : item,
      );
    }
    return [
      ...list,
      {
        ...nextLine,
        localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
    ];
  };

  const handleAddDraftItem = () => {
    const validLine = validateCurrentItem();
    if (!validLine) return;

    setDraftItems((prev) => appendToDraftItems(prev, validLine));
    if (validLine.unit.trim()) {
      setUnitOptions((prev) => incrementUnitUsage(prev, validLine.unit.trim()));
    }
    resetCurrentItemFields();
    showToast(`เพิ่ม "${validLine.productName}" (${validLine.quantity} ${validLine.unit}) ลงรายการแล้ว`);
  };

  const handleAdjustDraftQty = (localId: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((item) =>
        item.localId === localId
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item,
      ),
    );
  };

  const handleRemoveDraftItem = (localId: string) => {
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleSubmitNewRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    let finalItems: DraftRequestItem[] = [...draftItems];

    if (finalItems.length === 0 || hasCurrentItemInput) {
      const validLine = validateCurrentItem();
      if (!validLine) return;
      finalItems = appendToDraftItems(finalItems, validLine);
    }

    if (finalItems.length === 0) {
      setFormErrors({ draftList: 'กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ' });
      return;
    }

    const trimmedDetails = extraNote.trim();
    const defaultReason =
      finalItems.length > 1
        ? `ขอสินค้าจำนวน ${finalItems.length} รายการ`
        : finalItems[0].isExistingProduct
          ? 'ขอเติมสินค้าที่มีอยู่ในคลัง'
          : 'ขอเพิ่มรายการสินค้าเข้าคลัง';

    setIsSubmitting(true);
    try {
      const created = await createProductRequestApi({
        items: finalItems.map(({ localId: _localId, ...rest }) => rest),
        reason: trimmedDetails || defaultReason,
      });

      for (const line of finalItems) {
        if (line.unit.trim()) {
          setUnitOptions((prev) => incrementUnitUsage(prev, line.unit.trim()));
        }
      }

      setRequests((prev) => [created, ...prev]);
      resetCurrentItemFields();
      setDraftItems([]);
      setExtraNote('');
      setResubmitSourceName(null);
      setStatusFilter('all');
      setSearchQuery('');
      setActiveTab('mine');
      showToast(
        finalItems.length > 1
          ? `ส่งคำขอสินค้า ${finalItems.length} รายการเรียบร้อยแล้ว`
          : `ส่งคำขอสินค้า "${finalItems[0].productName}" เรียบร้อยแล้ว`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถส่งคำขอสินค้าได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    try {
      await cancelProductRequestApi(cancelTarget.id);
      setRequests((prev) => prev.filter((item) => item.id !== cancelTarget.id));
      showToast(`ยกเลิกคำขอ "${cancelTarget.productName}" เรียบร้อยแล้ว`);
      setCancelTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถยกเลิกคำขอได้');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleResubmitRequest = (target: ProductRequest) => {
    const rejectedOnly = target.isPartiallyApproved
      ? target.items.filter((line) => line.status === 'rejected')
      : [];
    const sourceLines =
      rejectedOnly.length > 0
        ? rejectedOnly
        : target.items.length > 0
          ? target.items
          : [];
    if (sourceLines.length > 1) {
      setDraftItems(
        sourceLines.map((line, idx) => ({
          localId: `resubmit-${Date.now()}-${idx}`,
          productName: line.productName,
          category: line.category ?? 'uncategorized',
          quantity: Math.max(1, line.quantity),
          unit: line.unit || 'ชิ้น',
          isExistingProduct:
            line.isExistingProduct ||
            visibleProducts.some(
              (p) =>
                p.name.trim().toLowerCase() ===
                line.productName.trim().toLowerCase(),
            ),
        })),
      );
      resetCurrentItemFields();
    } else {
      const single = sourceLines[0];
      const targetName = single?.productName ?? target.productName;
      const matched = visibleProducts.find(
        (p) => p.name.trim().toLowerCase() === targetName.trim().toLowerCase(),
      );
      setDraftItems([]);
      if (matched) {
        setItemMode('existing');
        setSelectedProductId(matched.id);
        setProductName(matched.name);
        setCategory(matched.category);
        setUnit(matched.unit);
      } else {
        setItemMode('new');
        setSelectedProductId('');
        setProductName(targetName);
        setCategory(single?.category ?? target.category ?? 'uncategorized');
        setUnit(single?.unit ?? target.unit);
      }
      setQuantity(String(single?.quantity ?? target.quantity));
    }

    setExtraNote(target.extraNote || target.reason || '');
    setFormErrors({});
    setResubmitSourceName(target.productName);
    setActiveTab('new');
  };

  return (
    <UserLayout
      urgentItems={headerNotif.urgentItems}
      badgeCount={headerNotif.outCount}
      onSelectNotification={(item) =>
        navigate(
          user?.role === 'user'
            ? '/user/products'
            : `/user/products/${item.id}/status`,
        )
      }
    >
      <div className="user-shell__container">
        <main className="requests-content">
          {/* Segmented Tab Switcher */}
          <div className="requests-tabs-wrap">
            <div
              ref={mainTabsIndicator.containerRef}
              className={`requests-tabs sliding-track ${
                mainTabsIndicator.isReady ? 'requests-tabs--has-indicator' : ''
              }`}
              role="tablist"
              aria-label="เมนูคำขอสินค้า"
              data-tour="user-req-tabs"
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
                aria-selected={activeTab === 'new'}
                data-tour="user-req-tab-new"
                className={`requests-tab ${
                  activeTab === 'new' ? 'requests-tab--active' : ''
                }`}
                onClick={() => setActiveTab('new')}
              >
                <SendPlaneIcon />
                <span>ขอสินค้า</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mine'}
                data-tour="user-req-tab-mine"
                className={`requests-tab ${
                  activeTab === 'mine' ? 'requests-tab--active' : ''
                }`}
                onClick={() => setActiveTab('mine')}
              >
                <span>คำขอของฉัน</span>
              </button>
            </div>
          </div>

          {activeTab === 'new' ? (
            /* Tab 1: สร้างคำขอสินค้า (สินค้าใหม่ + คลังเดิม + หลายรายการ) */
            <form
              key="tab-new"
              className="new-request-section tab-panel-transition"
              onSubmit={handleSubmitNewRequest}
              noValidate
            >
              <div className="new-request-card">
                <header className="new-request-card__header">
                  <h1>สร้างคำขอสินค้า</h1>
                  <p>ขอสินค้าเดิมจากคลัง หรือเพิ่มสินค้าใหม่ได้หลายรายการในคำขอเดียว</p>
                </header>

                {resubmitSourceName && (
                  <div className="resubmit-banner">
                    <span>กำลังแก้ไขข้อมูลจากคำขอ "{resubmitSourceName}"</span>
                    <button
                      type="button"
                      onClick={() => {
                        setResubmitSourceName(null);
                        resetCurrentItemFields();
                        setDraftItems([]);
                        setExtraNote('');
                      }}
                    >
                      ล้างข้อมูล
                    </button>
                  </div>
                )}

                {/* Mode Switcher: New Product vs Existing Product */}
                <div
                  ref={modeSwitchIndicator.containerRef}
                  className={`req-mode-switch sliding-track ${
                    modeSwitchIndicator.isReady ? 'req-mode-switch--has-indicator' : ''
                  }`}
                  role="tablist"
                  aria-label="เลือกประเภทที่มาของสินค้า"
                  data-tour="user-req-mode"
                >
                  <span
                    aria-hidden="true"
                    className={`sliding-pill sliding-pill--surface ${
                      modeSwitchIndicator.isAnimated ? 'sliding-pill--animated' : ''
                    } ${modeSwitchIndicator.isMoving ? 'sliding-pill--moving' : ''}`}
                    style={modeSwitchIndicator.indicatorStyle}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={itemMode === 'new'}
                    className={`req-mode-btn ${
                      itemMode === 'new' ? 'req-mode-btn--active' : ''
                    }`}
                    onClick={() => {
                      setItemMode('new');
                      setSelectedProductId('');
                      setFormErrors({});
                    }}
                  >
                    + สินค้าใหม่
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={itemMode === 'existing'}
                    className={`req-mode-btn ${
                      itemMode === 'existing' ? 'req-mode-btn--active' : ''
                    }`}
                    onClick={() => {
                      setItemMode('existing');
                      setFormErrors({});
                    }}
                  >
                    เลือกจากคลังเดิม
                  </button>
                </div>

                <div key={itemMode} className="new-request-form tab-panel-transition">
                  {itemMode === 'existing' ? (
                    <>
                      <div className="req-field">
                        <label htmlFor="req-existing-product">
                          เลือกสินค้าที่มีในคลัง <span className="req-required">*</span>
                        </label>
                        <CustomSelect
                          id="req-existing-product"
                          value={selectedProductId}
                          options={existingProductOptions}
                          onChange={(nextId) => {
                            setSelectedProductId(nextId);
                            if (formErrors.existingProductId) {
                              setFormErrors((prev) => ({
                                ...prev,
                                existingProductId: undefined,
                              }));
                            }
                          }}
                          ariaLabel="เลือกสินค้าที่มีในคลัง"
                          variant="outlined"
                          hasError={Boolean(formErrors.existingProductId)}
                          searchable
                          searchPlaceholder="พิมพ์ค้นหาชื่อสินค้า..."
                          emptySearchText="ไม่พบสินค้าที่ค้นหา"
                        />
                        {formErrors.existingProductId && (
                          <span className="req-field-error" role="alert">
                            {formErrors.existingProductId}
                          </span>
                        )}
                      </div>

                      {selectedExistingProduct && (
                        <div className="req-existing-preview">
                          <span className="req-existing-preview__pill">
                            {getDisplayCategoryLabel(selectedExistingProduct)}
                          </span>
                          <span className="req-existing-preview__info">
                            {selectedExistingProduct.trackingType === 'quantity'
                              ? `คงเหลือปัจจุบัน ${selectedExistingProduct.quantity} ${selectedExistingProduct.unit} (ขั้นต่ำ ${selectedExistingProduct.minStock})`
                              : `สถานะปัจจุบัน: ${STATUS_LABELS[getProductStatus(selectedExistingProduct)]}`}
                          </span>
                        </div>
                      )}

                      <div className="req-field">
                        <label htmlFor="req-quantity">
                          จำนวนที่ต้องการ{' '}
                          {selectedExistingProduct
                            ? `(${selectedExistingProduct.unit})`
                            : ''}{' '}
                          <span className="req-required">*</span>
                        </label>
                        <input
                          id="req-quantity"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          placeholder="เช่น 10"
                          value={quantity}
                          onChange={(e) => {
                            setQuantity(e.target.value);
                            if (formErrors.quantity) {
                              setFormErrors((prev) => ({
                                ...prev,
                                quantity: undefined,
                              }));
                            }
                          }}
                          className={formErrors.quantity ? 'has-error' : ''}
                        />
                        {formErrors.quantity && (
                          <span className="req-field-error" role="alert">
                            {formErrors.quantity}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="req-field">
                        <label htmlFor="req-product-name">
                          ชื่อสินค้า <span className="req-required">*</span>
                        </label>
                        <ProductNameCombobox
                          id="req-product-name"
                          value={productName}
                          candidates={productNameCandidates}
                          placeholder="ค้นหาหรือพิมพ์ชื่อสินค้า เช่น น้ำดื่ม 600 มล."
                          hasError={Boolean(formErrors.productName)}
                          disabled={isSubmitting}
                          variant="outlined"
                          existingActionVerb="use"
                          createNewLabel="สร้างสินค้าใหม่"
                          confirmedSuffix="เป็นสินค้าใหม่"
                          selectListItemDirectly
                          canPickExisting={(candidate) => candidate.source === 'stock'}
                          onPickExisting={(candidate) => {
                            if (candidate.source !== 'stock') return;
                            setItemMode('existing');
                            setSelectedProductId(candidate.id);
                            setProductName('');
                            setFormErrors({});
                            showToast(`เลือกสินค้าเดิม "${candidate.name}" จากคลังแล้ว`);
                          }}
                          onChange={(nextValue) => {
                            setProductName(nextValue);
                            if (formErrors.productName) {
                              setFormErrors((prev) => ({
                                ...prev,
                                productName: undefined,
                              }));
                            }
                          }}
                        />
                        {formErrors.productName && (
                          <span className="req-field-error" role="alert">
                            {formErrors.productName}
                          </span>
                        )}
                      </div>

                      <div className="req-field">
                        <label htmlFor="req-category">
                          ประเภทสินค้า <span className="req-required">*</span>
                        </label>
                        <CustomSelect
                          id="req-category"
                          value={category}
                          options={REQUEST_CATEGORY_OPTIONS}
                          onChange={(nextCat) => {
                            setCategory(nextCat);
                            if (formErrors.category) {
                              setFormErrors((prev) => ({
                                ...prev,
                                category: undefined,
                              }));
                            }
                          }}
                          ariaLabel="ประเภทสินค้า"
                          variant="outlined"
                          hasError={Boolean(formErrors.category)}
                        />
                        {formErrors.category && (
                          <span className="req-field-error" role="alert">
                            {formErrors.category}
                          </span>
                        )}
                      </div>

                      <div className="req-field-row">
                        <div className="req-field">
                          <label htmlFor="req-quantity">
                            จำนวนที่ต้องการ <span className="req-required">*</span>
                          </label>
                          <input
                            id="req-quantity"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            placeholder="เช่น 10"
                            value={quantity}
                            onChange={(e) => {
                              setQuantity(e.target.value);
                              if (formErrors.quantity) {
                                setFormErrors((prev) => ({
                                  ...prev,
                                  quantity: undefined,
                                }));
                              }
                            }}
                            className={formErrors.quantity ? 'has-error' : ''}
                          />
                          {formErrors.quantity && (
                            <span className="req-field-error" role="alert">
                              {formErrors.quantity}
                            </span>
                          )}
                        </div>

                        <div className="req-field">
                          <label htmlFor="req-unit">
                            หน่วยนับ <span className="req-required">*</span>
                          </label>
                          <UnitCombobox
                            id="req-unit"
                            value={unit}
                            units={unitOptions}
                            hasError={Boolean(formErrors.unit)}
                            onChange={(nextUnit) => {
                              setUnit(nextUnit);
                              if (formErrors.unit) {
                                setFormErrors((prev) => ({
                                  ...prev,
                                  unit: undefined,
                                }));
                              }
                            }}
                            onUnitsChange={setUnitOptions}
                          />
                          {formErrors.unit && (
                            <span className="req-field-error" role="alert">
                              {formErrors.unit}
                            </span>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Add item to multi-item list button */}
                  <button
                    type="button"
                    className="req-add-item-btn"
                    onClick={handleAddDraftItem}
                    disabled={isSubmitting}
                  >
                    + เพิ่มลงรายการคำขอ (เพื่อเพิ่มหลายอย่าง)
                  </button>

                  {/* Queued Multi-Item List */}
                  {draftItems.length > 0 && (
                    <div className="req-draft-box" aria-label="รายการสินค้าที่จะส่งคำขอ">
                      <div className="req-draft-box__head">
                        <span>รายการที่เลือกไว้ ({draftItems.length} รายการ)</span>
                        <button
                          type="button"
                          className="req-draft-box__clear"
                          onClick={() => setDraftItems([])}
                        >
                          ล้างทั้งหมด
                        </button>
                      </div>

                      <ul className="req-draft-list">
                        {draftItems.map((line, index) => (
                          <li key={line.localId} className="req-draft-item">
                            <div className="req-draft-item__info">
                              <div className="req-draft-item__title">
                                <span className="req-draft-item__num">
                                  {index + 1}.
                                </span>
                                <strong>{line.productName}</strong>
                                <span
                                  className={`req-draft-pill ${
                                    line.isExistingProduct
                                      ? 'req-draft-pill--existing'
                                      : 'req-draft-pill--new'
                                  }`}
                                >
                                  {line.isExistingProduct ? 'สินค้าเดิม' : 'สินค้าใหม่'}
                                </span>
                              </div>
                              {line.category && line.category !== 'uncategorized' && (
                                <span className="req-draft-item__cat">
                                  หมวดหมู่: {CATEGORY_LABELS[line.category]}
                                </span>
                              )}
                            </div>

                            <div className="req-draft-item__controls">
                              <div className="req-draft-stepper">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAdjustDraftQty(line.localId, -1)
                                  }
                                  aria-label={`ลดจำนวน ${line.productName}`}
                                >
                                  −
                                </button>
                                <span>
                                  {line.quantity} {line.unit}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAdjustDraftQty(line.localId, 1)
                                  }
                                  aria-label={`เพิ่มจำนวน ${line.productName}`}
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                className="req-draft-remove"
                                onClick={() => handleRemoveDraftItem(line.localId)}
                                aria-label={`ลบ ${line.productName}`}
                              >
                                ✕
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {formErrors.draftList && (
                    <span className="req-field-error" role="alert">
                      {formErrors.draftList}
                    </span>
                  )}

                  <div className="req-field">
                    <label htmlFor="req-details">รายละเอียดเพิ่มเติม / เหตุผล (ไม่บังคับ)</label>
                    <textarea
                      id="req-details"
                      rows={3}
                      placeholder="ระบุยี่ห้อ ขนาด หรือเหตุผลที่ต้องการขอสินค้า"
                      value={extraNote}
                      onChange={(e) => setExtraNote(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <button type="submit" className="submit-request-btn" data-tour="user-req-submit-area" disabled={isSubmitting}>
                {isSubmitting
                  ? 'กำลังส่งคำขอ...'
                  : draftItems.length > 0
                    ? `ส่งคำขอสินค้า (${
                        draftItems.length + (hasCurrentItemInput ? 1 : 0)
                      } รายการ)`
                    : 'ส่งคำขอสินค้า'}
              </button>
            </form>
          ) : (
            /* Tab 2: คำขอของฉัน */
            <div key="tab-mine" className="my-requests-section tab-panel-transition" data-tour="user-req-mine-area">
              <div className="requests-toolbar">
                {/* Search Input */}
                <div className="req-search-box">
                  <span className="req-search-box__icon">
                    <SearchIcon />
                  </span>
                  <input
                    type="search"
                    className="req-search-box__input"
                    placeholder="ค้นหาชื่อสินค้า หรือหมายเหตุแอดมิน..."
                    aria-label="ค้นหาชื่อสินค้า หรือหมายเหตุแอดมิน"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="req-search-box__clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="ล้างคำค้นหา"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Status Filter Dropdown */}
                <div className="status-filter-dropdown" ref={dropdownRef}>
                  <button
                    type="button"
                    className="status-filter-trigger"
                    onClick={() => setDropdownOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={dropdownOpen}
                  >
                    <span className="status-filter-trigger__left">
                      <span className="status-filter-trigger__prefix">สถานะ:</span>
                      <span
                        className={`status-dot status-dot--${statusFilter}`}
                        aria-hidden="true"
                      />
                      <span className="status-filter-trigger__label">
                        {statusFilter === 'all'
                          ? REQUEST_STATUS_FILTER_LABELS.all
                          : `${REQUEST_STATUS_FILTER_LABELS[statusFilter]} (${counts[statusFilter]})`}
                      </span>
                    </span>

                    <span className="status-filter-trigger__right">
                      {statusFilter === 'all' && (
                        <span className="status-count-pill status-count-pill--navy">
                          {counts.all}
                        </span>
                      )}
                      <ChevronDownIcon rotated={dropdownOpen} />
                    </span>
                  </button>

                  {dropdownOpen && (
                    <ul
                      className="status-filter-menu"
                      role="listbox"
                      aria-label="กรองตามสถานะคำขอสินค้า"
                    >
                      {visibleStatusFilterOptions.map((option) => {
                        const isSelected = statusFilter === option;
                        return (
                          <li key={option} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              className={`status-filter-option ${
                                isSelected ? 'status-filter-option--selected' : ''
                              }`}
                              onClick={() => {
                                setStatusFilter(option);
                                setDropdownOpen(false);
                              }}
                            >
                              <span className="status-filter-option__left">
                                <span
                                  className={`status-dot status-dot--${option}`}
                                  aria-hidden="true"
                                />
                                <span className="status-filter-option__text">
                                  {REQUEST_STATUS_FILTER_LABELS[option]}
                                </span>
                              </span>

                              <span className="status-filter-option__right">
                                <span
                                  className={`status-count-pill ${
                                    isSelected
                                      ? 'status-count-pill--navy'
                                      : 'status-count-pill--muted'
                                  }`}
                                >
                                  {counts[option]}
                                </span>
                                <span
                                  className="status-filter-option__check"
                                  aria-hidden="true"
                                >
                                  {isSelected ? <CheckIcon /> : null}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* Request Cards Grid */}
              <section className="requests-grid" aria-label="รายการคำขอสินค้าของฉัน">
                {isLoading ? (
                  <RequestCardSkeletonList count={3} label="กำลังโหลดรายการคำขอ..." />
                ) : filteredRequests.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-state__title">ไม่พบรายการคำขอสินค้า</p>
                    <p className="empty-state__desc">
                      ลองเปลี่ยนตัวกรองสถานะ หรือสลับไปที่แท็บ "ขอสินค้าใหม่"
                    </p>
                  </div>
                ) : (
                  filteredRequests.map((item) => (
                    <RequestCard
                      key={item.id}
                      request={item}
                      onCancelRequest={(req) => setCancelTarget(req)}
                      onResubmitRequest={handleResubmitRequest}
                    />
                  ))
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div
          className="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-request-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancelTarget(null);
          }}
        >
          <div className="confirm-dialog">
            <h2 id="cancel-request-title">ยืนยันการยกเลิกคำขอ?</h2>
            <p>
              ต้องการยกเลิกคำขอสินค้า <strong>{cancelTarget.productName}</strong> (
              {cancelTarget.quantity} {cancelTarget.unit}) ใช่หรือไม่
            </p>
            <div className="confirm-dialog__actions">
              <button
                type="button"
                className="confirm-dialog__btn confirm-dialog__btn--secondary"
                onClick={() => setCancelTarget(null)}
              >
                ปิด
              </button>
              <button
                type="button"
                className="confirm-dialog__btn confirm-dialog__btn--danger"
                onClick={() => void handleConfirmCancel()}
                disabled={isCancelling}
              >
                {isCancelling ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิกคำขอ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </UserLayout>
  );
}
