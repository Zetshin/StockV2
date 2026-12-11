import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import UserLayout from '../../components/UserLayout';
import { useAuth } from '../../context/AuthContext';
import {
  createProductApi,
  deleteProductApi,
  fetchProducts,
  filterVisibleProducts,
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
import '../../components/admin/ReceivePurchaseModal.css';
import './UserProductsPage.css';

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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Multi-select bulk cancel products state (assigned staff & admin)
  const [selectCancelMode, setSelectCancelMode] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteProgress, setBulkDeleteProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);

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

  const visibleProducts = useMemo(
    () => filterVisibleProducts(products),
    [products],
  );

  const stats = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let inStockCount = 0;
    const urgentItems: Product[] = [];

    for (const item of visibleProducts) {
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
      totalCount: visibleProducts.length,
      urgentItems,
    };
  }, [visibleProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return visibleProducts
      .filter((item) => {
        if (selectedCategory !== 'all' && item.category !== selectedCategory) {
          return false;
        }
        if (statusFilter !== 'all' && getProductStatus(item) !== statusFilter) {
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
      })
      .sort(
        (a, b) =>
          STATUS_SORT_WEIGHT[getProductStatus(a)] - STATUS_SORT_WEIGHT[getProductStatus(b)],
      );
  }, [visibleProducts, selectedCategory, statusFilter, searchQuery]);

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

  const handleOpenStatusPage = (product: Product) => {
    navigate(`/user/products/${product.id}/status`);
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
      showToast(`เพิ่มสินค้า "${created.name}" เรียบร้อยแล้ว`);
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleRequestDeleteProduct = (productId: string) => {
    const target = products.find((p) => p.id === productId) ?? null;
    setModalOpen(false);
    setEditingProduct(null);
    setDeleteTarget(target);
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteProductApi(deleteTarget.id);
      setProducts((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast(`ยกเลิกสินค้า "${deleteTarget.name}" ออกจากคลังแล้ว`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ไม่สามารถยกเลิกสินค้าได้',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedCancelProducts = useMemo(
    () =>
      filteredProducts.filter((prod) => selectedProductIds.includes(prod.id)),
    [filteredProducts, selectedProductIds],
  );

  const allVisibleProductsSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((prod) => selectedProductIds.includes(prod.id));

  const toggleSelectCancelMode = () => {
    setSelectCancelMode((prev) => {
      if (prev) setSelectedProductIds([]);
      return !prev;
    });
  };

  const handleToggleSelectProduct = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleToggleSelectAllProducts = () => {
    const visibleIds = filteredProducts.map((prod) => prod.id);
    if (allVisibleProductsSelected) {
      setSelectedProductIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id)),
      );
    } else {
      setSelectedProductIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds])),
      );
    }
  };

  const handleConfirmBulkDeleteProducts = async () => {
    if (isBulkDeleting || selectedCancelProducts.length === 0) return;
    setIsBulkDeleting(true);
    setBulkDeleteError(null);
    const targets = [...selectedCancelProducts];
    setBulkDeleteProgress({ done: 0, total: targets.length });

    const succeededIds: string[] = [];
    const failedNames: string[] = [];

    for (let i = 0; i < targets.length; i += 1) {
      const target = targets[i];
      try {
        await deleteProductApi(target.id);
        succeededIds.push(target.id);
      } catch {
        failedNames.push(target.name);
      }
      setBulkDeleteProgress({ done: i + 1, total: targets.length });
    }

    if (succeededIds.length > 0) {
      const removedSet = new Set(succeededIds);
      setProducts((prev) => prev.filter((item) => !removedSet.has(item.id)));
      setSelectedProductIds((prev) => prev.filter((id) => !removedSet.has(id)));
    }

    if (failedNames.length === 0) {
      showToast(`ยกเลิกสินค้า ${succeededIds.length} รายการออกจากคลังแล้ว`);
      setBulkCancelOpen(false);
      setSelectCancelMode(false);
      setSelectedProductIds([]);
    } else {
      setBulkDeleteError(
        `ยกเลิกสำเร็จ ${succeededIds.length} รายการ · ไม่สำเร็จ ${failedNames.length} รายการ (${failedNames.join(', ')})`,
      );
    }

    setIsBulkDeleting(false);
    setBulkDeleteProgress(null);
  };

  const handleSelectNotification = (product: Product) => {
    if (isReadOnly) {
      setSearchQuery(product.name);
      return;
    }
    navigate(`/user/products/${product.id}/status`);
  };

  const defaultModalCategory: ProductCategory =
    selectedCategory === 'all' ? 'uncategorized' : selectedCategory;

  return (
    <UserLayout
      urgentItems={stats.urgentItems}
      badgeCount={stats.outCount}
      onSelectNotification={handleSelectNotification}
    >
      <div className="user-shell__container">
        <main className="products-content">
          {/* Top Overview + Primary Action */}
          <div className="products-top-row">
            {isReadOnly ? (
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
            ) : (
              <button
                type="button"
                className="restock-card"
                onClick={() => navigate('/user/receive')}
                aria-label="ไปที่หน้ารับเข้าคลังสำหรับรายการที่ต้องเติม"
              >
                <span className="restock-card__count">{stats.restockCount}</span>
                <div className="restock-card__text">
                  <span className="restock-card__title">
                    รายการที่ต้องเติม · กดเพื่อรับเข้าคลัง →
                  </span>
                  <span className="restock-card__sub">
                    หมด {stats.outCount} · ใกล้หมด {stats.lowCount} · ทั้งหมด{' '}
                    {stats.totalCount} รายการ
                  </span>
                </div>
              </button>
            )}

            {!isReadOnly && (
              <button
                type="button"
                className="add-product-btn"
                onClick={handleOpenAddModal}
              >
                + เพิ่มสินค้าใหม่
              </button>
            )}
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className="products-toolbar">
            <div className="search-box">
              <input
                type="search"
                className="search-box__input"
                placeholder="ค้นหาสินค้า"
                aria-label="ค้นหาสินค้า"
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

            <div className="filter-bar">
              <div className="category-dropdown" ref={dropdownRef}>
                <button
                  type="button"
                  className="category-pill"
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

              {canManageStock && filteredProducts.length > 0 && (
                <button
                  type="button"
                  className={`multi-cancel-toggle-btn ${
                    selectCancelMode ? 'multi-cancel-toggle-btn--active' : ''
                  }`}
                  style={{ marginLeft: 'auto' }}
                  onClick={toggleSelectCancelMode}
                >
                  {selectCancelMode ? 'ปิดโหมดยกเลิก' : 'ยกเลิกหลายรายการ'}
                </button>
              )}
            </div>
          </div>

          {canManageStock && selectCancelMode && filteredProducts.length > 0 && (
            <div className="multi-cancel-bar" role="region" aria-label="แถบยกเลิกสินค้าหลายรายการ">
              <div className="multi-cancel-bar__left">
                <button
                  type="button"
                  className="multi-cancel-bar__select-all"
                  onClick={handleToggleSelectAllProducts}
                >
                  <span
                    className={`multi-select-checkbox ${
                      allVisibleProductsSelected
                        ? 'multi-select-checkbox--checked'
                        : ''
                    }`}
                    aria-hidden="true"
                  >
                    {allVisibleProductsSelected ? '✓' : ''}
                  </span>
                  <span>เลือกทั้งหมด ({filteredProducts.length})</span>
                </button>
                <span className="multi-cancel-bar__count">
                  เลือกแล้ว {selectedCancelProducts.length} รายการ
                </span>
              </div>

              <div className="multi-cancel-bar__actions">
                <button
                  type="button"
                  className="multi-cancel-bar__exit"
                  onClick={toggleSelectCancelMode}
                >
                  ปิด
                </button>
                <button
                  type="button"
                  className="multi-cancel-bar__confirm"
                  disabled={selectedCancelProducts.length === 0}
                  onClick={() => {
                    setBulkDeleteError(null);
                    setBulkCancelOpen(true);
                  }}
                >
                  ยกเลิกที่เลือก ({selectedCancelProducts.length})
                </button>
              </div>
            </div>
          )}

          {/* Product Cards Responsive Grid */}
          <section className="product-list" aria-label="รายการสินค้า">
            {isLoading ? (
              <div className="empty-state">
                <p className="empty-state__title">กำลังโหลดรายการสินค้า...</p>
              </div>
            ) : loadError ? (
              <div className="empty-state">
                <p className="empty-state__title">โหลดข้อมูลไม่สำเร็จ</p>
                <p className="empty-state__desc">{loadError}</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">ไม่พบรายการสินค้า</p>
                <p className="empty-state__desc">
                  {isReadOnly
                    ? 'ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือตัวกรองสถานะ'
                    : 'ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือกด "+ เพิ่มสินค้าใหม่"'}
                </p>
              </div>
            ) : (
              filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  readOnly={isReadOnly}
                  selectionMode={canManageStock && selectCancelMode}
                  selected={selectedProductIds.includes(product.id)}
                  onToggleSelect={handleToggleSelectProduct}
                  onSaveQuantity={handleSaveQuantity}
                  onChangeStatus={handleChangeStatus}
                  onEdit={handleOpenEditModal}
                  onOpenStatusPage={handleOpenStatusPage}
                />
              ))
            )}
          </section>
        </main>
      </div>

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {!isReadOnly && (
        <ProductFormModal
          isOpen={modalOpen}
          editingProduct={editingProduct}
          defaultCategory={defaultModalCategory}
          canEditAdminFields={canManageStock}
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          onSubmit={handleSubmitModal}
          onDelete={canManageStock ? handleRequestDeleteProduct : undefined}
          deleteLabel="ยกเลิกสินค้า"
        />
      )}
      {deleteTarget && (
        <div
          className="receive-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-stock-product-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="receive-modal">
            <header className="receive-modal__header">
              <h2 id="cancel-stock-product-title">ยืนยันยกเลิกสินค้า</h2>
              <button
                type="button"
                className="receive-modal__close"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </header>

            <div className="receive-modal__summary">
              <div className="receive-modal__summary-top">
                <strong>{deleteTarget.name}</strong>
                <span className="receive-modal__summary-qty">
                  {deleteTarget.trackingType === 'quantity'
                    ? `คงเหลือ ${deleteTarget.quantity} ${deleteTarget.unit}`
                    : STATUS_LABELS[getProductStatus(deleteTarget)]}
                </span>
              </div>
              <p className="receive-modal__summary-sub">
                ต้องการยกเลิกและนำรายการสินค้านี้ออกจากคลังใช่หรือไม่? ระบบจะบันทึกประวัติการยกเลิกไว้ในระบบ
              </p>
            </div>

            <div className="receive-modal__actions">
              <button
                type="button"
                className="receive-modal__btn receive-modal__btn--cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                ไม่ยกเลิก
              </button>
              <button
                type="button"
                className="receive-modal__btn receive-modal__btn--danger"
                onClick={() => void handleConfirmDeleteProduct()}
                disabled={isDeleting}
              >
                {isDeleting ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิกสินค้า'}
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkCancelOpen && selectedCancelProducts.length > 0 && (
        <div
          className="receive-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-cancel-stock-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isBulkDeleting) {
              setBulkCancelOpen(false);
            }
          }}
        >
          <div className="receive-modal receive-modal--bulk">
            <header className="receive-modal__header">
              <div className="receive-modal__title-wrap">
                <h2 id="bulk-cancel-stock-title">ยืนยันยกเลิกสินค้าหลายรายการ</h2>
                <span className="receive-modal__count-badge receive-modal__count-badge--danger">
                  {selectedCancelProducts.length} รายการ
                </span>
              </div>
              <button
                type="button"
                className="receive-modal__close"
                onClick={() => setBulkCancelOpen(false)}
                disabled={isBulkDeleting}
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </header>

            <div className="receive-modal__banner receive-modal__banner--danger">
              ต้องการยกเลิกและนำสินค้าที่เลือกทั้งหมด{' '}
              <strong>{selectedCancelProducts.length} รายการ</strong> ออกจากคลังใช่หรือไม่?
              ระบบจะบันทึกประวัติการยกเลิกทุกรายการไว้ในระบบ
            </div>

            <ul className="bulk-receive-list" aria-label="รายการสินค้าที่จะยกเลิก">
              {selectedCancelProducts.map((prod) => (
                <li key={prod.id} className="bulk-receive-item">
                  <div className="bulk-receive-item__top">
                    <strong>{prod.name}</strong>
                    <span className="bulk-receive-item__qty-danger">
                      {prod.trackingType === 'quantity'
                        ? `คงเหลือ ${prod.quantity} ${prod.unit}`
                        : STATUS_LABELS[getProductStatus(prod)]}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {bulkDeleteError && (
              <p className="receive-modal__error" role="alert">
                {bulkDeleteError}
              </p>
            )}

            <div className="receive-modal__actions">
              <button
                type="button"
                className="receive-modal__btn receive-modal__btn--cancel"
                onClick={() => setBulkCancelOpen(false)}
                disabled={isBulkDeleting}
              >
                ไม่ยกเลิก
              </button>
              <button
                type="button"
                className="receive-modal__btn receive-modal__btn--danger"
                onClick={() => void handleConfirmBulkDeleteProducts()}
                disabled={isBulkDeleting}
              >
                {isBulkDeleting
                  ? bulkDeleteProgress
                    ? `กำลังยกเลิก ${bulkDeleteProgress.done}/${bulkDeleteProgress.total}...`
                    : 'กำลังยกเลิก...'
                  : `ยืนยันยกเลิก (${selectedCancelProducts.length} รายการ)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </UserLayout>
  );
}
