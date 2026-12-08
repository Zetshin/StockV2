import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../../components/BottomNav';
import CustomSelect, { type CustomSelectOption } from '../../components/CustomSelect';
import RequestCard from '../../components/RequestCard';
import StaffReceivingTab from '../../components/StaffReceivingTab';
import UnitCombobox from '../../components/UnitCombobox';
import UserHeader from '../../components/UserHeader';
import { useAuth } from '../../context/AuthContext';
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
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  type Product,
  type ProductCategory,
} from '../../types/product';
import {
  REQUEST_STATUS_FILTER_LABELS,
  type ProductRequest,
  type RequestStatusFilter,
} from '../../types/request';
import './UserProductsPage.css';
import './UserRequestsPage.css';

type ActiveTab = 'receiving' | 'new' | 'mine';

const STATUS_FILTER_OPTIONS: RequestStatusFilter[] = [
  'all',
  'pending',
  'approved',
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

interface FormErrors {
  productName?: string;
  category?: string;
  quantity?: string;
  unit?: string;
}

export default function UserRequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStaff = user?.role === 'staff';
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    user?.role === 'staff' ? 'receiving' : 'mine',
  );
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequestStatusFilter>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // New request form state
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('uncategorized');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [resubmitSourceName, setResubmitSourceName] = useState<string | null>(null);

  // Cancel confirmation modal & toast
  const [cancelTarget, setCancelTarget] = useState<ProductRequest | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
      rejected: 0,
    };
    for (const item of requests) {
      result[item.status] += 1;
    }
    return result;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return requests.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const searchable = [
        item.productName,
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

  const validateForm = (): boolean => {
    const errors: FormErrors = {};
    if (!productName.trim()) {
      errors.productName = 'กรุณากรอกชื่อสินค้า';
    }
    if (category === 'uncategorized') {
      errors.category = 'กรุณาเลือกประเภทสินค้า';
    }
    const parsedQty = Number.parseInt(quantity, 10);
    if (!quantity.trim() || Number.isNaN(parsedQty) || parsedQty <= 0) {
      errors.quantity = 'กรุณาระบุจำนวนตั้งแต่ 1 ขึ้นไป';
    }
    if (!unit.trim()) {
      errors.unit = 'กรุณาเลือกหรือเพิ่มหน่วยนับ';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitNewRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !validateForm()) return;

    const parsedQty = Number.parseInt(quantity, 10);
    const trimmedDetails = extraNote.trim();
    const trimmedUnit = unit.trim();
    const trimmedName = productName.trim();

    setIsSubmitting(true);
    try {
      const created = await createProductRequestApi({
        productName: trimmedName,
        category,
        quantity: parsedQty,
        unit: trimmedUnit,
        reason: trimmedDetails || 'ขอเพิ่มรายการสินค้าเข้าคลัง',
      });

      setUnitOptions((prev) => incrementUnitUsage(prev, trimmedUnit));
      setRequests((prev) => [created, ...prev]);
      setProductName('');
      setCategory('uncategorized');
      setQuantity('');
      setUnit('');
      setExtraNote('');
      setFormErrors({});
      setResubmitSourceName(null);
      setStatusFilter('all');
      setSearchQuery('');
      setActiveTab('mine');
      showToast(`ส่งคำขอสินค้า "${trimmedName}" เรียบร้อยแล้ว`);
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
    setProductName(target.productName);
    setCategory(target.category ?? 'uncategorized');
    setQuantity(String(target.quantity));
    setUnit(target.unit);
    setExtraNote(target.extraNote || target.reason || '');
    setFormErrors({});
    setResubmitSourceName(target.productName);
    setActiveTab('new');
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
        <main className="requests-content">
          {/* Segmented Tab Switcher */}
          <div className="requests-tabs-wrap">
            <div
              className={`requests-tabs ${isStaff ? 'requests-tabs--staff' : ''}`}
              role="tablist"
              aria-label="เมนูคำขอสินค้า"
            >
              {isStaff && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'receiving'}
                  className={`requests-tab ${
                    activeTab === 'receiving' ? 'requests-tab--active' : ''
                  }`}
                  onClick={() => setActiveTab('receiving')}
                >
                  <span>ตรวจรับเข้าคลัง</span>
                </button>
              )}

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'new'}
                className={`requests-tab ${
                  activeTab === 'new' ? 'requests-tab--active' : ''
                }`}
                onClick={() => setActiveTab('new')}
              >
                <SendPlaneIcon />
                <span>ขอสินค้าใหม่</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mine'}
                className={`requests-tab ${
                  activeTab === 'mine' ? 'requests-tab--active' : ''
                }`}
                onClick={() => setActiveTab('mine')}
              >
                <span>{isStaff ? 'รายการคำขอ' : 'คำขอของฉัน'}</span>
              </button>
            </div>
          </div>

          {activeTab === 'receiving' && isStaff ? (
            <StaffReceivingTab
              products={products}
              requests={requests}
              actorName={user?.name || user?.username || 'Staff'}
              onStockSynced={(nextProducts, message) => {
                setProducts(nextProducts);
                showToast(message);
              }}
            />
          ) : activeTab === 'new' ? (
            /* Tab 1: ขอสินค้าใหม่ */
            <form
              className="new-request-section"
              onSubmit={handleSubmitNewRequest}
              noValidate
            >
              <div className="new-request-card">
                <header className="new-request-card__header">
                  <h1>เพิ่มรายการสินค้าใหม่</h1>
                  <p>กรอกข้อมูลสินค้าที่ไม่พบในรายการ</p>
                </header>

                {resubmitSourceName && (
                  <div className="resubmit-banner">
                    <span>กำลังแก้ไขข้อมูลจากคำขอ "{resubmitSourceName}"</span>
                    <button
                      type="button"
                      onClick={() => {
                        setResubmitSourceName(null);
                        setProductName('');
                        setCategory('uncategorized');
                        setQuantity('');
                        setUnit('');
                        setExtraNote('');
                      }}
                    >
                      ล้างข้อมูล
                    </button>
                  </div>
                )}

                <div className="new-request-form">
                  <div className="req-field">
                    <label htmlFor="req-product-name">
                      ชื่อสินค้า <span className="req-required">*</span>
                    </label>
                    <input
                      id="req-product-name"
                      type="text"
                      placeholder="เช่น น้ำดื่ม 600 มล."
                      value={productName}
                      onChange={(e) => {
                        setProductName(e.target.value);
                        if (formErrors.productName) {
                          setFormErrors((prev) => ({ ...prev, productName: undefined }));
                        }
                      }}
                      className={formErrors.productName ? 'has-error' : ''}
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
                          setFormErrors((prev) => ({ ...prev, category: undefined }));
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
                          setFormErrors((prev) => ({ ...prev, quantity: undefined }));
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
                          setFormErrors((prev) => ({ ...prev, unit: undefined }));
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

                  <div className="req-field">
                    <label htmlFor="req-details">รายละเอียดเพิ่มเติม (ไม่บังคับ)</label>
                    <textarea
                      id="req-details"
                      rows={3}
                      placeholder="ระบุยี่ห้อ ขนาด หรือรายละเอียดสินค้า"
                      value={extraNote}
                      onChange={(e) => setExtraNote(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <button type="submit" className="submit-request-btn" disabled={isSubmitting}>
                {isSubmitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอสินค้า'}
              </button>
            </form>
          ) : (
            /* Tab 2: คำขอของฉัน */
            <div className="my-requests-section">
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
                      {STATUS_FILTER_OPTIONS.map((option) => {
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
                  <div className="empty-state">
                    <p className="empty-state__title">กำลังโหลดรายการคำขอ...</p>
                  </div>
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

      <BottomNav />
    </div>
  );
}
