import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomNav from '../../components/BottomNav';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import UserHeader from '../../components/UserHeader';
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
    <div className="user-shell">
      <UserHeader
        urgentItems={stats.urgentItems}
        badgeCount={stats.outCount}
        onSelectNotification={handleSelectNotification}
      />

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
            </div>
          </div>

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

      <BottomNav />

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
    </div>
  );
}
