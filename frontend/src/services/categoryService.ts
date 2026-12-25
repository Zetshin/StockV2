import {
  CATEGORY_LABELS,
  type ProductCategory,
} from '../types/product';
import {
  analyzeUnitQuery,
  sortUnits,
  type UnitOption,
  type UnitSearchMatch,
} from './unitService';

export type CategoryOption = UnitOption;
export type CategorySearchMatch = UnitSearchMatch;

const STORAGE_KEY = 'siamit_stock_categories_v1';
const HIDDEN_STORAGE_KEY = 'siamit_hidden_categories_v1';

const INITIAL_CATEGORIES: CategoryOption[] = [
  { name: CATEGORY_LABELS.drink, usageCount: 4 },
  { name: CATEGORY_LABELS.supply, usageCount: 3 },
  { name: CATEGORY_LABELS.snack, usageCount: 2 },
  { name: CATEGORY_LABELS.food, usageCount: 1 },
];

const BUILT_IN_CATEGORY_BY_LABEL: Record<string, ProductCategory> = {
  [CATEGORY_LABELS.drink]: 'drink',
  [CATEGORY_LABELS.supply]: 'supply',
  [CATEGORY_LABELS.snack]: 'snack',
  [CATEGORY_LABELS.food]: 'food',
};

const IGNORED_LABELS = new Set([
  '',
  'uncategorized',
  'ไม่ระบุ',
  'ไม่ระบุหมวด',
  'ไม่ระบุหมวดหมู่',
]);

function loadHiddenCategories(): Set<string> {
  try {
    const raw = localStorage.getItem(HIDDEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(
        parsed
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      );
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

function saveHiddenCategories(hidden: Set<string>): void {
  try {
    localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(Array.from(hidden)));
  } catch {
    // Ignore storage write errors
  }
}

export function isBuiltInCategory(rawName: string): boolean {
  return Boolean(BUILT_IN_CATEGORY_BY_LABEL[rawName.trim()]);
}

export function sortCategories(categories: CategoryOption[]): CategoryOption[] {
  return sortUnits(categories);
}

export function loadCategories(): CategoryOption[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_CATEGORIES));
      return INITIAL_CATEGORIES;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed.filter(
        (item): item is CategoryOption =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as CategoryOption).name === 'string' &&
          (item as CategoryOption).name.trim().length > 0 &&
          Number.isFinite(Number((item as CategoryOption).usageCount)),
      );
      if (cleaned.length > 0) {
        return sortCategories(cleaned);
      }
    }
  } catch {
    // Fallback to initial categories
  }
  return INITIAL_CATEGORIES;
}

export function saveCategories(categories: CategoryOption[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortCategories(categories)));
  } catch {
    // Ignore storage quota errors
  }
}

export function addCategoryToStore(
  existing: CategoryOption[],
  rawName: string,
): CategoryOption[] {
  const cleanName = rawName.trim();
  if (!cleanName || IGNORED_LABELS.has(cleanName.toLowerCase())) return existing;

  const key = cleanName.toLowerCase();
  const hidden = loadHiddenCategories();
  if (hidden.delete(key)) {
    saveHiddenCategories(hidden);
  }

  const already = existing.find((c) => c.name.toLowerCase() === key);
  if (already) return existing;

  const next = sortCategories([...existing, { name: cleanName, usageCount: 1 }]);
  saveCategories(next);
  return next;
}

export function removeCategoryFromStore(
  existing: CategoryOption[],
  rawName: string,
): CategoryOption[] {
  const cleanName = rawName.trim();
  if (!cleanName || isBuiltInCategory(cleanName)) return existing;

  const key = cleanName.toLowerCase();
  const hidden = loadHiddenCategories();
  hidden.add(key);
  saveHiddenCategories(hidden);

  const next = sortCategories(existing.filter((c) => c.name.toLowerCase() !== key));
  saveCategories(next);
  return next;
}

export function restoreCategoryToStore(
  existing: CategoryOption[],
  category: CategoryOption,
): CategoryOption[] {
  const cleanName = category.name.trim();
  if (!cleanName || IGNORED_LABELS.has(cleanName.toLowerCase())) return existing;

  const key = cleanName.toLowerCase();
  const hidden = loadHiddenCategories();
  if (hidden.delete(key)) {
    saveHiddenCategories(hidden);
  }

  if (existing.some((c) => c.name.toLowerCase() === key)) return existing;
  const next = sortCategories([
    ...existing,
    { name: cleanName, usageCount: Math.max(1, category.usageCount || 1) },
  ]);
  saveCategories(next);
  return next;
}

export function incrementCategoryUsage(
  existing: CategoryOption[],
  rawName: string,
): CategoryOption[] {
  const cleanName = rawName.trim();
  if (!cleanName || IGNORED_LABELS.has(cleanName.toLowerCase())) return existing;

  const key = cleanName.toLowerCase();
  const hidden = loadHiddenCategories();
  if (hidden.delete(key)) {
    saveHiddenCategories(hidden);
  }

  const exists = existing.some((c) => c.name.toLowerCase() === key);

  const next = exists
    ? existing.map((c) =>
        c.name.toLowerCase() === key
          ? { ...c, usageCount: c.usageCount + 1 }
          : c,
      )
    : [...existing, { name: cleanName, usageCount: 1 }];

  const sorted = sortCategories(next);
  saveCategories(sorted);
  return sorted;
}

/** Merge custom category names discovered from PostgreSQL products into the local suggestion list */
export function syncCategoriesFromProducts(
  products: Array<{ category?: ProductCategory; categoryLabel?: string | null }>,
): CategoryOption[] {
  const existing = loadCategories();
  const hidden = loadHiddenCategories();
  const map = new Map<string, CategoryOption>();
  for (const cat of existing) {
    map.set(cat.name.toLowerCase(), { ...cat });
  }

  let changed = false;
  for (const product of products) {
    const custom = (product.categoryLabel ?? '').trim();
    const label =
      custom ||
      (product.category && product.category !== 'uncategorized'
        ? CATEGORY_LABELS[product.category]
        : '');
    const clean = label.trim();
    if (!clean || IGNORED_LABELS.has(clean.toLowerCase())) continue;
    const key = clean.toLowerCase();
    if (!isBuiltInCategory(clean) && hidden.has(key)) continue;
    if (!map.has(key)) {
      map.set(key, { name: clean, usageCount: 1 });
      changed = true;
    }
  }

  if (!changed) return existing;
  const sorted = sortCategories(Array.from(map.values()));
  saveCategories(sorted);
  return sorted;
}

export function analyzeCategoryQuery(
  categories: CategoryOption[],
  rawQuery: string,
): CategorySearchMatch {
  return analyzeUnitQuery(categories, rawQuery);
}

/** Convert a display category label back into the Product { category, categoryLabel } pair */
export function resolveCategorySelection(rawLabel: string): {
  category: ProductCategory;
  categoryLabel?: string;
} {
  const clean = rawLabel.trim();
  if (!clean || IGNORED_LABELS.has(clean.toLowerCase())) {
    return { category: 'uncategorized', categoryLabel: undefined };
  }
  const builtIn = BUILT_IN_CATEGORY_BY_LABEL[clean];
  if (builtIn) {
    return { category: builtIn, categoryLabel: undefined };
  }
  return { category: 'uncategorized', categoryLabel: clean };
}

/** Get the editable text label for CategoryCombobox (empty string shows placeholder) */
export function getCategoryInputLabel(
  category: ProductCategory,
  categoryLabel?: string,
): string {
  const custom = categoryLabel?.trim();
  if (custom) return custom;
  if (category !== 'uncategorized') return CATEGORY_LABELS[category] ?? '';
  return '';
}
