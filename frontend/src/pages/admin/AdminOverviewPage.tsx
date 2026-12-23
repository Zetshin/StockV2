import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import StockDonutChart, {
  type OverviewStatusFilter,
} from '../../components/admin/StockDonutChart';
import { OverviewSkeleton } from '../../components/SkeletonLoader';
import { fetchProducts, filterVisibleProducts } from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_LABELS,
  type Product,
  type StockStatus,
} from '../../types/product';
import './AdminOverviewPage.css';

const FILTER_TITLES: Record<OverviewStatusFilter, string> = {
  all: 'สินค้าทั้งหมด',
  normal: 'สินค้ามีพอ',
  restock: 'สินค้าต้องเติม',
  low: 'สินค้าใกล้หมด',
  out: 'สินค้าหมด',
};

const STATUS_SORT_WEIGHT: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  in_stock: 2,
};

function BoxSmallIcon() {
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
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  );
}

function CheckSmallIcon() {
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

function AlertSmallIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

interface CategorySummary {
  label: string;
  total: number;
  normalCount: number;
  restockCount: number;
  normalPercent: number;
}

export default function AdminOverviewPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OverviewStatusFilter>('all');
  const [selectedCategoryLabel, setSelectedCategoryLabel] = useState<string | null>(null);

  const refreshProducts = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const list = await fetchProducts();
      setProducts(filterVisibleProducts(list));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดภาพรวมสินค้าได้');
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

  const stats = useMemo(() => {
    let normalCount = 0;
    let lowCount = 0;
    let outCount = 0;

    for (const item of products) {
      const st = getProductStatus(item);
      if (st === 'in_stock') normalCount += 1;
      else if (st === 'low') lowCount += 1;
      else outCount += 1;
    }

    return {
      totalCount: products.length,
      normalCount,
      lowCount,
      outCount,
      restockCount: lowCount + outCount,
    };
  }, [products]);

  const categorySummaries = useMemo<CategorySummary[]>(() => {
    const map = new Map<
      string,
      { total: number; normalCount: number; restockCount: number }
    >();

    for (const item of products) {
      const label = getDisplayCategoryLabel(item);
      const st = getProductStatus(item);
      const bucket = map.get(label) ?? { total: 0, normalCount: 0, restockCount: 0 };
      bucket.total += 1;
      if (st === 'in_stock') {
        bucket.normalCount += 1;
      } else {
        bucket.restockCount += 1;
      }
      map.set(label, bucket);
    }

    return Array.from(map.entries())
      .map(([label, data]) => ({
        label,
        total: data.total,
        normalCount: data.normalCount,
        restockCount: data.restockCount,
        normalPercent:
          data.total > 0 ? Math.round((data.normalCount / data.total) * 100) : 0,
      }))
      .sort((a, b) => b.restockCount - a.restockCount || a.label.localeCompare(b.label));
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((item) => {
        const st = getProductStatus(item);
        if (statusFilter === 'normal' && st !== 'in_stock') return false;
        if (statusFilter === 'restock' && st === 'in_stock') return false;
        if (statusFilter === 'low' && st !== 'low') return false;
        if (statusFilter === 'out' && st !== 'out') return false;

        if (selectedCategoryLabel && getDisplayCategoryLabel(item) !== selectedCategoryLabel) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          STATUS_SORT_WEIGHT[getProductStatus(a)] - STATUS_SORT_WEIGHT[getProductStatus(b)],
      );
  }, [products, statusFilter, selectedCategoryLabel]);

  const hasActiveFilter = statusFilter !== 'all' || selectedCategoryLabel !== null;

  const handleClearFilters = () => {
    setStatusFilter('all');
    setSelectedCategoryLabel(null);
  };

  const handleToggleCategory = (label: string) => {
    setSelectedCategoryLabel((prev) => (prev === label ? null : label));
  };

  const filterSummaryText = selectedCategoryLabel
    ? `${FILTER_TITLES[statusFilter]} · ${selectedCategoryLabel} · ${filteredProducts.length} รายการ`
    : `${FILTER_TITLES[statusFilter]} · ${filteredProducts.length} รายการ`;

  return (
    <AdminLayout restockCount={stats.restockCount}>
      <main className="overview-page">
        {isLoading && products.length === 0 ? (
          <OverviewSkeleton />
        ) : (
        <>
        {/* Top 3 KPI Filter Cards */}
        <section className="overview-kpi-grid" aria-label="ตัวกรองภาพรวมสินค้า" data-tour="overview-kpi">
          <button
            type="button"
            className={`kpi-card ${statusFilter === 'all' ? 'kpi-card--active' : ''}`}
            onClick={() => setStatusFilter('all')}
            aria-pressed={statusFilter === 'all'}
          >
            <span className="kpi-card__icon kpi-card__icon--blue">
              <BoxSmallIcon />
            </span>
            <span className="kpi-card__value kpi-card__value--blue">
              {stats.totalCount}
            </span>
            <span className="kpi-card__label">สินค้าทั้งหมด</span>
          </button>

          <button
            type="button"
            className={`kpi-card ${statusFilter === 'normal' ? 'kpi-card--active' : ''}`}
            onClick={() =>
              setStatusFilter((prev) => (prev === 'normal' ? 'all' : 'normal'))
            }
            aria-pressed={statusFilter === 'normal'}
          >
            <span className="kpi-card__icon kpi-card__icon--green">
              <CheckSmallIcon />
            </span>
            <span className="kpi-card__value kpi-card__value--green">
              {stats.normalCount}
            </span>
            <span className="kpi-card__label">มีพอ</span>
          </button>

          <button
            type="button"
            className={`kpi-card ${statusFilter === 'restock' ? 'kpi-card--active' : ''}`}
            onClick={() =>
              setStatusFilter((prev) => (prev === 'restock' ? 'all' : 'restock'))
            }
            aria-pressed={statusFilter === 'restock'}
          >
            <span className="kpi-card__icon kpi-card__icon--red">
              <AlertSmallIcon />
            </span>
            <span className="kpi-card__value kpi-card__value--red">
              {stats.restockCount}
            </span>
            <span className="kpi-card__label">ต้องเติม</span>
          </button>
        </section>

        {/* Dashboard Analytics Grid (Donut + Category Summary) */}
        <div className="overview-analytics-grid">
          <StockDonutChart
            normalCount={stats.normalCount}
            lowCount={stats.lowCount}
            outCount={stats.outCount}
            activeFilter={statusFilter}
            onSelectFilter={setStatusFilter}
          />

          {/* Mobile Filter Strip sits right between Donut and Category Summary */}
          <div className="overview-filter-strip overview-filter-strip--mobile">
            <span className="overview-filter-strip__text">{filterSummaryText}</span>
            <button
              type="button"
              className={`overview-clear-btn ${
                !hasActiveFilter ? 'overview-clear-btn--subtle' : ''
              }`}
              onClick={handleClearFilters}
            >
              ล้างตัวกรอง
            </button>
          </div>

          {/* Category Summary Card */}
          <section className="category-summary-card" aria-labelledby="cat-summary-heading" data-tour="overview-categories">
            <h2 id="cat-summary-heading" className="category-summary-card__title">
              สรุปตามหมวดหมู่
            </h2>

            <div className="category-summary-list">
              {categorySummaries.map((cat) => {
                const isSelected = selectedCategoryLabel === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    className={`cat-progress-item ${
                      isSelected ? 'cat-progress-item--selected' : ''
                    }`}
                    onClick={() => handleToggleCategory(cat.label)}
                    aria-pressed={isSelected}
                  >
                    <div className="cat-progress-item__top">
                      <span className="cat-progress-item__name">{cat.label}</span>
                      <span className="cat-progress-item__stats">
                        <span>
                          {cat.normalCount}/{cat.total} ({cat.normalPercent}%)
                        </span>
                        {cat.restockCount > 0 && (
                          <strong className="cat-progress-item__restock">
                            ต้องเติม {cat.restockCount}
                          </strong>
                        )}
                      </span>
                    </div>

                    <div
                      className={`cat-progress-bar ${
                        cat.restockCount > 0 ? 'cat-progress-bar--alert' : ''
                      }`}
                      role="progressbar"
                      aria-valuenow={cat.normalPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="cat-progress-bar__fill"
                        style={{ width: `${cat.normalPercent}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="category-summary-card__hint">
              แตะหมวดเพื่อดูเฉพาะหมวดนั้น (แตะซ้ำเพื่อดูทุกหมวด)
            </p>
          </section>
        </div>

        {/* Desktop Filter Strip sits cleanly above Product List */}
        <div className="overview-filter-strip overview-filter-strip--desktop">
          <span className="overview-filter-strip__text">{filterSummaryText}</span>
          <button
            type="button"
            className={`overview-clear-btn ${
              !hasActiveFilter ? 'overview-clear-btn--subtle' : ''
            }`}
            onClick={handleClearFilters}
          >
            ล้างตัวกรอง
          </button>
        </div>

        {/* Filtered Products List */}
        <section
          key={`${statusFilter}-${selectedCategoryLabel ?? 'all'}`}
          className="overview-product-list tab-panel-transition"
          aria-label="รายการสินค้าตามตัวกรอง"
          data-tour="overview-products"
        >
          {loadError ? (
            <div className="overview-empty">
              <p className="overview-empty__title">{loadError}</p>
              <button
                type="button"
                className="overview-empty__reset"
                onClick={() => void refreshProducts(true)}
              >
                ลองใหม่
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="overview-empty">
              <p className="overview-empty__title">ไม่มีรายการสินค้าในตัวกรองนี้</p>
              <button
                type="button"
                className="overview-empty__reset"
                onClick={handleClearFilters}
              >
                แสดงสินค้าทั้งหมด
              </button>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const st = getProductStatus(product);
              const categoryLabel = getDisplayCategoryLabel(product);

              return (
                <button
                  key={product.id}
                  type="button"
                  className={`overview-product-card overview-product-card--${st}`}
                  onClick={() => navigate(`/admin/products/${product.id}/status`)}
                >
                  <div className="overview-product-card__top">
                    <h3 className="overview-product-card__name">{product.name}</h3>
                    <span className={`overview-badge overview-badge--${st}`}>
                      <span
                        className={`overview-badge__dot overview-badge__dot--${st}`}
                        aria-hidden="true"
                      />
                      <span>{STATUS_LABELS[st]}</span>
                    </span>
                  </div>
                  <p className="overview-product-card__meta">
                    {product.trackingType === 'quantity'
                      ? `เหลือ ${product.quantity} ${product.unit} · ขั้นต่ำ ${product.minStock} ${product.unit} · ${categoryLabel}`
                      : `สถานะ: ${STATUS_LABELS[st]} · ${categoryLabel}`}
                  </p>
                </button>
              );
            })
          )}
        </section>
        </>
        )}
      </main>
    </AdminLayout>
  );
}
