import { INITIAL_MOCK_PRODUCTS } from '../data/mockProducts';
import type { Product, ProductFormValues, StockStatus } from '../types/product';

const STORAGE_KEY = 'siamit_stock_products_v2';

export function loadProducts(): Product[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_PRODUCTS));
      return INITIAL_MOCK_PRODUCTS;
    }
    const parsed = JSON.parse(raw) as Product[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to initial mock data if storage is unavailable or corrupted
  }
  return INITIAL_MOCK_PRODUCTS;
}

export function getProductById(productId: string): Product | undefined {
  return loadProducts().find((item) => item.id === productId);
}

export function saveProducts(products: Product[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  } catch {
    // Ignore storage quota errors
  }
}

export function createProduct(
  existing: Product[],
  values: ProductFormValues,
): Product[] {
  const newProduct: Product = {
    id: `prod-${Date.now()}`,
    name: values.name.trim(),
    category: values.category,
    categoryLabel: values.categoryLabel?.trim() || undefined,
    trackingType: values.trackingType,
    quantity: values.trackingType === 'quantity' ? Math.max(0, values.quantity) : 0,
    minStock: Math.max(0, values.minStock),
    unit: values.unit.trim() || 'ชิ้น',
    manualStatus: values.trackingType === 'status' ? values.manualStatus : undefined,
    statusOverride: undefined,
    updatedAt: new Date().toISOString(),
  };

  const next = [newProduct, ...existing];
  saveProducts(next);
  return next;
}

export function updateProduct(
  existing: Product[],
  productId: string,
  values: ProductFormValues,
): Product[] {
  const next = existing.map((item) =>
    item.id === productId
      ? {
          ...item,
          name: values.name.trim(),
          category: values.category,
          categoryLabel: values.categoryLabel?.trim() || undefined,
          trackingType: values.trackingType,
          quantity:
            values.trackingType === 'quantity' ? Math.max(0, values.quantity) : 0,
          minStock: Math.max(0, values.minStock),
          unit: values.unit.trim() || 'ชิ้น',
          manualStatus:
            values.trackingType === 'status' ? values.manualStatus : undefined,
          statusOverride: undefined,
          updatedAt: new Date().toISOString(),
        }
      : item,
  );
  saveProducts(next);
  return next;
}

export function updateProductQuantity(
  existing: Product[],
  productId: string,
  quantity: number,
): Product[] {
  const safeQuantity = Math.max(0, Math.floor(quantity));
  const next = existing.map((item) =>
    item.id === productId
      ? {
          ...item,
          quantity: safeQuantity,
          statusOverride: undefined,
          updatedAt: new Date().toISOString(),
        }
      : item,
  );
  saveProducts(next);
  return next;
}

export function updateProductStatus(
  existing: Product[],
  productId: string,
  status: StockStatus,
): Product[] {
  const next = existing.map((item) => {
    if (item.id !== productId) return item;
    if (item.trackingType === 'status') {
      return {
        ...item,
        manualStatus: status,
        statusOverride: undefined,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      ...item,
      statusOverride: status,
      updatedAt: new Date().toISOString(),
    };
  });
  saveProducts(next);
  return next;
}

export function deleteProduct(existing: Product[], productId: string): Product[] {
  const next = existing.filter((item) => item.id !== productId);
  saveProducts(next);
  return next;
}

export function deleteProducts(
  existing: Product[],
  productIds: string[],
): Product[] {
  const idSet = new Set(productIds);
  const next = existing.filter((item) => !idSet.has(item.id));
  saveProducts(next);
  return next;
}

export function setProductsHidden(
  existing: Product[],
  productIds: string[],
  hidden: boolean,
): Product[] {
  const idSet = new Set(productIds);
  const now = new Date().toISOString();
  const next = existing.map((item) =>
    idSet.has(item.id)
      ? {
          ...item,
          isHidden: hidden,
          updatedAt: now,
        }
      : item,
  );
  saveProducts(next);
  return next;
}

export function filterVisibleProducts(products: Product[]): Product[] {
  return products.filter((item) => !item.isHidden);
}
