import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  getCategoryInputLabel,
  incrementCategoryUsage,
  loadCategories,
  resolveCategorySelection,
  syncCategoriesFromProducts,
  type CategoryOption,
} from '../services/categoryService';
import {
  normalizeProductNameExact,
  type ProductNameCandidate,
} from '../services/productNameMatchService';
import {
  incrementUnitUsage,
  loadUnits,
  type UnitOption,
} from '../services/unitService';
import {
  CATEGORY_LABELS,
  getDisplayCategoryLabel,
  getProductStatus,
  PRODUCT_CATEGORY_OPTIONS,
  STATUS_DETAIL_LABELS,
  STATUS_LABELS,
  type Product,
  type ProductCategory,
  type ProductFormValues,
  type StockStatus,
  type TrackingType,
} from '../types/product';
import CameraCaptureModal, {
  canUseLiveCamera,
  isAcceptedImageFile,
  isLikelyMobileDevice,
} from './CameraCaptureModal';
import CategoryCombobox from './CategoryCombobox';
import CustomSelect, { type CustomSelectOption } from './CustomSelect';
import ImageCropModal from './ImageCropModal';
import ProductNameCombobox from './ProductNameCombobox';
import UnitCombobox from './UnitCombobox';
import './ProductFormModal.css';

const MAX_BULK_ITEMS = 100;
const ADD_PRODUCT_DRAFT_STORAGE_KEY = 'siamit_add_product_draft_v1';
const MODAL_HISTORY_GUARD_KEY = '__productFormModalGuard';

const VALID_CATEGORIES = new Set<ProductCategory>([
  'uncategorized',
  ...PRODUCT_CATEGORY_OPTIONS,
]);
const VALID_TRACKING_TYPES = new Set<TrackingType>(['quantity', 'status']);
const VALID_STATUSES = new Set<StockStatus>(['in_stock', 'low', 'out']);

interface DraftProductItem extends ProductFormValues {
  localId: string;
}

interface StoredAddProductDraft {
  name: string;
  category: ProductCategory;
  categoryLabel?: string;
  trackingType: TrackingType;
  quantity: string;
  minStock: string;
  unit: string;
  manualStatus: StockStatus;
  imageUrl: string | null;
  draftItems: DraftProductItem[];
  editingDraftId: string | null;
}

function sanitizeDraftItem(raw: unknown): DraftProductItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.localId !== 'string' || !item.localId) return null;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  const category = VALID_CATEGORIES.has(item.category as ProductCategory)
    ? (item.category as ProductCategory)
    : 'uncategorized';
  const trackingType = VALID_TRACKING_TYPES.has(item.trackingType as TrackingType)
    ? (item.trackingType as TrackingType)
    : 'quantity';
  const manualStatus = VALID_STATUSES.has(item.manualStatus as StockStatus)
    ? (item.manualStatus as StockStatus)
    : 'in_stock';
  const quantity = Number.isFinite(Number(item.quantity))
    ? Math.max(0, Math.floor(Number(item.quantity)))
    : 0;
  const minStock = Number.isFinite(Number(item.minStock))
    ? Math.max(0, Math.floor(Number(item.minStock)))
    : 0;
  return {
    localId: item.localId,
    name: item.name,
    category,
    categoryLabel:
      typeof item.categoryLabel === 'string' && item.categoryLabel.trim()
        ? item.categoryLabel
        : undefined,
    trackingType,
    quantity,
    minStock,
    unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit : 'ชิ้น',
    manualStatus,
    imageUrl: typeof item.imageUrl === 'string' && item.imageUrl ? item.imageUrl : null,
  };
}

function isStoredDraftDirty(draft: StoredAddProductDraft): boolean {
  return (
    draft.draftItems.length > 0 ||
    draft.name.trim().length > 0 ||
    draft.quantity.trim().length > 0 ||
    draft.minStock.trim().length > 0 ||
    draft.unit.trim().length > 0 ||
    Boolean(draft.categoryLabel?.trim()) ||
    Boolean(draft.imageUrl)
  );
}

function loadAddProductDraft(): StoredAddProductDraft | null {
  try {
    const raw = sessionStorage.getItem(ADD_PRODUCT_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAddProductDraft> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const draftItems = Array.isArray(parsed.draftItems)
      ? parsed.draftItems
          .map(sanitizeDraftItem)
          .filter((item): item is DraftProductItem => item !== null)
      : [];
    const editingDraftId =
      typeof parsed.editingDraftId === 'string' &&
      draftItems.some((item) => item.localId === parsed.editingDraftId)
        ? parsed.editingDraftId
        : null;

    const restored: StoredAddProductDraft = {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      category: VALID_CATEGORIES.has(parsed.category as ProductCategory)
        ? (parsed.category as ProductCategory)
        : 'uncategorized',
      categoryLabel:
        typeof parsed.categoryLabel === 'string' && parsed.categoryLabel.trim()
          ? parsed.categoryLabel
          : undefined,
      trackingType: VALID_TRACKING_TYPES.has(parsed.trackingType as TrackingType)
        ? (parsed.trackingType as TrackingType)
        : 'quantity',
      quantity: typeof parsed.quantity === 'string' ? parsed.quantity : '',
      minStock: typeof parsed.minStock === 'string' ? parsed.minStock : '',
      unit: typeof parsed.unit === 'string' ? parsed.unit : '',
      manualStatus: VALID_STATUSES.has(parsed.manualStatus as StockStatus)
        ? (parsed.manualStatus as StockStatus)
        : 'in_stock',
      imageUrl:
        typeof parsed.imageUrl === 'string' && parsed.imageUrl ? parsed.imageUrl : null,
      draftItems,
      editingDraftId,
    };

    return isStoredDraftDirty(restored) ? restored : null;
  } catch {
    return null;
  }
}

function saveAddProductDraft(draft: StoredAddProductDraft): void {
  try {
    sessionStorage.setItem(ADD_PRODUCT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Quota exceeded (typically due to base64 images): keep all text fields & queued items
    try {
      const textOnly: StoredAddProductDraft = {
        ...draft,
        imageUrl: null,
        draftItems: draft.draftItems.map((item) => ({ ...item, imageUrl: null })),
      };
      sessionStorage.setItem(ADD_PRODUCT_DRAFT_STORAGE_KEY, JSON.stringify(textOnly));
    } catch {
      // Ignore storage write errors
    }
  }
}

function clearAddProductDraft(): void {
  try {
    sessionStorage.removeItem(ADD_PRODUCT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getCurrentHistoryGuardId(): string | null {
  if (typeof window === 'undefined') return null;
  const state = window.history.state as Record<string, unknown> | null;
  const value = state?.[MODAL_HISTORY_GUARD_KEY];
  return typeof value === 'string' ? value : null;
}

function pushHistoryGuard(guardId: string): void {
  if (typeof window === 'undefined') return;
  const currentState =
    window.history.state && typeof window.history.state === 'object'
      ? (window.history.state as Record<string, unknown>)
      : {};
  window.history.pushState(
    { ...currentState, [MODAL_HISTORY_GUARD_KEY]: guardId },
    '',
    window.location.href,
  );
}

interface ProductFormErrors {
  name?: string;
  quantity?: string;
  minStock?: string;
  unit?: string;
  category?: string;
}

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  existingProducts?: Product[];
  defaultCategory?: ProductCategory;
  canEditAdminFields?: boolean;
  onClose: () => void;
  onSelectExistingProduct?: (product: Product) => void;
  onSubmit: (values: ProductFormValues) => Promise<void> | void;
  onSubmitMultiple?: (items: ProductFormValues[]) => Promise<void> | void;
  onDelete?: (productId: string) => Promise<void> | void;
  deleteLabel?: string;
  onToggleHide?: (productId: string, nextHidden: boolean) => void;
}

const TRACKING_TYPE_OPTIONS: CustomSelectOption<TrackingType>[] = [
  { value: 'quantity', label: 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)' },
  { value: 'status', label: 'เลือกสถานะ (มีในสต๊อก / ใกล้จะหมด / หมด)' },
];

const STATUS_SELECT_OPTIONS: CustomSelectOption<StockStatus>[] = [
  { value: 'in_stock', label: STATUS_DETAIL_LABELS.in_stock },
  { value: 'low', label: STATUS_DETAIL_LABELS.low },
  { value: 'out', label: STATUS_DETAIL_LABELS.out },
];

function EditPencilIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function ImagePlaceholderIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function CameraSmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function GallerySmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function CropSmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function stripLocalId({ localId: _localId, ...rest }: DraftProductItem): ProductFormValues {
  return rest;
}

export default function ProductFormModal({
  isOpen,
  editingProduct,
  existingProducts = [],
  defaultCategory = 'uncategorized',
  canEditAdminFields = true,
  onClose,
  onSelectExistingProduct,
  onSubmit,
  onSubmitMultiple,
  onDelete,
  deleteLabel = 'ลบสินค้า',
  onToggleHide,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>(defaultCategory);
  const [categoryLabel, setCategoryLabel] = useState<string | undefined>(undefined);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>(() =>
    loadCategories(),
  );
  const [trackingType, setTrackingType] = useState<TrackingType>('quantity');
  const [quantity, setQuantity] = useState('');
  const [minStock, setMinStock] = useState('');
  const [unit, setUnit] = useState('');
  const [unitOptions, setUnitOptions] = useState<UnitOption[]>(() => loadUnits());
  const [manualStatus, setManualStatus] = useState<StockStatus>('in_stock');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [rawImageSource, setRawImageSource] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [captureOrigin, setCaptureOrigin] = useState<'live' | 'native' | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftProductItem[]>([]);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const draftListRef = useRef<HTMLUListElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const guardIdRef = useRef<string>(
    `pfm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
  const guardActiveRef = useRef(false);
  const cleanupBackTimerRef = useRef<number | null>(null);

  const isEditMode = Boolean(editingProduct);

  const isDirty = useMemo(() => {
    if (!isOpen) return false;
    if (editingProduct) {
      return (
        name !== editingProduct.name ||
        category !== editingProduct.category ||
        (categoryLabel ?? '') !== (editingProduct.categoryLabel ?? '') ||
        trackingType !== editingProduct.trackingType ||
        quantity !== String(editingProduct.quantity) ||
        minStock !== String(editingProduct.minStock) ||
        unit !== (editingProduct.unit || '') ||
        manualStatus !== (editingProduct.manualStatus ?? 'in_stock') ||
        (imageUrl ?? null) !== (editingProduct.imageUrl ?? null)
      );
    }
    return (
      draftItems.length > 0 ||
      name.trim().length > 0 ||
      quantity.trim().length > 0 ||
      minStock.trim().length > 0 ||
      unit.trim().length > 0 ||
      Boolean(categoryLabel?.trim()) ||
      Boolean(imageUrl)
    );
  }, [
    isOpen,
    editingProduct,
    draftItems.length,
    name,
    category,
    categoryLabel,
    trackingType,
    quantity,
    minStock,
    unit,
    manualStatus,
    imageUrl,
  ]);

  const latestRef = useRef({
    isCameraOpen,
    cropSource,
    isSubmitting,
    discardConfirmOpen,
    isDirty,
    onClose,
  });
  latestRef.current = {
    isCameraOpen,
    cropSource,
    isSubmitting,
    discardConfirmOpen,
    isDirty,
    onClose,
  };

  const requestClose = useCallback(() => {
    if (latestRef.current.isSubmitting) return;
    if (latestRef.current.isDirty) {
      setDiscardConfirmOpen(true);
      return;
    }
    setDraftReady(false);
    setRestoredFromDraft(false);
    latestRef.current.onClose();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDraftReady(false);
      setRestoredFromDraft(false);
      setDiscardConfirmOpen(false);
      return;
    }
    setError(null);
    setImageError(null);
    setRawImageSource(null);
    setCropSource(null);
    setIsCameraOpen(false);
    setCaptureOrigin(null);
    setFieldErrors({});
    setDiscardConfirmOpen(false);
    setUnitOptions(loadUnits());

    if (editingProduct) {
      setDraftReady(false);
      setRestoredFromDraft(false);
      setDraftItems([]);
      setEditingDraftId(null);
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setCategoryLabel(editingProduct.categoryLabel);
      setTrackingType(editingProduct.trackingType);
      setQuantity(String(editingProduct.quantity));
      setMinStock(String(editingProduct.minStock));
      setUnit(editingProduct.unit || '');
      setManualStatus(editingProduct.manualStatus ?? 'in_stock');
      setImageUrl(editingProduct.imageUrl ?? null);
    } else {
      const savedDraft = loadAddProductDraft();
      if (savedDraft) {
        setName(savedDraft.name);
        setCategory(savedDraft.category);
        setCategoryLabel(savedDraft.categoryLabel);
        setTrackingType(savedDraft.trackingType);
        setQuantity(savedDraft.quantity);
        setMinStock(savedDraft.minStock);
        setUnit(savedDraft.unit);
        setManualStatus(savedDraft.manualStatus);
        setImageUrl(savedDraft.imageUrl);
        setDraftItems(savedDraft.draftItems);
        setEditingDraftId(savedDraft.editingDraftId);
        setRestoredFromDraft(true);
      } else {
        const initialTracking: TrackingType =
          defaultCategory === 'supply' ? 'status' : 'quantity';
        setDraftItems([]);
        setEditingDraftId(null);
        setName('');
        setCategory(defaultCategory);
        setCategoryLabel(undefined);
        setTrackingType(initialTracking);
        setQuantity('');
        setMinStock('');
        setUnit('');
        setManualStatus('in_stock');
        setImageUrl(null);
        setRestoredFromDraft(false);
      }
      setDraftReady(true);
    }
  }, [isOpen, editingProduct, defaultCategory]);

  // Keep category suggestion list synced with products without resetting the open form
  useEffect(() => {
    if (!isOpen) return;
    setCategoryOptions(
      existingProducts.length > 0
        ? syncCategoriesFromProducts(existingProducts)
        : loadCategories(),
    );
  }, [isOpen, existingProducts]);

  // Persist unsaved Add-mode draft in sessionStorage so accidental navigation/refresh never loses items
  useEffect(() => {
    if (!isOpen || isEditMode || !draftReady) return;
    if (isDirty) {
      saveAddProductDraft({
        name,
        category,
        categoryLabel,
        trackingType,
        quantity,
        minStock,
        unit,
        manualStatus,
        imageUrl,
        draftItems,
        editingDraftId,
      });
    } else {
      clearAddProductDraft();
    }
  }, [
    isOpen,
    isEditMode,
    draftReady,
    isDirty,
    name,
    category,
    categoryLabel,
    trackingType,
    quantity,
    minStock,
    unit,
    manualStatus,
    imageUrl,
    draftItems,
    editingDraftId,
  ]);

  // Intercept browser/mobile Back button while the modal is open
  useEffect(() => {
    if (!isOpen) return;

    if (cleanupBackTimerRef.current !== null) {
      window.clearTimeout(cleanupBackTimerRef.current);
      cleanupBackTimerRef.current = null;
    }

    const guardId = guardIdRef.current;
    if (getCurrentHistoryGuardId() !== guardId) {
      pushHistoryGuard(guardId);
    }
    guardActiveRef.current = true;

    const handlePopState = () => {
      if (!guardActiveRef.current) return;
      const current = latestRef.current;

      if (current.isCameraOpen) {
        pushHistoryGuard(guardId);
        setIsCameraOpen(false);
        return;
      }
      if (current.cropSource) {
        pushHistoryGuard(guardId);
        setCropSource(null);
        return;
      }
      if (current.isSubmitting) {
        pushHistoryGuard(guardId);
        return;
      }
      if (current.discardConfirmOpen) {
        pushHistoryGuard(guardId);
        return;
      }
      if (current.isDirty) {
        pushHistoryGuard(guardId);
        setDiscardConfirmOpen(true);
        return;
      }

      guardActiveRef.current = false;
      setDraftReady(false);
      setRestoredFromDraft(false);
      current.onClose();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (guardActiveRef.current) {
        cleanupBackTimerRef.current = window.setTimeout(() => {
          cleanupBackTimerRef.current = null;
          if (guardActiveRef.current && getCurrentHistoryGuardId() === guardId) {
            guardActiveRef.current = false;
            window.history.back();
          }
        }, 0);
      }
    };
  }, [isOpen]);

  // Warn before closing tab or reloading page with unsaved changes
  useEffect(() => {
    if (!isOpen || !isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, isDirty]);

  useEffect(() => {
    if (!isOpen || cropSource || isCameraOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (discardConfirmOpen) {
        setDiscardConfirmOpen(false);
        return;
      }
      if (!isSubmitting) {
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, cropSource, isCameraOpen, discardConfirmOpen, isSubmitting, requestClose]);

  const productNameCandidates = useMemo<ProductNameCandidate[]>(() => {
    const items: ProductNameCandidate[] = [];

    for (const draft of draftItems) {
      if (draft.localId === editingDraftId) continue;
      const draftCatLabel = draft.categoryLabel?.trim() || CATEGORY_LABELS[draft.category];
      items.push({
        id: draft.localId,
        name: draft.name,
        subtitle:
          draft.trackingType === 'quantity'
            ? `${draftCatLabel} · ${draft.quantity} ${draft.unit}`
            : `${draftCatLabel} · ${STATUS_DETAIL_LABELS[draft.manualStatus]}`,
        badge: 'เตรียมเพิ่ม',
        source: 'draft',
      });
    }

    for (const prod of existingProducts) {
      if (editingProduct && prod.id === editingProduct.id) continue;
      const categoryText = getDisplayCategoryLabel(prod);
      const stockText =
        prod.trackingType === 'quantity'
          ? `คงเหลือ ${prod.quantity} ${prod.unit}`
          : STATUS_LABELS[getProductStatus(prod)];
      items.push({
        id: prod.id,
        name: prod.name,
        subtitle: `${categoryText} · ${stockText}`,
        badge: prod.isHidden ? 'ไม่ใช้งาน' : undefined,
        source: 'stock',
        isHidden: prod.isHidden,
      });
    }

    return items;
  }, [draftItems, editingDraftId, existingProducts, editingProduct]);

  if (!isOpen) return null;

  const isMultiAddEnabled = !isEditMode && Boolean(onSubmitMultiple);
  const lockAdminFields = isEditMode && !canEditAdminFields;
  const editingDraftIndex = editingDraftId
    ? draftItems.findIndex((item) => item.localId === editingDraftId)
    : -1;
  const editingDraftItem = editingDraftIndex >= 0 ? draftItems[editingDraftIndex] : null;

  const clearFieldError = (field: keyof ProductFormErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
  };

  const validateCurrentForm = (checkDuplicateInDrafts: boolean): ProductFormValues | null => {
    const nextErrors: ProductFormErrors = {};
    const trimmedName = name.trim();

    if (!trimmedName) {
      nextErrors.name = 'กรุณากรอกชื่อสินค้า';
    } else {
      const normalized = normalizeProductNameExact(trimmedName);
      const duplicateInStock = existingProducts.find(
        (item) =>
          item.id !== editingProduct?.id &&
          normalizeProductNameExact(item.name) === normalized,
      );
      if (duplicateInStock) {
        nextErrors.name = duplicateInStock.isHidden
          ? `มีสินค้า "${duplicateInStock.name}" อยู่ในระบบแล้ว (ตั้งเป็นไม่ใช้งาน)`
          : `มีสินค้า "${duplicateInStock.name}" อยู่ในระบบแล้ว กรุณาใช้ชื่ออื่นหรือแก้ไขสินค้าเดิม`;
      } else if (checkDuplicateInDrafts) {
        const duplicate = draftItems.find(
          (item) =>
            item.localId !== editingDraftId &&
            normalizeProductNameExact(item.name) === normalized,
        );
        if (duplicate) {
          nextErrors.name = `มีสินค้า "${duplicate.name}" อยู่ในรายการที่เตรียมเพิ่มแล้ว`;
        }
      }
    }

    let parsedQty = 0;
    let parsedMin = 0;
    const trimmedUnit = unit.trim();

    if (trackingType === 'quantity') {
      const trimmedQty = quantity.trim();
      if (!trimmedQty || !/^\d+$/.test(trimmedQty)) {
        nextErrors.quantity = 'กรุณากรอกจำนวนที่มีอยู่ (ตั้งแต่ 0 ขึ้นไป)';
      } else {
        parsedQty = Number.parseInt(trimmedQty, 10);
      }

      const trimmedMin = minStock.trim();
      if (!trimmedMin || !/^\d+$/.test(trimmedMin)) {
        nextErrors.minStock = 'กรุณากรอกขั้นต่ำที่ต้องมี (ตั้งแต่ 0 ขึ้นไป)';
      } else {
        parsedMin = Number.parseInt(trimmedMin, 10);
      }

      if (!trimmedUnit) {
        nextErrors.unit = 'กรุณาเลือกหรือเพิ่มหน่วยนับ';
      }
    }

    const resolvedCustomLabel =
      category === 'uncategorized'
        ? categoryLabel?.trim() || undefined
        : undefined;
    if (category === 'uncategorized' && !resolvedCustomLabel) {
      nextErrors.category = 'กรุณาเลือกหรือเพิ่มประเภทสินค้า';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError(null);
      return null;
    }

    return {
      name: trimmedName,
      category,
      categoryLabel: resolvedCustomLabel,
      trackingType,
      quantity: trackingType === 'quantity' ? parsedQty : 0,
      minStock: trackingType === 'quantity' ? parsedMin : 0,
      unit: trackingType === 'quantity' ? trimmedUnit : 'ชิ้น',
      manualStatus,
      imageUrl,
    };
  };

  const handleSelectImageFile = async (
    event: ChangeEvent<HTMLInputElement>,
    origin: 'album' | 'native',
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!isAcceptedImageFile(file)) {
      setImageError('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setImageError('ขนาดไฟล์รูปต้องไม่เกิน 10 MB');
      return;
    }

    setImageError(null);
    setIsProcessingImage(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCaptureOrigin(origin === 'native' ? 'native' : null);
      setRawImageSource(dataUrl);
      setCropSource(dataUrl);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์รูปภาพได้');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleOpenCamera = () => {
    if (isSubmitting || isProcessingImage) return;
    setImageError(null);
    if (!canUseLiveCamera() && isLikelyMobileDevice()) {
      cameraInputRef.current?.click();
      return;
    }
    setIsCameraOpen(true);
  };

  const handleCameraCapture = (dataUrl: string) => {
    setIsCameraOpen(false);
    setCaptureOrigin('live');
    setRawImageSource(dataUrl);
    setCropSource(dataUrl);
    setImageError(null);
  };

  const resetFormForNextItem = () => {
    setName('');
    setQuantity('');
    setMinStock('');
    setManualStatus('in_stock');
    setImageUrl(null);
    setRawImageSource(null);
    setCropSource(null);
    setIsCameraOpen(false);
    setCaptureOrigin(null);
    setImageError(null);
    setFieldErrors({});
    setError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleAddOrUpdateDraft = () => {
    if (isSubmitting || !isMultiAddEnabled) return;
    if (!editingDraftId && draftItems.length >= MAX_BULK_ITEMS) {
      setError(`เพิ่มสินค้าได้สูงสุดครั้งละ ${MAX_BULK_ITEMS} รายการ`);
      return;
    }

    const validValues = validateCurrentForm(true);
    if (!validValues) return;

    if (validValues.trackingType === 'quantity') {
      setUnitOptions((prev) => incrementUnitUsage(prev, validValues.unit));
    }
    const usedCategoryLabel = getCategoryInputLabel(
      validValues.category,
      validValues.categoryLabel,
    );
    if (usedCategoryLabel) {
      setCategoryOptions((prev) => incrementCategoryUsage(prev, usedCategoryLabel));
    }

    if (editingDraftId) {
      setDraftItems((prev) =>
        prev.map((item) =>
          item.localId === editingDraftId
            ? { ...validValues, localId: item.localId }
            : item,
        ),
      );
      setEditingDraftId(null);
    } else {
      const nextItem: DraftProductItem = {
        ...validValues,
        localId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setDraftItems((prev) => [...prev, nextItem]);
      window.requestAnimationFrame(() => {
        if (draftListRef.current) {
          draftListRef.current.scrollTop = draftListRef.current.scrollHeight;
        }
      });
    }

    resetFormForNextItem();
  };

  const handleEditDraft = (item: DraftProductItem) => {
    if (isSubmitting) return;
    setEditingDraftId(item.localId);
    setName(item.name);
    setCategory(item.category);
    setCategoryLabel(item.categoryLabel);
    setTrackingType(item.trackingType);
    setQuantity(String(item.quantity));
    setMinStock(String(item.minStock));
    setUnit(item.unit || '');
    setManualStatus(item.manualStatus);
    setImageUrl(item.imageUrl ?? null);
    setRawImageSource(null);
    setCaptureOrigin(null);
    setImageError(null);
    setFieldErrors({});
    setError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleCancelEditDraft = () => {
    setEditingDraftId(null);
    resetFormForNextItem();
  };

  const handleRemoveDraft = (localId: string) => {
    if (isSubmitting) return;
    setDraftItems((prev) => prev.filter((item) => item.localId !== localId));
    if (editingDraftId === localId) {
      setEditingDraftId(null);
      resetFormForNextItem();
    } else {
      setError(null);
    }
  };

  const handleResetRestoredDraft = () => {
    if (isSubmitting) return;
    clearAddProductDraft();
    setRestoredFromDraft(false);
    setDraftItems([]);
    setEditingDraftId(null);
    const initialTracking: TrackingType =
      defaultCategory === 'supply' ? 'status' : 'quantity';
    setName('');
    setCategory(defaultCategory);
    setCategoryLabel(undefined);
    setTrackingType(initialTracking);
    setQuantity('');
    setMinStock('');
    setUnit('');
    setManualStatus('in_stock');
    setImageUrl(null);
    setRawImageSource(null);
    setCropSource(null);
    setIsCameraOpen(false);
    setCaptureOrigin(null);
    setImageError(null);
    setFieldErrors({});
    setError(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleConfirmDiscard = () => {
    setDiscardConfirmOpen(false);
    if (!isEditMode) {
      clearAddProductDraft();
      setRestoredFromDraft(false);
    }
    setDraftReady(false);
    onClose();
  };

  const handleClearDrafts = () => {
    if (isSubmitting) return;
    setDraftItems([]);
    setEditingDraftId(null);
    setFieldErrors({});
    setError(null);
  };

  const hasPendingFormItem =
    isMultiAddEnabled &&
    !editingDraftId &&
    (name.trim().length > 0 ||
      (trackingType === 'quantity' &&
        (quantity.trim().length > 0 || minStock.trim().length > 0)));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    // Single edit mode
    if (isEditMode) {
      const validValues = validateCurrentForm(false);
      if (!validValues) return;

      if (validValues.trackingType === 'quantity') {
        setUnitOptions((prev) => incrementUnitUsage(prev, validValues.unit));
      }
      const usedEditCategory = getCategoryInputLabel(
        validValues.category,
        validValues.categoryLabel,
      );
      if (usedEditCategory) {
        setCategoryOptions((prev) => incrementCategoryUsage(prev, usedEditCategory));
      }

      setIsSubmitting(true);
      setError(null);
      try {
        await onSubmit(validValues);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Add mode (supports single or multiple items)
    let finalItems: ProductFormValues[];

    if (editingDraftId) {
      const validValues = validateCurrentForm(true);
      if (!validValues) return;
      finalItems = draftItems.map((item) =>
        item.localId === editingDraftId ? validValues : stripLocalId(item),
      );
    } else if (draftItems.length === 0) {
      const validValues = validateCurrentForm(false);
      if (!validValues) return;
      finalItems = [validValues];
    } else if (hasPendingFormItem) {
      if (draftItems.length >= MAX_BULK_ITEMS) {
        setError(`เพิ่มสินค้าได้สูงสุดครั้งละ ${MAX_BULK_ITEMS} รายการ`);
        return;
      }
      const validValues = validateCurrentForm(true);
      if (!validValues) return;
      finalItems = [...draftItems.map(stripLocalId), validValues];
    } else {
      finalItems = draftItems.map(stripLocalId);
    }

    setUnitOptions((prev) => {
      let next = prev;
      for (const item of finalItems) {
        if (item.trackingType === 'quantity') {
          next = incrementUnitUsage(next, item.unit);
        }
      }
      return next;
    });
    setCategoryOptions((prev) => {
      let next = prev;
      for (const item of finalItems) {
        const label = getCategoryInputLabel(item.category, item.categoryLabel);
        if (label) {
          next = incrementCategoryUsage(next, label);
        }
      }
      return next;
    });

    setIsSubmitting(true);
    setError(null);
    try {
      if (finalItems.length === 1) {
        await onSubmit(finalItems[0]);
      } else if (onSubmitMultiple) {
        await onSubmitMultiple(finalItems);
      } else {
        for (const item of finalItems) {
          await onSubmit(item);
        }
      }
      clearAddProductDraft();
      setRestoredFromDraft(false);
      setDraftReady(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!editingProduct || !onDelete || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await onDelete(editingProduct.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalToSave = draftItems.length + (hasPendingFormItem ? 1 : 0);

  const saveButtonLabel = (() => {
    if (isEditMode || draftItems.length === 0) {
      return isSubmitting ? 'กำลังบันทึก...' : 'บันทึก';
    }
    if (isSubmitting) {
      return `กำลังบันทึก (${totalToSave} รายการ)...`;
    }
    return `บันทึกทั้งหมด (${totalToSave} รายการ)`;
  })();

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) requestClose();
      }}
    >
      <div
        className={`modal-sheet ${
          isMultiAddEnabled && draftItems.length > 0 ? 'modal-sheet--multi' : ''
        }`}
      >
        <div className="modal-header">
          <h2 id="product-modal-title" className="modal-title">
            {isEditMode ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
          </h2>
          {!isEditMode && draftItems.length > 0 ? (
            <span className="modal-count-badge">
              เตรียมเพิ่ม {draftItems.length} รายการ
            </span>
          ) : isEditMode && editingProduct && onToggleHide ? (
            <button
              type="button"
              className={`modal-hide-link ${
                editingProduct.isHidden ? 'modal-hide-link--restore' : ''
              }`}
              onClick={() => onToggleHide(editingProduct.id, !editingProduct.isHidden)}
              disabled={isSubmitting}
            >
              {editingProduct.isHidden ? 'นำกลับมาใช้งาน' : 'ไม่ใช้งาน'}
            </button>
          ) : (
            isEditMode &&
            editingProduct &&
            onDelete && (
              <button
                type="button"
                className="modal-delete-link"
                onClick={() => void handleDeleteClick()}
                disabled={isSubmitting}
              >
                {deleteLabel}
              </button>
            )
          )}
        </div>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          {!isEditMode && restoredFromDraft && (
            <div className="modal-restored-banner" role="status">
              <span>
                กู้คืนข้อมูลที่ยังไม่ได้บันทึกไว้แล้ว
                {draftItems.length > 0 ? ` (${draftItems.length} รายการ)` : ''}
              </span>
              <button
                type="button"
                className="modal-restored-banner__clear"
                onClick={handleResetRestoredDraft}
                disabled={isSubmitting}
              >
                ล้างฟอร์ม
              </button>
            </div>
          )}

          {editingDraftItem && (
            <div className="modal-draft-editing-banner" role="status">
              <span>
                กำลังแก้ไขรายการที่ {editingDraftIndex + 1}: &ldquo;{editingDraftItem.name}&rdquo;
              </span>
              <button
                type="button"
                className="modal-draft-editing-banner__cancel"
                onClick={handleCancelEditDraft}
                disabled={isSubmitting}
              >
                ยกเลิกแก้ไข
              </button>
            </div>
          )}

          {/* รูปสินค้าประกอบ (ไม่บังคับ) */}
          <div className="modal-field">
            <label>รูปสินค้าประกอบ (ไม่บังคับ)</label>
            <div className="modal-image-picker">
              <button
                type="button"
                className={`modal-image-picker__preview ${
                  imageUrl ? 'modal-image-picker__preview--filled' : ''
                }`}
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting || isProcessingImage}
                aria-label={imageUrl ? 'เปลี่ยนรูปสินค้า' : 'เลือกรูปสินค้า'}
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={name.trim() || 'ตัวอย่างรูปสินค้า'}
                    className="modal-image-picker__img"
                  />
                ) : (
                  <span className="modal-image-picker__empty">
                    <ImagePlaceholderIcon size={24} />
                  </span>
                )}
              </button>

              <div className="modal-image-picker__body">
                <div className="modal-image-picker__btns">
                  <button
                    type="button"
                    className="modal-image-picker__btn modal-image-picker__btn--camera"
                    onClick={handleOpenCamera}
                    disabled={isSubmitting || isProcessingImage}
                  >
                    <CameraSmallIcon />
                    <span>ถ่ายรูป</span>
                  </button>

                  <button
                    type="button"
                    className="modal-image-picker__btn modal-image-picker__btn--upload"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting || isProcessingImage}
                  >
                    <GallerySmallIcon />
                    <span>
                      {isProcessingImage ? 'กำลังโหลด...' : 'จากอัลบั้ม'}
                    </span>
                  </button>

                  {imageUrl && (
                    <button
                      type="button"
                      className="modal-image-picker__btn modal-image-picker__btn--crop"
                      onClick={() => {
                        setCaptureOrigin(null);
                        setCropSource(rawImageSource || imageUrl);
                      }}
                      disabled={isSubmitting || isProcessingImage}
                    >
                      <CropSmallIcon />
                      <span>ครอปรูป</span>
                    </button>
                  )}

                  {imageUrl && (
                    <button
                      type="button"
                      className="modal-image-picker__btn modal-image-picker__btn--remove"
                      onClick={() => {
                        setImageUrl(null);
                        setRawImageSource(null);
                        setCaptureOrigin(null);
                        setImageError(null);
                      }}
                      disabled={isSubmitting || isProcessingImage}
                    >
                      ลบรูป
                    </button>
                  )}
                </div>
                <span className="modal-image-picker__hint">
                  ถ่ายจากกล้องหรือเลือกจากอัลบั้มได้ (ครอปและจัดกรอบรูปได้)
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="modal-image-picker__input"
                onChange={(e) => void handleSelectImageFile(e, 'album')}
                disabled={isSubmitting || isProcessingImage}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="modal-image-picker__input"
                onChange={(e) => void handleSelectImageFile(e, 'native')}
                disabled={isSubmitting || isProcessingImage}
              />
            </div>
            {imageError && (
              <span className="modal-field-error" role="alert">
                {imageError}
              </span>
            )}
          </div>

          {/* ชื่อสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-name">
              ชื่อสินค้า <span className="modal-required">*</span>
            </label>
            <ProductNameCombobox
              id="product-name"
              inputRef={nameInputRef}
              value={name}
              candidates={productNameCandidates}
              placeholder="ค้นหาหรือพิมพ์ชื่อสินค้า เช่น น้ำดื่ม 600 มล."
              hasError={Boolean(fieldErrors.name)}
              disabled={isSubmitting}
              autoFocus
              variant="highlight"
              existingActionVerb="edit"
              createNewLabel={isEditMode ? 'ยืนยันใช้ชื่อนี้' : 'สร้างสินค้าใหม่'}
              confirmedSuffix={isEditMode ? '' : 'เป็นสินค้าใหม่'}
              canPickExisting={(candidate) => {
                if (candidate.source === 'draft') return true;
                return (
                  !isEditMode &&
                  draftItems.length === 0 &&
                  Boolean(onSelectExistingProduct)
                );
              }}
              onPickExisting={(candidate) => {
                if (candidate.source === 'draft') {
                  const targetDraft = draftItems.find(
                    (item) => item.localId === candidate.id,
                  );
                  if (targetDraft) handleEditDraft(targetDraft);
                  return;
                }
                if (!onSelectExistingProduct) return;
                const targetProduct = existingProducts.find(
                  (item) => item.id === candidate.id,
                );
                if (targetProduct) {
                  clearAddProductDraft();
                  setRestoredFromDraft(false);
                  setDraftReady(false);
                  onSelectExistingProduct(targetProduct);
                }
              }}
              onChange={(nextValue) => {
                setName(nextValue);
                clearFieldError('name');
                if (error) setError(null);
              }}
            />
            {fieldErrors.name && (
              <span className="modal-field-error" role="alert">
                {fieldErrors.name}
              </span>
            )}
          </div>

          {/* วิธีนับสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-tracking-type">วิธีนับสินค้า</label>
            <CustomSelect
              id="product-tracking-type"
              value={trackingType}
              options={TRACKING_TYPE_OPTIONS}
              onChange={(next) => {
                setTrackingType(next);
                if (next === 'status') {
                  setFieldErrors((prev) => ({
                    ...prev,
                    quantity: undefined,
                    minStock: undefined,
                    unit: undefined,
                  }));
                }
              }}
              ariaLabel="วิธีนับสินค้า"
              variant="soft"
              disabled={lockAdminFields || isSubmitting}
              preferredPlacement="bottom"
            />
          </div>

          {/* จำนวนที่มีอยู่ + ขั้นต่ำที่ต้องมี หรือ สถานะเริ่มต้น */}
          {trackingType === 'quantity' ? (
            <>
              <div className="modal-grid-2">
                <div className="modal-field">
                  <label htmlFor="product-qty">
                    จำนวนที่มีอยู่ <span className="modal-required">*</span>
                  </label>
                  <input
                    id="product-qty"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="เช่น 10"
                    className={`modal-input modal-input--soft ${
                      fieldErrors.quantity ? 'modal-input--error' : ''
                    }`}
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      clearFieldError('quantity');
                      if (error) setError(null);
                    }}
                    aria-invalid={Boolean(fieldErrors.quantity)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.quantity && (
                    <span className="modal-field-error" role="alert">
                      {fieldErrors.quantity}
                    </span>
                  )}
                </div>

                <div className="modal-field">
                  <label htmlFor="product-min">
                    ขั้นต่ำที่ต้องมี <span className="modal-required">*</span>
                  </label>
                  <input
                    id="product-min"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="เช่น 5"
                    className={`modal-input modal-input--soft ${
                      fieldErrors.minStock ? 'modal-input--error' : ''
                    }`}
                    value={minStock}
                    onChange={(e) => {
                      setMinStock(e.target.value);
                      clearFieldError('minStock');
                      if (error) setError(null);
                    }}
                    aria-invalid={Boolean(fieldErrors.minStock)}
                    disabled={lockAdminFields || isSubmitting}
                  />
                  {fieldErrors.minStock && (
                    <span className="modal-field-error" role="alert">
                      {fieldErrors.minStock}
                    </span>
                  )}
                </div>
              </div>

              <div className="modal-field">
                <label htmlFor="product-unit">
                  {isEditMode ? 'หน่วยบรรจุภัณฑ์' : 'หน่วยของสินค้า (หน่วยย่อย)'}{' '}
                  <span className="modal-required">*</span>
                </label>
                <UnitCombobox
                  id="product-unit"
                  value={unit}
                  units={unitOptions}
                  hasError={Boolean(fieldErrors.unit)}
                  onChange={(nextUnit) => {
                    setUnit(nextUnit);
                    clearFieldError('unit');
                    if (error) setError(null);
                  }}
                  onUnitsChange={setUnitOptions}
                />
                {fieldErrors.unit && (
                  <span className="modal-field-error" role="alert">
                    {fieldErrors.unit}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="modal-field">
              <label htmlFor="product-status">สถานะสินค้า</label>
              <CustomSelect
                id="product-status"
                value={manualStatus}
                options={STATUS_SELECT_OPTIONS}
                onChange={(next) => setManualStatus(next)}
                ariaLabel="สถานะสินค้า"
                variant="soft"
                disabled={isSubmitting}
                preferredPlacement="bottom"
              />
            </div>
          )}

          {/* ประเภทสินค้า */}
          <div className="modal-field">
            <label htmlFor="product-category">
              ประเภทสินค้า <span className="modal-required">*</span>
            </label>
            <CategoryCombobox
              id="product-category"
              value={getCategoryInputLabel(category, categoryLabel)}
              categories={categoryOptions}
              hasError={Boolean(fieldErrors.category)}
              disabled={isSubmitting}
              onChange={(nextLabel) => {
                const resolved = resolveCategorySelection(nextLabel);
                setCategory(resolved.category);
                setCategoryLabel(resolved.categoryLabel);
                clearFieldError('category');
                if (error) setError(null);
              }}
              onCategoriesChange={setCategoryOptions}
            />
            {fieldErrors.category && (
              <span className="modal-field-error" role="alert">
                {fieldErrors.category}
              </span>
            )}
          </div>

          {/* Add to Multi-Item Queue Button (Add Mode only) */}
          {isMultiAddEnabled && (
            <div className="modal-draft-controls">
              {editingDraftId ? (
                <div className="modal-draft-edit-actions">
                  <button
                    type="button"
                    className="modal-draft-subbtn modal-draft-subbtn--muted"
                    onClick={handleCancelEditDraft}
                    disabled={isSubmitting}
                  >
                    ยกเลิกแก้ไข
                  </button>
                  <button
                    type="button"
                    className="modal-draft-subbtn modal-draft-subbtn--primary"
                    onClick={handleAddOrUpdateDraft}
                    disabled={isSubmitting}
                  >
                    อัปเดตรายการนี้
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="modal-add-draft-btn"
                  onClick={handleAddOrUpdateDraft}
                  disabled={isSubmitting}
                >
                  + เพิ่มลงรายการ (เพิ่มได้หลายรายการ)
                </button>
              )}
            </div>
          )}

          {/* Queued Items Preview List */}
          {isMultiAddEnabled && draftItems.length > 0 && (
            <div className="modal-draft-box" aria-label="รายการสินค้าที่เตรียมเพิ่ม">
              <div className="modal-draft-box__head">
                <span>รายการที่เตรียมเพิ่ม ({draftItems.length} รายการ)</span>
                <button
                  type="button"
                  className="modal-draft-box__clear"
                  onClick={handleClearDrafts}
                  disabled={isSubmitting}
                >
                  ล้างทั้งหมด
                </button>
              </div>

              <ul className="modal-draft-list" ref={draftListRef}>
                {draftItems.map((item, index) => {
                  const isBeingEdited = editingDraftId === item.localId;
                  return (
                    <li
                      key={item.localId}
                      className={`modal-draft-item ${
                        isBeingEdited ? 'modal-draft-item--editing' : ''
                      }`}
                    >
                      <div className="modal-draft-item__main">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="modal-draft-item__thumb"
                          />
                        )}
                        <div className="modal-draft-item__info">
                          <div className="modal-draft-item__title">
                            <span className="modal-draft-item__num">{index + 1}.</span>
                            <strong>{item.name}</strong>
                            <span className="modal-draft-cat-pill">
                              {item.categoryLabel?.trim() || CATEGORY_LABELS[item.category]}
                            </span>
                          </div>
                          <span className="modal-draft-item__meta">
                            {item.trackingType === 'quantity'
                              ? `คงเหลือ ${item.quantity} ${item.unit} · ขั้นต่ำ ${item.minStock}`
                              : `เลือกสถานะ · ${STATUS_DETAIL_LABELS[item.manualStatus]}`}
                          </span>
                        </div>
                      </div>

                      <div className="modal-draft-item__actions">
                        <button
                          type="button"
                          className="modal-draft-edit-btn"
                          onClick={() => handleEditDraft(item)}
                          disabled={isSubmitting}
                          aria-label={`แก้ไข ${item.name}`}
                          title="แก้ไขรายการนี้"
                        >
                          <EditPencilIcon />
                        </button>
                        <button
                          type="button"
                          className="modal-draft-remove-btn"
                          onClick={() => handleRemoveDraft(item.localId)}
                          disabled={isSubmitting}
                          aria-label={`ลบ ${item.name}`}
                          title="ลบออกจากรายการ"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="modal-btn modal-btn--cancel"
              onClick={requestClose}
              disabled={isSubmitting}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn--save"
              disabled={isSubmitting}
            >
              {saveButtonLabel}
            </button>
          </div>
        </form>
      </div>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        shape="square"
        title="ถ่ายรูปสินค้า"
        defaultFacingMode="environment"
        onCapture={handleCameraCapture}
        onFallbackNativeCamera={
          isLikelyMobileDevice()
            ? () => {
                setIsCameraOpen(false);
                cameraInputRef.current?.click();
              }
            : undefined
        }
        onFallbackAlbum={() => {
          setIsCameraOpen(false);
          fileInputRef.current?.click();
        }}
        onClose={() => setIsCameraOpen(false)}
      />

      <ImageCropModal
        isOpen={Boolean(cropSource)}
        imageSrc={cropSource}
        shape="square"
        title="ปรับแต่งรูปสินค้า"
        outputSize={480}
        quality={0.84}
        onRetake={
          captureOrigin
            ? () => {
                setCropSource(null);
                if (captureOrigin === 'live') {
                  setIsCameraOpen(true);
                } else {
                  cameraInputRef.current?.click();
                }
              }
            : undefined
        }
        onCancel={() => setCropSource(null)}
        onConfirm={(croppedDataUrl) => {
          setImageUrl(croppedDataUrl);
          setCropSource(null);
          setImageError(null);
        }}
      />

      {discardConfirmOpen &&
        createPortal(
          <div
            className="modal-discard-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-discard-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) setDiscardConfirmOpen(false);
            }}
          >
            <div className="modal-discard-dialog">
              <h2 id="product-discard-title">ยังไม่ได้บันทึกข้อมูลสินค้า</h2>
              <p>
                {!isEditMode && draftItems.length > 0
                  ? `มีรายการสินค้าที่เตรียมเพิ่มไว้ ${draftItems.length} รายการ หากออกตอนนี้ข้อมูลที่ยังไม่บันทึกจะถูกล้าง`
                  : 'มีการแก้ไขข้อมูลที่ยังไม่ได้บันทึก หากออกตอนนี้ข้อมูลที่กรอกไว้จะหายไป'}
              </p>
              <div className="modal-discard-dialog__actions">
                <button
                  type="button"
                  className="modal-discard-dialog__btn modal-discard-dialog__btn--stay"
                  onClick={() => setDiscardConfirmOpen(false)}
                >
                  อยู่หน้านี้ต่อ
                </button>
                <button
                  type="button"
                  className="modal-discard-dialog__btn modal-discard-dialog__btn--leave"
                  onClick={handleConfirmDiscard}
                >
                  ออกโดยไม่บันทึก
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
