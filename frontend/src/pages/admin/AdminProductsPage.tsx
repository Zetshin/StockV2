import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import { useAuth } from '../../context/AuthContext';
import { recordStockHistory } from '../../services/historyService';
import {
  createProduct,
  deleteProduct,
  deleteProducts,
  loadProducts,
  updateProduct,
  updateProductQuantity,
  updateProductStatus,
} from '../../services/productService';
import {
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

const CATEGORY_OPTIONS: CategoryFilter[] = ['all', 'food', 'drink', 'supply'];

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
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const actorName = user?.name || user?.username || 'Donut';

  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [onlyRestock, setOnlyRestock] = useState(false);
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
    for (const item of products) {
      const st = getProductStatus(item);
      if (st === 'out') outCount += 1;
      else if (st === 'low') lowCount += 1;
    }
    return {
      outCount,
      lowCount,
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
        if (onlyRestock) {
          const st = getProductStatus(item);
          if (st !== 'out' && st !== 'low') return false;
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
  }, [products, selectedCategory, onlyRestock, searchQuery]);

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

  const handleConfirmBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const deletedTargets = products.filter((item) => selectedIds.includes(item.id));
    const count = selectedIds.length;
    const updated = deleteProducts(products, selectedIds);
    setProducts(updated);
    for (const target of deletedTargets) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'delete_product',
        actionLabel: 'ลบสินค้า',
        detailNote: 'ลบรายการสินค้าออกจากระบบ',
      });
    }
    setSelectedIds([]);
    setBulkConfirmOpen(false);
    setDeleteMode(false);
    showToast(`ลบสินค้า ${count} รายการเรียบร้อยแล้ว`);
  };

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
      showToast(`บันทึกยอด "${target.name}" เป็น ${nextQuantity} ${target.unit} แล้ว`);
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
        actionLabel: 'เปลี่ยนสถานะ',
        previousStatus: prevStatus,
        newStatus: nextStatus,
      });
      showToast(`อัปเดตสถานะ "${target.name}" เป็น ${STATUS_LABELS[nextStatus]}`);
    }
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
          actionLabel: 'เพิ่มสินค้า',
          newQuantity: created.quantity,
          unit: created.unit,
          detailNote:
            created.trackingType === 'quantity'
              ? `เพิ่มสินค้าใหม่ · เริ่มที่ ${created.quantity} ${created.unit}\nมี ${created.quantity} ${created.unit}`
              : `เพิ่มสินค้าใหม่ · สถานะ ${STATUS_LABELS[created.manualStatus ?? 'in_stock']}`,
        });
      }
      showToast(`เพิ่มสินค้า "${values.name}" เรียบร้อยแล้ว`);
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteSingle = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    const updated = deleteProduct(products, productId);
    setProducts(updated);
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
    setModalOpen(false);
    setEditingProduct(null);
    if (target) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'delete_product',
        actionLabel: 'ลบสินค้า',
        detailNote: 'ลบรายการสินค้าออกจากระบบ',
      });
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

  const summarySubtitle = onlyRestock
    ? 'กำลังแสดงเฉพาะรายการที่ต้องเติม · แตะเพื่อดูทั้งหมด'
    : selectedCategory === 'all'
      ? `หมด ${stats.outCount} · ใกล้หมด ${stats.lowCount} · ทั้งหมด ${stats.totalCount} รายการ`
      : 'แตะเพื่อดูเฉพาะที่ต้องเติม';

  return (
    <AdminLayout restockCount={stats.restockCount}>
      <main className="admin-products-content">
        {/* Top Overview + Add New Product CTA */}
        <div className="products-top-row">
          <button
            type="button"
            className={`restock-card ${onlyRestock ? 'restock-card--active' : ''}`}
            onClick={() => setOnlyRestock((prev) => !prev)}
            aria-pressed={onlyRestock}
          >
            <span className="restock-card__count">{stats.restockCount}</span>
            <div className="restock-card__text">
              <span className="restock-card__title">รายการที่ต้องเติม</span>
              <span className="restock-card__sub">{summarySubtitle}</span>
            </div>
          </button>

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
                    {CATEGORY_OPTIONS.map((option) => {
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

              {onlyRestock && (
                <button
                  type="button"
                  className="clear-restock-chip"
                  onClick={() => setOnlyRestock(false)}
                >
                  เฉพาะที่ต้องเติม ✕
                </button>
              )}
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
          {filteredProducts.length === 0 ? (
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
                onClick={handleConfirmBulkDelete}
              >
                ยืนยันลบ ({selectedIds.length})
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
