import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomNav from '../../components/BottomNav';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import UserHeader from '../../components/UserHeader';
import { useAuth } from '../../context/AuthContext';
import { recordStockHistory } from '../../services/historyService';
import {
  createProduct,
  deleteProduct,
  filterVisibleProducts,
  loadProducts,
  updateProduct,
  updateProductQuantity,
  updateProductStatus,
} from '../../services/productService';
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
  const actorName = user?.name || user?.username || 'Donut';
  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  useEffect(() => {
    const state = location.state as { toastMessage?: string } | null;
    if (state?.toastMessage) {
      setProducts(loadProducts());
      showToast(state.toastMessage);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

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

  const handleSaveQuantity = (productId: string, nextQuantity: number) => {
    const target = products.find((p) => p.id === productId);
    const updated = updateProductQuantity(products, productId, nextQuantity);
    setProducts(updated);
    if (target) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'adjust_qty',
        actionLabel: 'ปรับยอด',
        previousQuantity: target.quantity,
        newQuantity: nextQuantity,
        unit: target.unit,
      });
      const delta = nextQuantity - target.quantity;
      const deltaLabel = delta > 0 ? `+${delta}` : `${delta}`;
      showToast(
        `อัปเดต "${target.name}" ${deltaLabel} ${target.unit} (คงเหลือ ${nextQuantity} ${target.unit})`,
      );
    }
  };

  const handleChangeStatus = (productId: string, nextStatus: StockStatus) => {
    const target = products.find((p) => p.id === productId);
    const prevStatus = target ? getProductStatus(target) : undefined;
    const updated = updateProductStatus(products, productId, nextStatus);
    setProducts(updated);
    if (target) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'update_status',
        actionLabel: 'อัปเดตสถานะ',
        previousStatus: prevStatus,
        newStatus: nextStatus,
      });
      showToast(`อัปเดตสถานะ "${target.name}" เป็น ${STATUS_LABELS[nextStatus]}`);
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

  const handleSubmitModal = (values: ProductFormValues) => {
    if (editingProduct) {
      const updated = updateProduct(products, editingProduct.id, values);
      setProducts(updated);
      recordStockHistory({
        actorName,
        productId: editingProduct.id,
        productName: values.name,
        actionType: 'edit_product',
        actionLabel: 'แก้ไขสินค้า',
        detailNote:
          values.trackingType === 'quantity'
            ? `จำนวน ${values.quantity} ${values.unit} · ขั้นต่ำ ${values.minStock}`
            : `สถานะ ${STATUS_LABELS[values.manualStatus]}`,
      });
      showToast(`แก้ไข "${values.name}" เรียบร้อยแล้ว`);
    } else {
      const updated = createProduct(products, values);
      setProducts(updated);
      const created = updated[0];
      if (created) {
        recordStockHistory({
          actorName,
          productId: created.id,
          productName: created.name,
          actionType: 'add_product',
          actionLabel: 'เพิ่มสินค้าใหม่',
          detailNote:
            created.trackingType === 'quantity'
              ? `ตั้งต้น ${created.quantity} ${created.unit}`
              : `สถานะ ${STATUS_LABELS[created.manualStatus ?? 'in_stock']}`,
        });
      }
      showToast(`เพิ่มสินค้า "${values.name}" เรียบร้อยแล้ว`);
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteProduct = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    const updated = deleteProduct(products, productId);
    setProducts(updated);
    setModalOpen(false);
    setEditingProduct(null);
    if (target) {
      showToast(`ลบสินค้า "${target.name}" แล้ว`);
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
            {filteredProducts.length === 0 ? (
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
          onClose={() => {
            setModalOpen(false);
            setEditingProduct(null);
          }}
          onSubmit={handleSubmitModal}
          onDelete={handleDeleteProduct}
        />
      )}
    </div>
  );
}
