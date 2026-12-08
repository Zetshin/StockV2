import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  checkInReceivingItemAndSyncStock,
  createReceivingItem,
  findMatchingProduct,
  loadReceivingItems,
  removeReceivingItem,
} from '../services/receivingService';
import {
  loadUnits,
  incrementUnitUsage,
  type UnitOption,
} from '../services/unitService';
import {
  CATEGORY_LABELS,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type StockStatus,
  type TrackingType,
} from '../types/product';
import type {
  ReceivingChecklistItem,
  ReceivingStatusFilter,
} from '../types/receiving';
import type { ProductRequest } from '../types/request';
import CustomSelect, { type CustomSelectOption } from './CustomSelect';
import UnitCombobox from './UnitCombobox';
import './StaffReceivingTab.css';

interface StaffReceivingTabProps {
  products: Product[];
  requests: ProductRequest[];
  actorName: string;
  onStockSynced: (nextProducts: Product[], toastMessage: string) => void;
}

type AddMode = 'existing' | 'new';

const CATEGORY_OPTIONS: CustomSelectOption<ProductCategory>[] =
  PRODUCT_CATEGORY_OPTIONS.map((cat) => ({
    value: cat,
    label: CATEGORY_LABELS[cat],
  }));

const TRACKING_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับจำนวน (ชิ้น/แพ็ค)' },
  { value: 'status', label: 'ระบุสถานะ (มีพอ/หมด)' },
];

const TARGET_STATUS_OPTIONS: CustomSelectOption<StockStatus>[] = [
  { value: 'in_stock', label: 'มีพอ' },
  { value: 'low', label: 'ใกล้หมด' },
];

function CheckCircleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function PlusIcon() {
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
      aria-hidden="true"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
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

function previewNewStatus(
  product: Product | undefined,
  addQty: number,
  targetStatus: StockStatus,
): StockStatus {
  if (!product) return targetStatus;
  if (product.trackingType === 'status') return targetStatus;
  const nextQty = product.quantity + addQty;
  if (nextQty <= 0) return 'out';
  if (nextQty <= product.minStock) return 'low';
  return 'in_stock';
}

export default function StaffReceivingTab({
  products,
  requests,
  actorName,
  onStockSynced,
}: StaffReceivingTabProps) {
  const [items, setItems] = useState<ReceivingChecklistItem[]>(() =>
    loadReceivingItems(),
  );
  const [statusFilter, setStatusFilter] =
    useState<ReceivingStatusFilter>('pending_check');
  const [searchQuery, setSearchQuery] = useState('');
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  // Add item modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>('existing');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('drink');
  const [newTrackingType, setNewTrackingType] = useState<TrackingType>('quantity');
  const [expectedQty, setExpectedQty] = useState('10');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState('ชิ้น');
  const [targetStatus, setTargetStatus] = useState<StockStatus>('in_stock');
  const [note, setNote] = useState('');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [formError, setFormError] = useState<string | null>(null);

  const visibleProducts = useMemo(
    () => products.filter((p) => !p.isHidden),
    [products],
  );

  const existingProductOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      visibleProducts.map((p) => {
        const st = getProductStatus(p);
        const info =
          p.trackingType === 'quantity'
            ? `เหลือ ${p.quantity} ${p.unit} · ${STATUS_LABELS[st]}`
            : STATUS_LABELS[st];
        return {
          value: p.id,
          label: `${p.name} (${info})`,
        };
      }),
    [visibleProducts],
  );

  const selectedExistingProduct = useMemo(
    () => visibleProducts.find((p) => p.id === selectedProductId),
    [visibleProducts, selectedProductId],
  );

  useEffect(() => {
    if (!addModalOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAddModalOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [addModalOpen]);

  const counts = useMemo(() => {
    let pending = 0;
    let checked = 0;
    for (const item of items) {
      if (item.status === 'pending_check') pending += 1;
      else checked += 1;
    }
    return {
      all: items.length,
      pending_check: pending,
      checked_in: checked,
    };
  }, [items]);

  const unlinkedApprovedRequests = useMemo(() => {
    const linkedIds = new Set(
      items.map((item) => item.sourceRequestId).filter(Boolean),
    );
    return requests.filter(
      (req) =>
        req.status === 'approved' &&
        !req.isPurchased &&
        !linkedIds.has(req.id),
    );
  }, [requests, items]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return [
        item.productName,
        CATEGORY_LABELS[item.category],
        item.note ?? '',
        item.resultSummary ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [items, statusFilter, searchQuery]);

  const openAddModal = () => {
    const firstProd = visibleProducts[0];
    setAddMode(firstProd ? 'existing' : 'new');
    setSelectedProductId(firstProd?.id ?? '');
    setNewName('');
    setNewCategory(
      firstProd && firstProd.category !== 'uncategorized'
        ? firstProd.category
        : 'drink',
    );
    setNewTrackingType(firstProd?.trackingType ?? 'quantity');
    setExpectedQty('10');
    setMinStock(String(firstProd?.minStock ?? 5));
    setUnit(firstProd?.unit ?? 'ชิ้น');
    setTargetStatus('in_stock');
    setNote('');
    setUnitOptions(loadUnits());
    setFormError(null);
    setAddModalOpen(true);
  };

  const handleSelectExistingProduct = (productId: string) => {
    setSelectedProductId(productId);
    const prod = visibleProducts.find((p) => p.id === productId);
    if (prod) {
      setNewCategory(prod.category === 'uncategorized' ? 'supply' : prod.category);
      setNewTrackingType(prod.trackingType);
      setUnit(prod.unit);
      setMinStock(String(prod.minStock));
    }
    if (formError) setFormError(null);
  };

  const handleCreateChecklistItem = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const isExisting = addMode === 'existing';

    if (isExisting && !selectedExistingProduct) {
      setFormError('กรุณาเลือกสินค้าจากคลัง');
      return;
    }

    const finalName = isExisting
      ? selectedExistingProduct!.name
      : newName.trim();
    if (!finalName) {
      setFormError('กรุณากรอกชื่อสินค้า');
      return;
    }

    const finalTrackingType = isExisting
      ? selectedExistingProduct!.trackingType
      : newTrackingType;
    const parsedQty = Number.parseInt(expectedQty, 10);
    if (
      finalTrackingType === 'quantity' &&
      (Number.isNaN(parsedQty) || parsedQty <= 0)
    ) {
      setFormError('กรุณาระบุจำนวนที่สั่ง/ตรวจรับตั้งแต่ 1 ขึ้นไป');
      return;
    }

    const finalUnit = isExisting
      ? selectedExistingProduct!.unit
      : unit.trim() || 'ชิ้น';

    const matchedByName = !isExisting
      ? findMatchingProduct(visibleProducts, { productName: finalName })
      : selectedExistingProduct;

    const updated = createReceivingItem(items, {
      productId: matchedByName?.id,
      productName: matchedByName?.name ?? finalName,
      category: matchedByName?.category ?? newCategory,
      trackingType: matchedByName?.trackingType ?? finalTrackingType,
      expectedQuantity:
        finalTrackingType === 'quantity' ? parsedQty : 1,
      minStock:
        matchedByName?.minStock ??
        Math.max(0, Number.parseInt(minStock || '5', 10) || 0),
      unit: matchedByName?.unit ?? finalUnit,
      targetStatus,
      note: note.trim() || undefined,
      sourceType: 'manual',
    });

    if (!isExisting) {
      setUnitOptions((prev) => incrementUnitUsage(prev, finalUnit));
    }

    setItems(updated);
    setStatusFilter('pending_check');
    setAddModalOpen(false);
    onStockSynced(
      products,
      `เพิ่ม "${matchedByName?.name ?? finalName}" เข้าลิสต์ตรวจรับแล้ว`,
    );
  };

  const handlePullApprovedRequest = (req: ProductRequest) => {
    const matched = findMatchingProduct(products, { productName: req.productName });
    const updated = createReceivingItem(items, {
      productId: matched?.id,
      productName: matched?.name ?? req.productName,
      category: matched?.category ?? req.category ?? 'uncategorized',
      trackingType: matched?.trackingType ?? 'quantity',
      expectedQuantity: req.quantity,
      minStock: matched?.minStock ?? 5,
      unit: matched?.unit ?? req.unit,
      targetStatus: 'in_stock',
      note: `จากคำขอของ ${req.requesterName}${req.reason ? ` · ${req.reason}` : ''}`,
      sourceType: 'approved_request',
      sourceRequestId: req.id,
    });
    setItems(updated);
    setStatusFilter('pending_check');
    onStockSynced(
      products,
      `ดึงคำขอ "${req.productName}" เข้าลิสต์ตรวจรับแล้ว`,
    );
  };

  const handleCheckIn = async (item: ReceivingChecklistItem) => {
    if (checkingInId) return;
    const draftStr = qtyDrafts[item.id];
    const parsed =
      draftStr !== undefined
        ? Number.parseInt(draftStr, 10)
        : item.expectedQuantity;
    const actualQty =
      item.trackingType === 'quantity'
        ? Math.max(1, Number.isNaN(parsed) ? item.expectedQuantity : parsed)
        : 1;

    setCheckingInId(item.id);
    try {
      const result = await checkInReceivingItemAndSyncStock(
        items,
        products,
        item.id,
        actualQty,
        actorName,
      );
      if (!result) return;

      setItems(result.nextItems);
      onStockSynced(result.nextProducts, result.summaryMessage);
    } catch (err) {
      onStockSynced(
        products,
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสต๊อกจากการตรวจรับได้',
      );
    } finally {
      setCheckingInId(null);
    }
  };

  const handleRemoveItem = (item: ReceivingChecklistItem) => {
    const updated = removeReceivingItem(items, item.id);
    setItems(updated);
    onStockSynced(products, `ลบรายการ "${item.productName}" ออกจากลิสต์แล้ว`);
  };

  return (
    <div className="receiving-section">
      {/* Top Action Header */}
      <div className="receiving-hero">
        <div className="receiving-hero__text">
          <h2>ลิสต์ตรวจรับของเข้าคลัง</h2>
          <p>
            เพิ่มลิสต์ที่สั่งซื้อไว้ แล้วกดยืนยันเมื่อเช็คของจริงตรงเพื่ออัปเดตคลังเดิมหรือสร้างสินค้าใหม่ทันที
          </p>
        </div>

        <button
          type="button"
          className="receiving-add-btn"
          onClick={openAddModal}
        >
          <PlusIcon />
          <span>เพิ่มลิสต์สินค้าเอง</span>
        </button>
      </div>

      {/* Approved Requests Quick Import Banner */}
      {unlinkedApprovedRequests.length > 0 && (
        <section
          className="approved-pull-box"
          aria-label="คำขอที่แอดมินอนุมัติรอจัดซื้อ"
        >
          <div className="approved-pull-box__head">
            <span>
              คำขอที่แอดมินอนุมัติแล้วรอจัดซื้อ ({unlinkedApprovedRequests.length})
            </span>
          </div>
          <div className="approved-pull-box__list">
            {unlinkedApprovedRequests.map((req) => (
              <div key={req.id} className="approved-pull-chip">
                <div className="approved-pull-chip__info">
                  <strong>{req.productName}</strong>
                  <span>
                    {req.quantity} {req.unit} · โดย {req.requesterName}
                  </span>
                </div>
                <button
                  type="button"
                  className="approved-pull-chip__btn"
                  onClick={() => handlePullApprovedRequest(req)}
                >
                  + ดึงเข้าลิสต์
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Pills + Search */}
      <div className="receiving-toolbar">
        <div className="receiving-filters" role="group" aria-label="สถานะตรวจรับ">
          <button
            type="button"
            className={`receiving-filter-pill ${
              statusFilter === 'pending_check' ? 'receiving-filter-pill--active' : ''
            }`}
            onClick={() => setStatusFilter('pending_check')}
          >
            รอตรวจรับ ({counts.pending_check})
          </button>
          <button
            type="button"
            className={`receiving-filter-pill ${
              statusFilter === 'checked_in' ? 'receiving-filter-pill--active' : ''
            }`}
            onClick={() => setStatusFilter('checked_in')}
          >
            ตรวจรับแล้ว ({counts.checked_in})
          </button>
          <button
            type="button"
            className={`receiving-filter-pill ${
              statusFilter === 'all' ? 'receiving-filter-pill--active' : ''
            }`}
            onClick={() => setStatusFilter('all')}
          >
            ทั้งหมด ({counts.all})
          </button>
        </div>

        <div className="req-search-box">
          <span className="req-search-box__icon">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="req-search-box__input"
            placeholder="ค้นหาชื่อสินค้าในลิสต์ตรวจรับ..."
            aria-label="ค้นหาชื่อสินค้าในลิสต์ตรวจรับ"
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
      </div>

      {/* Receiving Checklist Grid */}
      <section className="receiving-grid" aria-label="รายการตรวจรับสินค้า">
        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state__title">ไม่พบรายการในลิสต์ตรวจรับ</p>
            <p className="empty-state__desc">
              กด "+ เพิ่มลิสต์สินค้าเอง" เพื่อสร้างรายการสำหรับเช็คของเข้าคลัง
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const matchedProduct = findMatchingProduct(products, item);
            const currentStatus = matchedProduct
              ? getProductStatus(matchedProduct)
              : null;
            const draftVal = qtyDrafts[item.id] ?? String(item.expectedQuantity);
            const parsedQty = Math.max(
              1,
              Number.parseInt(draftVal || '1', 10) || item.expectedQuantity,
            );
            const predictedStatus = previewNewStatus(
              matchedProduct,
              parsedQty,
              item.targetStatus,
            );
            const isItemBusy = checkingInId === item.id;

            return (
              <article
                key={item.id}
                className={`receiving-card ${
                  item.status === 'checked_in' ? 'receiving-card--done' : ''
                }`}
              >
                <div className="receiving-card__header">
                  <div className="receiving-card__title-wrap">
                    <div className="receiving-card__title-row">
                      <h3>{item.productName}</h3>
                      <span className="request-card__category-pill">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <p className="receiving-card__meta">
                      {item.sourceType === 'approved_request'
                        ? 'ดึงจากคำขอที่อนุมัติ'
                        : 'เพิ่มลิสต์เอง'}{' '}
                      · {item.createdAtLabel}
                    </p>
                  </div>

                  <span
                    className={`receiving-badge receiving-badge--${item.status}`}
                  >
                    {item.status === 'pending_check' ? 'รอตรวจรับ' : 'ตรวจรับแล้ว'}
                  </span>
                </div>

                {item.note && (
                  <p className="receiving-card__note">หมายเหตุ: {item.note}</p>
                )}

                {item.status === 'pending_check' ? (
                  <>
                    {/* Live Sync Preview */}
                    {matchedProduct && currentStatus ? (
                      <div className="receiving-preview receiving-preview--existing">
                        <span className="receiving-preview__label">
                          พบในคลังเดิม:
                        </span>
                        <span className="receiving-preview__value">
                          {matchedProduct.trackingType === 'quantity' ? (
                            <>
                              {matchedProduct.quantity} {matchedProduct.unit} (
                              {STATUS_LABELS[currentStatus]}) →{' '}
                              <strong>
                                {matchedProduct.quantity + parsedQty}{' '}
                                {matchedProduct.unit} (
                                {STATUS_LABELS[predictedStatus]})
                              </strong>
                            </>
                          ) : (
                            <>
                              {STATUS_LABELS[currentStatus]} →{' '}
                              <strong>{STATUS_LABELS[predictedStatus]}</strong>
                            </>
                          )}
                        </span>
                      </div>
                    ) : (
                      <div className="receiving-preview receiving-preview--new">
                        <span className="receiving-preview__label">
                          ยังไม่พบในคลังเดิม:
                        </span>
                        <span className="receiving-preview__value">
                          เมื่อกดตรวจรับจะสร้างเป็นสินค้าใหม่เข้าคลังอัตโนมัติ (
                          {item.trackingType === 'quantity'
                            ? `${parsedQty} ${item.unit}`
                            : STATUS_LABELS[item.targetStatus]}
                          )
                        </span>
                      </div>
                    )}

                    <div className="receiving-card__actions">
                      {item.trackingType === 'quantity' ? (
                        <div className="receiving-qty-input-group">
                          <label htmlFor={`rcv-qty-${item.id}`}>เช็คได้จริง</label>
                          <input
                            id={`rcv-qty-${item.id}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            value={draftVal}
                            disabled={isItemBusy}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^0-9]/g, '');
                              setQtyDrafts((prev) => ({
                                ...prev,
                                [item.id]: digits,
                              }));
                            }}
                          />
                          <span>{item.unit}</span>
                        </div>
                      ) : (
                        <span className="receiving-status-target">
                          อัปเดตสถานะเป็น:{' '}
                          <strong>{STATUS_LABELS[item.targetStatus]}</strong>
                        </span>
                      )}

                      <div className="receiving-card__btn-group">
                        <button
                          type="button"
                          className="receiving-remove-btn"
                          onClick={() => handleRemoveItem(item)}
                          disabled={isItemBusy}
                        >
                          ลบ
                        </button>
                        <button
                          type="button"
                          className="receiving-checkin-btn"
                          onClick={() => void handleCheckIn(item)}
                          disabled={checkingInId !== null}
                        >
                          <CheckCircleIcon />
                          <span>
                            {isItemBusy
                              ? 'กำลังบันทึก...'
                              : matchedProduct
                                ? 'ของตรง · อัปเดตสต๊อก'
                                : 'ของตรง · สร้างเข้าคลัง'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="receiving-result-box">
                    <strong>{item.resultSummary}</strong>
                    <span>
                      ตรวจรับโดย {item.checkedBy} · {item.checkedAtLabel}
                    </span>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Add Checklist Item Modal */}
      {addModalOpen && (
        <div
          className="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-receiving-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddModalOpen(false);
          }}
        >
          <div className="receiving-modal-card">
            <div className="receiving-modal__header">
              <h2 id="add-receiving-title">เพิ่มลิสต์สินค้าสำหรับตรวจรับ</h2>
              <button
                type="button"
                className="receiving-modal__close"
                onClick={() => setAddModalOpen(false)}
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </div>

            <div className="receiving-mode-switch" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={addMode === 'existing'}
                className={`receiving-mode-btn ${
                  addMode === 'existing' ? 'receiving-mode-btn--active' : ''
                }`}
                onClick={() => {
                  setAddMode('existing');
                  setFormError(null);
                  if (selectedExistingProduct) {
                    setUnit(selectedExistingProduct.unit);
                    setNewTrackingType(selectedExistingProduct.trackingType);
                  }
                }}
              >
                เลือกสินค้าที่มีในคลัง
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={addMode === 'new'}
                className={`receiving-mode-btn ${
                  addMode === 'new' ? 'receiving-mode-btn--active' : ''
                }`}
                onClick={() => {
                  setAddMode('new');
                  setFormError(null);
                }}
              >
                สินค้าใหม่ (ยังไม่มีในคลัง)
              </button>
            </div>

            <form
              className="receiving-modal__form"
              onSubmit={handleCreateChecklistItem}
              noValidate
            >
              {addMode === 'existing' ? (
                <div className="req-field">
                  <label htmlFor="rcv-existing-product">
                    เลือกสินค้าในคลัง <span className="req-required">*</span>
                  </label>
                  <CustomSelect
                    id="rcv-existing-product"
                    value={selectedProductId}
                    options={existingProductOptions}
                    onChange={handleSelectExistingProduct}
                    ariaLabel="เลือกสินค้าในคลัง"
                    variant="outlined"
                    preferredPlacement="bottom"
                  />
                </div>
              ) : (
                <>
                  <div className="req-field">
                    <label htmlFor="rcv-new-name">
                      ชื่อสินค้าใหม่ <span className="req-required">*</span>
                    </label>
                    <input
                      id="rcv-new-name"
                      type="text"
                      placeholder="เช่น โซดาสิงห์ หรือ กระดาษ A4"
                      value={newName}
                      onChange={(e) => {
                        setNewName(e.target.value);
                        if (formError) setFormError(null);
                      }}
                    />
                  </div>

                  <div className="req-field-row">
                    <div className="req-field">
                      <label htmlFor="rcv-new-category">หมวดหมู่</label>
                      <CustomSelect
                        id="rcv-new-category"
                        value={newCategory}
                        options={CATEGORY_OPTIONS}
                        onChange={setNewCategory}
                        ariaLabel="หมวดหมู่"
                        variant="outlined"
                        preferredPlacement="bottom"
                      />
                    </div>

                    <div className="req-field">
                      <label htmlFor="rcv-new-tracking">วิธีติดตามสต๊อก</label>
                      <CustomSelect
                        id="rcv-new-tracking"
                        value={newTrackingType}
                        options={TRACKING_OPTIONS}
                        onChange={setNewTrackingType}
                        ariaLabel="วิธีติดตามสต๊อก"
                        variant="outlined"
                        preferredPlacement="bottom"
                      />
                    </div>
                  </div>
                </>
              )}

              {(addMode === 'existing'
                ? selectedExistingProduct?.trackingType === 'quantity'
                : newTrackingType === 'quantity') ? (
                <div className="req-field-row">
                  <div className="req-field">
                    <label htmlFor="rcv-expected-qty">
                      จำนวนที่สั่งซื้อ <span className="req-required">*</span>
                    </label>
                    <input
                      id="rcv-expected-qty"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={expectedQty}
                      onChange={(e) => {
                        setExpectedQty(e.target.value);
                        if (formError) setFormError(null);
                      }}
                    />
                  </div>

                  {addMode === 'new' ? (
                    <div className="req-field">
                      <label htmlFor="rcv-unit">หน่วยนับ</label>
                      <UnitCombobox
                        id="rcv-unit"
                        value={unit}
                        units={unitOptions}
                        onChange={setUnit}
                        onUnitsChange={setUnitOptions}
                      />
                    </div>
                  ) : (
                    <div className="req-field">
                      <label htmlFor="rcv-readonly-unit">หน่วยนับ</label>
                      <input
                        id="rcv-readonly-unit"
                        type="text"
                        value={selectedExistingProduct?.unit ?? unit}
                        disabled
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="req-field">
                  <label htmlFor="rcv-target-status">สถานะหลังตรวจรับ</label>
                  <CustomSelect
                    id="rcv-target-status"
                    value={targetStatus}
                    options={TARGET_STATUS_OPTIONS}
                    onChange={setTargetStatus}
                    ariaLabel="สถานะหลังตรวจรับ"
                    variant="outlined"
                    preferredPlacement="bottom"
                  />
                </div>
              )}

              {addMode === 'new' && newTrackingType === 'quantity' && (
                <div className="req-field">
                  <label htmlFor="rcv-min-stock">
                    ขั้นต่ำแจ้งเตือน (minStock สำหรับสินค้าใหม่)
                  </label>
                  <input
                    id="rcv-min-stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                  />
                </div>
              )}

              <div className="req-field">
                <label htmlFor="rcv-note">หมายเหตุ (ไม่บังคับ)</label>
                <input
                  id="rcv-note"
                  type="text"
                  placeholder="เช่น สั่งจากแม็คโคร / รอบส่งวันศุกร์"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              {formError && (
                <p className="req-field-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="receiving-modal__actions">
                <button
                  type="button"
                  className="confirm-dialog__btn confirm-dialog__btn--secondary"
                  onClick={() => setAddModalOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="receiving-modal__submit">
                  เพิ่มเข้าลิสต์ตรวจรับ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
