import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import {
  ProductSortDropdown,
  sortProducts,
  type ProductSortOption,
} from '../../components/ProductToolbarControls';
import { useIsMobileViewport } from '../../hooks/useIsMobileViewport';
import { ProductCardSkeletonList } from '../../components/SkeletonLoader';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import UserLayout from '../../components/UserLayout';
import { useAuth } from '../../context/AuthContext';
import {
  createProductApi,
  createProductsBulkApi,
  fetchProducts,
  HIDDEN_PRODUCTS_CHANGE_EVENT,
  setProductsHidden,
  updateProductApi,
  updateProductQuantityApi,
  updateProductStatusApi,
} from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  CATEGORY_FILTER_OPTIONS,
  CATEGORY_LABELS,
  getProductStatus,
  STATUS_LABELS,
  type CategoryFilter,
  type Product,
  type ProductCategory,
  type ProductFormValues,
  type StockStatus,
} from '../../types/product';
import './UserProductsPage.css';
import '../admin/AdminProductsPage.css';

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`category-pill__chevron ${rotated ? 'category-pill__chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function EyeOffIcon({ size = 17 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

function EyeIcon({ size = 17 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

const STATUS_SORT_WEIGHT: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  in_stock: 2,
};

export default function UserProductsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isReadOnly = user?.role === 'user';
  const canManageStock = !isReadOnly;
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [sortBy, setSortBy] = useState<ProductSortOption>('status');
  const isCompactView = useIsMobileViewport();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Hide / Restore Mode state (assigned staff & admin)
  const [selectMode, setSelectMode] = useState(false);
  const [showHiddenOnly, setShowHiddenOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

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

  const refreshProducts = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const list = await fetchProducts();
      setProducts(list);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสินค้าได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts(true);
  }, [refreshProducts]);

  useRealtimeSync(['products'], () => {
    void refreshProducts(false);
  });

  useEffect(() => {
    const handleHiddenChange = () => {
      void refreshProducts(false);
    };
    window.addEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, handleHiddenChange);
    return () => {
      window.removeEventListener(HIDDEN_PRODUCTS_CHANGE_EVENT, handleHiddenChange);
    };
  }, [refreshProducts]);

  useEffect(() => {
    const state = location.state as { toastMessage?: string } | null;
    if (state?.toastMessage) {
      void refreshProducts(false);
      showToast(state.toastMessage);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, refreshProducts, showToast]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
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

  const activeProducts = useMemo(
    () => products.filter((item) => !item.isHidden),
    [products],
  );

  const hiddenProducts = useMemo(
    () => products.filter((item) => Boolean(item.isHidden)),
    [products],
  );

  const stats = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let inStockCount = 0;
    const urgentItems: Product[] = [];

    for (const item of activeProducts) {
      const status = getProductStatus(item);
      if (status === 'out') {
        outCount += 1;
        urgentItems.push(item);
      } else if (status === 'low') {
        lowCount += 1;
        urgentItems.push(item);
      } else {
        inStockCount += 1;
      }
    }

    urgentItems.sort(
      (a, b) =>
        STATUS_SORT_WEIGHT[getProductStatus(a)] - STATUS_SORT_WEIGHT[getProductStatus(b)],
    );

    return {
      outCount,
      lowCount,
      inStockCount,
      restockCount: outCount + lowCount,
      totalCount: activeProducts.length,
      urgentItems,
    };
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const source = canManageStock && showHiddenOnly ? hiddenProducts : activeProducts;

    const matched = source.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (
        !(canManageStock && showHiddenOnly) &&
        statusFilter !== 'all' &&
        getProductStatus(item) !== statusFilter
      ) {
        return false;
      }
      if (query) {
        const haystacks = [
          item.name,
          item.categoryLabel ?? '',
          CATEGORY_LABELS[item.category],
          item.unit,
        ]
          .join(' ')
          .toLowerCase();
        return haystacks.includes(query);
      }
      return true;
    });

    return sortProducts(matched, sortBy);
  }, [
    activeProducts,
    hiddenProducts,
    canManageStock,
    showHiddenOnly,
    selectedCategory,
    statusFilter,
    searchQuery,
    sortBy,
  ]);

  const handleSaveQuantity = async (productId: string, nextQuantity: number) => {
    const target = products.find((p) => p.id === productId);
    try {
      const updated = await updateProductQuantityApi(productId, nextQuantity);
      setProducts((prev) => prev.map((item) => (item.id === productId ? updated : item)));
      if (target) {
        const delta = updated.quantity - target.quantity;
        const deltaLabel = delta > 0 ? `+${delta}` : `${delta}`;
        showToast(
          `อัปเดต "${updated.name}" ${deltaLabel} ${updated.unit} (คงเหลือ ${updated.quantity} ${updated.unit})`,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกยอดสินค้าได้');
    }
  };

  const handleChangeStatus = async (productId: string, nextStatus: StockStatus) => {
    try {
      const updated = await updateProductStatusApi(productId, nextStatus);
      setProducts((prev) => prev.map((item) => (item.id === productId ? updated : item)));
      showToast(`อัปเดตสถานะ "${updated.name}" เป็น ${STATUS_LABELS[nextStatus]}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะสินค้าได้');
    }
  };

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (product: Product) => {
    setEditingProduct(product);
    setModalOpen(true);
  };

  const handleSubmitModal = async (values: ProductFormValues) => {
    if (editingProduct) {
      const updated = await updateProductApi(editingProduct.id, values, {
        isAdmin: canManageStock,
      });
      setProducts((prev) =>
        prev.map((item) => (item.id === editingProduct.id ? updated : item)),
      );
      showToast(`แก้ไข "${updated.name}" เรียบร้อยแล้ว`);
    } else {
      const created = await createProductApi(values);
      setProducts((prev) => [created, ...prev]);
      setShowHiddenOnly(false);
      showToast(`เพิ่มสินค้า "${created.name}" เรียบร้อยแล้ว`);
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleSubmitMultipleModal = async (items: ProductFormValues[]) => {
    if (items.length === 0) return;
    const createdList = await createProductsBulkApi(items);
    if (createdList.length > 0) {
      setProducts((prev) => [...createdList, ...prev]);
      setShowHiddenOnly(false);
      showToast(
        createdList.length === 1
          ? `เพิ่มสินค้า "${createdList[0].name}" เรียบร้อยแล้ว`
          : `เพิ่มสินค้าใหม่ ${createdList.length} รายการเรียบร้อยแล้ว`,
      );
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const visibleIds = useMemo(
    () => filteredProducts.map((item) => item.id),
    [filteredProducts],
  );

  const selectedVisibleCount = useMemo(
    () => visibleIds.filter((id) => selectedIds.includes(id)).length,
    [visibleIds, selectedIds],
  );

  const isAllVisibleSelected =
    visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const isSomeVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;

  const handleToggleSelectMode = () => {
    setSelectMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedIds([]);
      }
      return next;
    });
  };

  const handleToggleHiddenView = () => {
    setShowHiddenOnly((prev) => !prev);
    setSelectedIds([]);
    setSelectMode(false);
    setBulkConfirmOpen(false);
  };

  const handleToggleSelect = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleToggleSelectAll = () => {
    if (isAllVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...visibleIds]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleConfirmBulkHide = () => {
    if (selectedIds.length === 0) return;
    const hideTargets = products.filter((item) => selectedIds.includes(item.id));
    const count = hideTargets.length;
    const updated = setProductsHidden(products, selectedIds, true);
    setProducts(updated);
    setSelectedIds([]);
    setBulkConfirmOpen(false);
    setSelectMode(false);
    showToast(`ตั้งสินค้าไม่ใช้งาน ${count} รายการแล้ว (ดูได้ที่ "รายการที่ไม่ใช้งาน")`);
  };

  const handleBulkRestore = () => {
    if (selectedIds.length === 0) return;
    const restoreTargets = products.filter((item) => selectedIds.includes(item.id));
    const count = restoreTargets.length;
    const updated = setProductsHidden(products, selectedIds, false);
    setProducts(updated);
    setSelectedIds([]);
    setSelectMode(false);
    if (!updated.some((item) => item.isHidden)) {
      setShowHiddenOnly(false);
    }
    showToast(`นำสินค้า ${count} รายการกลับมาใช้งานแล้ว`);
  };

  const handleToggleHideSingle = (productId: string, nextHidden: boolean) => {
    const target = products.find((p) => p.id === productId);
    const updated = setProductsHidden(products, [productId], nextHidden);
    setProducts(updated);
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
    setModalOpen(false);
    setEditingProduct(null);
    if (target) {
      if (nextHidden) {
        showToast(`ตั้งสินค้า "${target.name}" เป็นไม่ใช้งานแล้ว (ดูได้ที่ "รายการที่ไม่ใช้งาน")`);
      } else {
        if (showHiddenOnly && !updated.some((item) => item.isHidden)) {
          setShowHiddenOnly(false);
          setSelectMode(false);
        }
        showToast(`นำสินค้า "${target.name}" กลับมาใช้งานแล้ว`);
      }
    }
  };

  const handleRestoreSingle = (productId: string) => {
    handleToggleHideSingle(productId, false);
  };

  const selectedProductNames = useMemo(
    () =>
      products
        .filter((item) => selectedIds.includes(item.id))
        .map((item) => item.name),
    [products, selectedIds],
  );

  const handleSelectNotification = (product: Product) => {
    if (isReadOnly) {
      setSearchQuery(product.name);
      return;
    }
    navigate(`/user/products/${product.id}/status`);
  };

  const defaultModalCategory: ProductCategory =
    selectedCategory === 'all' ? 'uncategorized' : selectedCategory;

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'all' ||
    (!(canManageStock && showHiddenOnly) && statusFilter !== 'all');

  return (
    <UserLayout
      urgentItems={stats.urgentItems}
      badgeCount={stats.outCount}
      onSelectNotification={handleSelectNotification}
    >
      <div className="user-shell__container">
        <main className="products-content">
          {/* Top Overview + Primary Action */}
          <div className="products-top-row" data-tour="products-top">
            <div className="restock-card restock-card--static">
              <span className="restock-card__count">{stats.restockCount}</span>
              <div className="restock-card__text">
                <span className="restock-card__title">รายการที่ต้องเติม</span>
                <span className="restock-card__sub">
                  หมด {stats.outCount} · ใกล้หมด {stats.lowCount} · ทั้งหมด{' '}
                  {stats.totalCount} รายการ
                </span>
              </div>
            </div>

            {!isReadOnly && (
              <button
                type="button"
                className="add-product-btn"
                data-tour="products-add-btn"
                onClick={handleOpenAddModal}
              >
                + เพิ่มสินค้า
              </button>
            )}
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className={canManageStock ? 'admin-products-toolbar' : 'products-toolbar'} data-tour="products-toolbar">
            <div className="search-box">
              <input
                type="search"
                className="search-box__input"
                placeholder={
                  canManageStock && showHiddenOnly ? 'ค้นหารายการที่ไม่ใช้งาน' : 'ค้นหาสินค้า'
                }
                aria-label={
                  canManageStock && showHiddenOnly ? 'ค้นหารายการที่ไม่ใช้งาน' : 'ค้นหาสินค้า'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-box__clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="ล้างคำค้นหา"
                >
                  ✕
                </button>
              )}
            </div>

            {canManageStock ? (
              <div className="admin-products-filter-row">
                <div className="filter-bar">
                  <div className="category-dropdown" ref={dropdownRef}>
                    <button
                      type="button"
                      className={`category-pill ${
                        selectedCategory !== 'all' ? 'category-pill--active' : ''
                      }`}
                      onClick={() => setDropdownOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={dropdownOpen}
                    >
                      <span>{CATEGORY_LABELS[selectedCategory]}</span>
                      <ChevronDownIcon rotated={dropdownOpen} />
                    </button>

                    {dropdownOpen && (
                      <ul
                        className="category-menu"
                        role="listbox"
                        aria-label="เลือกหมวดหมู่สินค้า"
                      >
                        {CATEGORY_FILTER_OPTIONS.map((option) => {
                          const isSelected = selectedCategory === option;
                          return (
                            <li key={option} role="option" aria-selected={isSelected}>
                              <button
                                type="button"
                                className={`category-menu__item ${
                                  isSelected ? 'category-menu__item--active' : ''
                                }`}
                                onClick={() => {
                                  setSelectedCategory(option);
                                  setDropdownOpen(false);
                                }}
                              >
                                <span>
                                  {option === 'all' ? 'สินค้าทั้งหมด' : CATEGORY_LABELS[option]}
                                </span>
                                {isSelected && <span className="category-menu__check">✓</span>}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {!showHiddenOnly && (
                    <StatusFilterDropdown
                      outCount={stats.outCount}
                      lowCount={stats.lowCount}
                      inStockCount={stats.inStockCount}
                      totalCount={stats.totalCount}
                      activeStatus={statusFilter}
                      onChangeStatus={setStatusFilter}
                    />
                  )}

                  <ProductSortDropdown value={sortBy} onChange={setSortBy} />
                </div>

                <div className="admin-products-meta-row">
                  <span className="admin-products-mobile-count">
                    {hasActiveFilter
                      ? `พบ ${filteredProducts.length} รายการ`
                      : `${filteredProducts.length} รายการ`}
                  </span>

                  <div className="admin-products-action-btns" data-tour="products-hide-controls">
                    {(hiddenProducts.length > 0 || showHiddenOnly) && (
                      <button
                        type="button"
                        className={`hidden-view-btn ${
                          showHiddenOnly ? 'hidden-view-btn--active' : ''
                        }`}
                        onClick={handleToggleHiddenView}
                        aria-pressed={showHiddenOnly}
                      >
                        <EyeIcon size={15} />
                        <span className="hidden-view-btn__label-full">
                          รายการที่ไม่ใช้งาน ({hiddenProducts.length})
                        </span>
                        <span className="hidden-view-btn__label-short">
                          ดูไม่ใช้งาน ({hiddenProducts.length})
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      className={`hide-mode-btn ${selectMode ? 'hide-mode-btn--active' : ''}`}
                      onClick={handleToggleSelectMode}
                      aria-pressed={selectMode}
                      aria-label={
                        showHiddenOnly
                          ? selectMode
                            ? 'ออกจากโหมดเลือกนำกลับมาใช้งานหลายรายการ'
                            : 'เลือกนำกลับมาใช้งานหลายรายการ'
                          : selectMode
                            ? 'ออกจากโหมดไม่ใช้งาน'
                            : 'เข้าสู่โหมดตั้งสินค้าไม่ใช้งาน'
                      }
                      title={
                        showHiddenOnly
                          ? 'เลือกนำกลับมาใช้งานหลายรายการ'
                          : selectMode
                            ? 'ออกจากโหมดไม่ใช้งาน'
                            : 'ตั้งสินค้าไม่ใช้งานหลายรายการ'
                      }
                    >
                      {showHiddenOnly ? <EyeIcon size={15} /> : <EyeOffIcon size={15} />}
                      <span>
                        {selectMode
                          ? 'ยกเลิก'
                          : showHiddenOnly
                            ? 'เลือกหลายรายการ'
                            : 'ไม่ใช้งาน'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="filter-bar">
                <div className="category-dropdown" ref={dropdownRef}>
                  <button
                    type="button"
                    className={`category-pill ${
                      selectedCategory !== 'all' ? 'category-pill--active' : ''
                    }`}
                    onClick={() => setDropdownOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={dropdownOpen}
                  >
                    <span>{CATEGORY_LABELS[selectedCategory]}</span>
                    <ChevronDownIcon rotated={dropdownOpen} />
                  </button>

                  {dropdownOpen && (
                    <ul
                      className="category-menu"
                      role="listbox"
                      aria-label="เลือกหมวดหมู่สินค้า"
                    >
                      {CATEGORY_FILTER_OPTIONS.map((option) => {
                        const isSelected = selectedCategory === option;
                        return (
                          <li key={option} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              className={`category-menu__item ${
                                isSelected ? 'category-menu__item--active' : ''
                              }`}
                              onClick={() => {
                                setSelectedCategory(option);
                                setDropdownOpen(false);
                              }}
                            >
                              <span>
                                {option === 'all' ? 'สินค้าทั้งหมด' : CATEGORY_LABELS[option]}
                              </span>
                              {isSelected && <span className="category-menu__check">✓</span>}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <StatusFilterDropdown
                  outCount={stats.outCount}
                  lowCount={stats.lowCount}
                  inStockCount={stats.inStockCount}
                  totalCount={stats.totalCount}
                  activeStatus={statusFilter}
                  onChangeStatus={setStatusFilter}
                />

                <ProductSortDropdown value={sortBy} onChange={setSortBy} />
              </div>
            )}
          </div>

          {/* Hidden Items View Banner */}
          {canManageStock && showHiddenOnly && (
            <div className="hidden-view-banner" role="region" aria-label="รายการที่ไม่ใช้งาน">
              <div className="hidden-view-banner__info">
                <div className="hidden-view-banner__title-row">
                  <EyeOffIcon size={16} />
                  <strong>รายการที่ไม่ใช้งาน ({hiddenProducts.length} รายการ)</strong>
                </div>
                <p className="hidden-view-banner__desc">
                  รายการเหล่านี้จะไม่แสดงในหน้าหลักและหน้าผู้ใช้ ข้อมูลยังคงอยู่ครบและนำกลับมาใช้งานได้ตลอด
                </p>
              </div>
              <button
                type="button"
                className="hidden-view-banner__back"
                onClick={handleToggleHiddenView}
              >
                กลับไปรายการปกติ
              </button>
            </div>
          )}

          {/* Bulk Hide / Restore Selection Bar */}
          {canManageStock && selectMode && (
            <div
              className="bulk-hide-bar"
              role="region"
              aria-label={
                showHiddenOnly ? 'แถบเลือกนำสินค้ากลับมาใช้งาน' : 'แถบเลือกตั้งสินค้าไม่ใช้งาน'
              }
            >
              <button
                type="button"
                className="bulk-select-all"
                onClick={handleToggleSelectAll}
                disabled={filteredProducts.length === 0}
              >
                <span
                  className={`bulk-checkbox ${
                    isAllVisibleSelected
                      ? 'bulk-checkbox--checked'
                      : isSomeVisibleSelected
                        ? 'bulk-checkbox--indeterminate'
                        : ''
                  }`}
                  aria-hidden="true"
                >
                  {isAllVisibleSelected ? (
                    <CheckIcon />
                  ) : isSomeVisibleSelected ? (
                    <MinusIcon />
                  ) : null}
                </span>
                <span>เลือกทั้งหมด</span>
              </button>

              {showHiddenOnly ? (
                <button
                  type="button"
                  className="bulk-restore-btn"
                  disabled={selectedIds.length === 0}
                  onClick={handleBulkRestore}
                >
                  <EyeIcon size={16} />
                  <span>นำกลับมาใช้งาน ({selectedIds.length})</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="bulk-hide-btn"
                  disabled={selectedIds.length === 0}
                  onClick={() => setBulkConfirmOpen(true)}
                >
                  <EyeOffIcon size={16} />
                  <span>ไม่ใช้งานที่เลือก ({selectedIds.length})</span>
                </button>
              )}
            </div>
          )}

          {/* Product Cards Responsive Grid */}
          <section
            className={`product-list ${
              isCompactView ? 'product-list--compact' : ''
            }`}
            aria-label="รายการสินค้า"
            data-tour="products-grid"
          >
            {isLoading ? (
              <ProductCardSkeletonList count={4} compact={isCompactView} />
            ) : loadError ? (
              <div className="empty-state">
                <p className="empty-state__title">โหลดข้อมูลไม่สำเร็จ</p>
                <p className="empty-state__desc">{loadError}</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">
                  {canManageStock && showHiddenOnly
                    ? 'ไม่มีรายการสินค้าที่ไม่ใช้งาน'
                    : 'ไม่พบรายการสินค้า'}
                </p>
                <p className="empty-state__desc">
                  {canManageStock && showHiddenOnly
                    ? 'หากคุณตั้งสินค้าเป็นไม่ใช้งาน รายการจะมาแสดงที่นี่เพื่อให้สามารถนำกลับมาใช้งานใหม่ได้'
                    : isReadOnly
                      ? 'ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือตัวกรองสถานะ'
                      : 'ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือกด "+ เพิ่มสินค้า"'}
                </p>
              </div>
            ) : (
              filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  readOnly={isReadOnly}
                  compact={isCompactView}
                  selectionMode={canManageStock && selectMode}
                  selected={selectedIds.includes(product.id)}
                  onToggleSelect={handleToggleSelect}
                  onSaveQuantity={handleSaveQuantity}
                  onChangeStatus={handleChangeStatus}
                  onEdit={handleOpenEditModal}
                  onRestore={
                    canManageStock && showHiddenOnly ? handleRestoreSingle : undefined
                  }
                />
              ))
            )}
          </section>
        </main>
      </div>

      {/* Bulk Hide Confirmation Modal */}
      {canManageStock && bulkConfirmOpen && (
        <div
          className="bulk-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-hide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBulkConfirmOpen(false);
          }}
        >
          <div className="bulk-confirm-dialog">
            <h2 id="bulk-hide-title">
              ยืนยันตั้งสินค้าไม่ใช้งาน {selectedIds.length} รายการ?
            </h2>
            <p className="bulk-confirm-dialog__desc">
              รายการที่เลือกจะถูกย้ายไปยังรายการที่ไม่ใช้งานและไม่แสดงในหน้าหลัก ข้อมูลสินค้าจะยังคงอยู่และนำกลับมาใช้งานได้ตลอดเวลา:
            </p>
            <ul className="bulk-confirm-dialog__list">
              {selectedProductNames.slice(0, 5).map((name) => (
                <li key={name}>{name}</li>
              ))}
              {selectedProductNames.length > 5 && (
                <li>และอีก {selectedProductNames.length - 5} รายการ</li>
              )}
            </ul>
            <div className="bulk-confirm-dialog__actions">
              <button
                type="button"
                className="bulk-confirm-dialog__btn bulk-confirm-dialog__btn--cancel"
                onClick={() => setBulkConfirmOpen(false)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="bulk-confirm-dialog__btn bulk-confirm-dialog__btn--hide"
                onClick={handleConfirmBulkHide}
              >
                ยืนยันไม่ใช้งาน ({selectedIds.length})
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

      {!isReadOnly && (
        <ProductFormModal
          isOpen={modalOpen}
          editingProduct={editingProduct}
          existingProducts={products}
          defaultCategory={defaultModalCategory}
          canEditAdminFields={canManageStock}
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          onSelectExistingProduct={(target) => {
            setEditingProduct(target);
          }}
          onSubmit={handleSubmitModal}
          onSubmitMultiple={handleSubmitMultipleModal}
          onToggleHide={handleToggleHideSingle}
        />
      )}
    </UserLayout>
  );
}
