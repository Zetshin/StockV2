export interface UnitOption {
  name: string;
  usageCount: number;
}

const STORAGE_KEY = 'siamit_stock_units_v1';

const INITIAL_UNITS: UnitOption[] = [
  { name: 'ชิ้น', usageCount: 42 },
  { name: 'ขวด', usageCount: 28 },
  { name: 'แพ็ค', usageCount: 19 },
  { name: 'ห่อ', usageCount: 14 },
  { name: 'กล่อง', usageCount: 9 },
  { name: 'ถุง', usageCount: 8 },
  { name: 'กระป๋อง', usageCount: 6 },
  { name: 'ซอง', usageCount: 4 },
  { name: 'ลัง', usageCount: 2 },
  { name: 'ม้วน', usageCount: 1 },
];

export function loadUnits(): UnitOption[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_UNITS));
      return INITIAL_UNITS;
    }
    const parsed = JSON.parse(raw) as UnitOption[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return sortUnits(parsed);
    }
  } catch {
    // Fallback to initial units
  }
  return INITIAL_UNITS;
}

export function saveUnits(units: UnitOption[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortUnits(units)));
  } catch {
    // Ignore storage quota errors
  }
}

export function sortUnits(units: UnitOption[]): UnitOption[] {
  return [...units].sort(
    (a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name, 'th'),
  );
}

export function addUnitToStore(existing: UnitOption[], rawName: string): UnitOption[] {
  const cleanName = rawName.trim();
  if (!cleanName) return existing;

  const already = existing.find(
    (u) => u.name.toLowerCase() === cleanName.toLowerCase(),
  );
  if (already) return existing;

  const next = sortUnits([...existing, { name: cleanName, usageCount: 1 }]);
  saveUnits(next);
  return next;
}

export function incrementUnitUsage(
  existing: UnitOption[],
  rawName: string,
): UnitOption[] {
  const cleanName = rawName.trim();
  if (!cleanName) return existing;

  const exists = existing.some(
    (u) => u.name.toLowerCase() === cleanName.toLowerCase(),
  );

  const next = exists
    ? existing.map((u) =>
        u.name.toLowerCase() === cleanName.toLowerCase()
          ? { ...u, usageCount: u.usageCount + 1 }
          : u,
      )
    : [...existing, { name: cleanName, usageCount: 1 }];

  const sorted = sortUnits(next);
  saveUnits(sorted);
  return sorted;
}

/** Merge unit names discovered from real PostgreSQL products into the local unit suggestion list */
export function syncUnitsFromProducts(products: Array<{ unit?: string | null }>): UnitOption[] {
  const existing = loadUnits();
  const counts = new Map<string, UnitOption>();
  for (const unit of existing) {
    counts.set(unit.name.toLowerCase(), { ...unit });
  }

  let changed = false;
  for (const product of products) {
    const clean = (product.unit ?? '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!counts.has(key)) {
      counts.set(key, { name: clean, usageCount: 1 });
      changed = true;
    }
  }

  if (!changed) return existing;
  const sorted = sortUnits(Array.from(counts.values()));
  saveUnits(sorted);
  return sorted;
}

/** Normalize Thai diacritics/vowel heights so typo variants like "ชึ้" vs "ชิ้น" or "แพค" vs "แพ็ค" compare closely */
function normalizeThaiLoose(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u0E47-\u0E4E]/g, '') // strip Thai tone marks, maitaikhu, thanthakhat
    .replace(/[ีึื]/g, 'ิ') // unify upper vowel height typos
    .replace(/ู/g, 'ุ'); // unify lower vowel height typos
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

export interface UnitSearchMatch {
  exactMatch: UnitOption | null;
  similarMatch: UnitOption | null;
  filteredUnits: UnitOption[];
}

export function analyzeUnitQuery(
  units: UnitOption[],
  rawQuery: string,
): UnitSearchMatch {
  const query = rawQuery.trim();
  if (!query) {
    return {
      exactMatch: null,
      similarMatch: null,
      filteredUnits: sortUnits(units),
    };
  }

  const lowerQuery = query.toLowerCase();
  const looseQuery = normalizeThaiLoose(query);

  const exactMatch =
    units.find((u) => u.name.toLowerCase() === lowerQuery) ?? null;

  if (exactMatch) {
    const filtered = sortUnits(
      units.filter((u) => u.name.toLowerCase().includes(lowerQuery)),
    );
    return {
      exactMatch,
      similarMatch: null,
      filteredUnits: filtered,
    };
  }

  // Find direct substring matches
  const directMatches = units.filter((u) => {
    const lowerName = u.name.toLowerCase();
    const looseName = normalizeThaiLoose(u.name);
    return (
      lowerName.includes(lowerQuery) ||
      (looseQuery.length >= 2 && looseName.includes(looseQuery))
    );
  });

  // Find closest similar unit to warn about typos (e.g. "ชึ้" -> "ชิ้น", "แพค" -> "แพ็ค", "ขด" -> "ขวด")
  let bestSimilar: UnitOption | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  if (query.length >= 2) {
    for (const unit of units) {
      const looseName = normalizeThaiLoose(unit.name);

      // Same loose form (differs only by Thai tone mark / vowel height / maitaikhu)
      if (looseName === looseQuery) {
        bestSimilar = unit;
        bestScore = 0;
        break;
      }

      // Close edit distance on loose form while sharing initial consonant/character
      const dist = levenshtein(looseQuery, looseName);
      const sharesPrefix =
        looseQuery.length >= 2 &&
        looseName.length >= 2 &&
        looseQuery[0] === looseName[0];

      const maxAllowedDist = looseName.length <= 4 ? 1 : 2;

      if (sharesPrefix && dist <= maxAllowedDist && dist < bestScore) {
        bestScore = dist;
        bestSimilar = unit;
      }
    }
  }

  const combinedMap = new Map<string, UnitOption>();
  if (bestSimilar) {
    combinedMap.set(bestSimilar.name, bestSimilar);
  }
  for (const item of directMatches) {
    combinedMap.set(item.name, item);
  }

  return {
    exactMatch: null,
    similarMatch: bestSimilar,
    filteredUnits: sortUnits(Array.from(combinedMap.values())),
  };
}
