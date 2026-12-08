import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import ProductCard from '../../components/ProductCard';
import ProductFormModal from '../../components/ProductFormModal';
import StatusFilterDropdown, {
  type ProductStatusFilter,
} from '../../components/StatusFilterDropdown';
import { useAuth } from '../../context/AuthContext';
import { recordStockHistory } from '../../services/historyService';
import {
  createProduct,
  loadProducts,
  setProductsHidden,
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

export default function AdminProductsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const actorName = user?.name || user?.username || 'Donut';

  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Admin Hide / Restore Mode state
  const [selectMode, setSelectMode] = useState(false);
  const [showHiddenOnly, setShowHiddenOnly] = useState(false);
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
    for (const item of activeProducts) {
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
      totalCount: activeProducts.length,
    };
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const source = showHiddenOnly ? hiddenProducts : activeProducts;

    return source
      .filter((item) => {
        if (selectedCategory !== 'all' && item.category !== selectedCategory) {
          return false;
        }
        if (
          !showHiddenOnly &&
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
      })
      .sort(
        (a, b) =>
          STATUS_SORT_WEIGHT[getProductStatus(a)] - STATUS_SORT_WEIGHT[getProductStatus(b)],
      );
  }, [
    activeProducts,
    hiddenProducts,
    showHiddenOnly,
    selectedCategory,
    statusFilter,
    searchQuery,
  ]);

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
    for (const target of hideTargets) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'hide_product',
        actionLabel: 'ซ่อนสินค้า',
        detailNote: 'ซ่อนรายการสินค้าจากหน้าหลัก',
      });
    }
    setSelectedIds([]);
    setBulkConfirmOpen(false);
    setSelectMode(false);
    showToast(`ซ่อนสินค้า ${count} รายการแล้ว (ดูได้ที่ "ที่ซ่อนไว้")`);
  };

  const handleBulkRestore = () => {
    if (selectedIds.length === 0) return;
    const restoreTargets = products.filter((item) => selectedIds.includes(item.id));
    const count = restoreTargets.length;
    const updated = setProductsHidden(products, selectedIds, false);
    setProducts(updated);
    for (const target of restoreTargets) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: 'unhide_product',
        actionLabel: 'แสดงสินค้า',
        detailNote: 'นำรายการสินค้ากลับมาแสดง',
      });
    }
    setSelectedIds([]);
    setSelectMode(false);
    if (!updated.some((item) => item.isHidden)) {
      setShowHiddenOnly(false);
    }
    showToast(`นำสินค้า ${count} รายการกลับมาแสดงแล้ว`);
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
      setShowHiddenOnly(false);
      showToast(`เพิ่มสินค้า "${values.name}" เรียบร้อยแล้ว`);
    }
    setModalOpen(false);
    setEditingProduct(null);
  };

  const handleToggleHideSingle = (productId: string, nextHidden: boolean) => {
    const target = products.find((p) => p.id === productId);
    const updated = setProductsHidden(products, [productId], nextHidden);
    setProducts(updated);
    setSelectedIds((prev) => prev.filter((id) => id !== productId));
    setModalOpen(false);
    setEditingProduct(null);
    if (target) {
      recordStockHistory({
        actorName,
        productId: target.id,
        productName: target.name,
        actionType: nextHidden ? 'hide_product' : 'unhide_product',
        actionLabel: nextHidden ? 'ซ่อนสินค้า' : 'แสดงสินค้า',
        detailNote: nextHidden
          ? 'ซ่อนรายการสินค้าจากหน้าหลัก'
          : 'นำรายการสินค้ากลับมาแสดง',
      });
      if (nextHidden) {
        showToast(`ซ่อนสินค้า "${target.name}" แล้ว (ดูได้ที่ "ที่ซ่อนไว้")`);
      } else {
        if (showHiddenOnly && !updated.some((item) => item.isHidden)) {
          setShowHiddenOnly(false);
          setSelectMode(false);
        }
        showToast(`นำสินค้า "${target.name}" กลับมาแสดงแล้ว`);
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

        {/* Search + Category Dropdown + Hide Mode & Hidden View Controls */}
        <div className="admin-products-toolbar">
          <div className="search-box">
            <input
              type="search"
              className="search-box__input"
              placeholder={showHiddenOnly ? 'ค้นหารายการที่ซ่อนไว้' : 'ค้นหาสินค้า'}
              aria-label={showHiddenOnly ? 'ค้นหารายการที่ซ่อนไว้' : 'ค้นหาสินค้า'}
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
            </div>

            <div className="admin-products-action-btns">
              {(hiddenProducts.length > 0 || showHiddenOnly) && (
                <button
                  type="button"
                  className={`hidden-view-btn ${
                    showHiddenOnly ? 'hidden-view-btn--active' : ''
                  }`}
                  onClick={handleToggleHiddenView}
                  aria-pressed={showHiddenOnly}
                >
                  <EyeIcon size={16} />
                  <span>ที่ซ่อนไว้ ({hiddenProducts.length})</span>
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
                      ? 'ออกจากโหมดเลือกแสดงหลายรายการ'
                      : 'เลือกนำกลับมาแสดงหลายรายการ'
                    : selectMode
                      ? 'ออกจากโหมดซ่อนรายการ'
                      : 'เข้าสู่โหมดซ่อนรายการ'
                }
                title={
                  showHiddenOnly
                    ? 'เลือกนำกลับมาแสดงหลายรายการ'
                    : selectMode
                      ? 'ออกจากโหมดซ่อนรายการ'
                      : 'ซ่อนสินค้าหลายรายการ'
                }
              >
                {showHiddenOnly ? <EyeIcon size={17} /> : <EyeOffIcon size={17} />}
                <span>
                  {selectMode
                    ? 'ยกเลิก'
                    : showHiddenOnly
                      ? 'เลือกหลายรายการ'
                      : 'ซ่อนรายการ'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Hidden Items View Banner */}
        {showHiddenOnly && (
          <div className="hidden-view-banner" role="region" aria-label="รายการที่ซ่อนไว้">
            <div className="hidden-view-banner__info">
              <div className="hidden-view-banner__title-row">
                <EyeOffIcon size={16} />
                <strong>รายการที่ซ่อนไว้ ({hiddenProducts.length} รายการ)</strong>
              </div>
              <p className="hidden-view-banner__desc">
                รายการเหล่านี้จะไม่แสดงในหน้าหลักและหน้าผู้ใช้ ข้อมูลยังคงอยู่ครบและนำกลับมาแสดงได้ตลอด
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
        {selectMode && (
          <div
            className="bulk-hide-bar"
            role="region"
            aria-label={showHiddenOnly ? 'แถบเลือกแสดงสินค้า' : 'แถบเลือกซ่อนสินค้า'}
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
                <span>แสดงที่เลือก ({selectedIds.length})</span>
              </button>
            ) : (
              <button
                type="button"
                className="bulk-hide-btn"
                disabled={selectedIds.length === 0}
                onClick={() => setBulkConfirmOpen(true)}
              >
                <EyeOffIcon size={16} />
                <span>ซ่อนที่เลือก ({selectedIds.length})</span>
              </button>
            )}
          </div>
        )}

        {/* Product List Grid */}
        <section className="admin-products-grid" aria-label="รายการสินค้า">
          {filteredProducts.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">
                {showHiddenOnly ? 'ไม่มีรายการสินค้าที่ซ่อนไว้' : 'ไม่พบรายการสินค้า'}
              </p>
              <p className="empty-state__desc">
                {showHiddenOnly
                  ? 'หากคุณซ่อนสินค้าไว้ รายการจะมาแสดงที่นี่เพื่อให้สามารถนำกลับมาใช้ใหม่ได้'
                  : 'ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือกด "+ เพิ่มสินค้าใหม่"'}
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
                selectionMode={selectMode}
                selected={selectedIds.includes(product.id)}
                onToggleSelect={handleToggleSelect}
                onRestore={showHiddenOnly ? handleRestoreSingle : undefined}
              />
            ))
          )}
        </section>
      </main>

      {/* Bulk Hide Confirmation Modal */}
      {bulkConfirmOpen && (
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
              ยืนยันการซ่อนสินค้า {selectedIds.length} รายการ?
            </h2>
            <p className="bulk-confirm-dialog__desc">
              รายการที่เลือกจะถูกซ่อนจากหน้าหลักและหน้าผู้ใช้ ข้อมูลสินค้าจะยังคงอยู่และนำกลับมาแสดงได้ตลอดเวลา:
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
                ยืนยันซ่อน ({selectedIds.length})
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
        onToggleHide={handleToggleHideSingle}
      />

      {toastMessage && (
        <div className="admin-products-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
