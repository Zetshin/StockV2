import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import {
  createProductApi,
  deleteProductApi,
  deleteProductsApi,
  fetchProducts,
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
import '../user/UserProductsPage.css';
import './AdminProductsPage.css';

const STATUS_SORT_WEIGHT: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  in_stock: 2,
};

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

function TrashIcon({ size = 18 }: { size?: number }) {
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
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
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

export default function AdminProductsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Admin Delete Mode state
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  // Add/Edit Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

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
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการสินค้าได้');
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
      if (event.key === 'Escape') setDropdownOpen(false);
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

  const stats = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let inStockCount = 0;
    for (const item of products) {
      const st = getProductStatus(item);
      if (st === 'out') outCount += 1;
      else if (st === 'low') lowCount += 1;
      else inStockCount += 1;
    }
    return {
      outCount,
      lowCount,
      inStockCount,
      restockCount: outCount + lowCount,
      totalCount: products.length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products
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
  }, [products, selectedCategory, statusFilter, searchQuery]);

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

  const handleToggleDeleteMode = () => {
    setDeleteMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedIds([]);
      }
      return next;
    });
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

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0 || isDeletingBulk) return;
    const idsToDelete = [...selectedIds];
    setIsDeletingBulk(true);
    try {
      await deleteProductsApi(idsToDelete);
      const idSet = new Set(idsToDelete);
      setProducts((prev) => prev.filter((item) => !idSet.has(item.id)));
      setSelectedIds([]);
      setBulkConfirmOpen(false);
      setDeleteMode(false);
      showToast(`ลบสินค้า ${idsToDelete.length} รายการเรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้');
      void refreshProducts(false);
    } finally {
      setIsDeletingBulk(false);
    }
  };

  const handleSaveQuantity = async (productId: string, nextQuantity: number) => {
    try {
      const updated = await updateProductQuantityApi(productId, nextQuantity);
      setProducts((prev) => prev.map((item) => (item.id === productId ? updated : item)));
      showToast(`บันทึกยอด "${updated.name}" เป็น ${updated.quantity} ${updated.unit} แล้ว`);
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

  const handleSubmitModal = async (values: ProductFormValues) => {
    if (editingProduct) {
      const updated = await updateProductApi(editingProduct.id, values, { isAdmin: true });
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

  const handleDeleteSingle = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    await deleteProductApi(productId);
    setProducts((prev) => prev.filter((item) => item.id !== productId));
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
    setModalOpen(false);
    setEditingProduct(null);
    if (target) {
      showToast(`ลบสินค้า "${target.name}" แล้ว`);
    }
  };

  const selectedProductNames = useMemo(
    () =>
      products
        .filter((item) => selectedIds.includes(item.id))
        .map((item) => item.name),
    [products, selectedIds],
  );

  const defaultModalCategory: ProductCategory =
    selectedCategory === 'all' ? 'uncategorized' : selectedCategory;

  return (
    <AdminLayout restockCount={stats.restockCount}>
      <main className="admin-products-content">
        {/* Top Overview + Add New Product CTA */}
        <div className="products-top-row">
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

          <button
            type="button"
            className="add-product-btn"
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
          >
            + เพิ่มสินค้าใหม่
          </button>
        </div>

        {/* Search + Category Dropdown + Delete Mode Toggle */}
        <div className="admin-products-toolbar">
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

          <div className="admin-products-filter-row">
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
            </div>

            <button
              type="button"
              className={`delete-mode-btn ${deleteMode ? 'delete-mode-btn--active' : ''}`}
              onClick={handleToggleDeleteMode}
              aria-pressed={deleteMode}
              aria-label={deleteMode ? 'ออกจากโหมดลบสินค้า' : 'เข้าสู่โหมดลบสินค้า'}
              title={deleteMode ? 'ออกจากโหมดลบสินค้า' : 'ลบสินค้าหลายรายการ'}
            >
              <TrashIcon size={18} />
            </button>
          </div>
        </div>

        {/* Bulk Delete Selection Bar */}
        {deleteMode && (
          <div className="bulk-delete-bar" role="region" aria-label="แถบเลือกลบสินค้า">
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

            <button
              type="button"
              className="bulk-delete-btn"
              disabled={selectedIds.length === 0}
              onClick={() => setBulkConfirmOpen(true)}
            >
              <TrashIcon size={16} />
              <span>ลบที่เลือก ({selectedIds.length})</span>
            </button>
          </div>
        )}

        {/* Product List Grid */}
        <section className="admin-products-grid" aria-label="รายการสินค้า">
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
                ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือกด "+ เพิ่มสินค้าใหม่"
              </p>
            </div>
          ) : (
            filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSaveQuantity={handleSaveQuantity}
                onChangeStatus={handleChangeStatus}
                onEdit={(target) => {
                  setEditingProduct(target);
                  setModalOpen(true);
                }}
                onOpenStatusPage={(target) =>
                  navigate(`/admin/products/${target.id}/status`)
                }
                selectionMode={deleteMode}
                selected={selectedIds.includes(product.id)}
                onToggleSelect={handleToggleSelect}
              />
            ))
          )}
        </section>
      </main>

      {/* Bulk Delete Confirmation Modal */}
      {bulkConfirmOpen && (
        <div
          className="bulk-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBulkConfirmOpen(false);
          }}
        >
          <div className="bulk-confirm-dialog">
            <h2 id="bulk-delete-title">
              ยืนยันการลบสินค้า {selectedIds.length} รายการ?
            </h2>
            <p className="bulk-confirm-dialog__desc">
              รายการที่เลือกจะถูกลบออกจากระบบทันทีและไม่สามารถกู้คืนได้:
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
                className="bulk-confirm-dialog__btn bulk-confirm-dialog__btn--delete"
                onClick={() => void handleConfirmBulkDelete()}
                disabled={isDeletingBulk}
              >
                {isDeletingBulk ? 'กำลังลบ...' : `ยืนยันลบ (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      <ProductFormModal
        isOpen={modalOpen}
        editingProduct={editingProduct}
        defaultCategory={defaultModalCategory}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={handleSubmitModal}
        onDelete={handleDeleteSingle}
      />

      {toastMessage && (
        <div className="admin-products-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
