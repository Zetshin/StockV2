export interface ProductNameCandidate {
  id: string;
  name: string;
  subtitle?: string;
  badge?: string;
  source: 'stock' | 'draft';
  isHidden?: boolean;
}

export interface ProductNameSearchMatch {
  exactMatch: ProductNameCandidate | null;
  similarMatch: ProductNameCandidate | null;
  filteredItems: ProductNameCandidate[];
}

/** Exact comparison key: trims, collapses repeated spaces, lowercases */
export function normalizeProductNameExact(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Loose Thai/Latin normalization so common typo variants match closely:
 * - Double Sara E ("เเ") -> Sara Ae ("แ")
 * - Decomposed Sara Am ("ํา") -> composed ("ำ")
 * - Tone marks, maitaikhu, thanthakhat stripped (e.g. "น้ำ" vs "นำ" vs "นำ้", "แพค" vs "แพ็ค")
 * - Upper/lower vowel height typos unified (e.g. "ชึ้" vs "ชิ้น", "ทิชชู" vs "ทิชชู่")
 */
export function normalizeThaiLoose(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\u0E40\u0E40/g, '\u0E41')
    .replace(/\u0E4D\u0E32/g, '\u0E33')
    .replace(/[\u0E47-\u0E4E]/g, '')
    .replace(/[ีึื]/g, 'ิ')
    .replace(/ู/g, 'ุ')
    .replace(/\s+/g, ' ');
}

function compactLoose(loose: string): string {
  return loose.replace(/[\s\-_./()[\]·•,]+/g, '');
}

function extractNumbers(input: string): string[] {
  return input.match(/\d+/g) ?? [];
}

function hasConflictingNumbers(aNums: string[], bNums: string[]): boolean {
  if (aNums.length === 0 || bNums.length === 0) return false;
  return aNums.join(',') !== bNums.join(',');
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

function sortCandidatesDefault(items: ProductNameCandidate[]): ProductNameCandidate[] {
  return [...items].sort((a, b) => {
    if (a.source !== b.source) return a.source === 'draft' ? -1 : 1;
    if (Boolean(a.isHidden) !== Boolean(b.isHidden)) return a.isHidden ? 1 : -1;
    return a.name.localeCompare(b.name, 'th');
  });
}

export function analyzeProductNameQuery(
  candidates: ProductNameCandidate[],
  rawQuery: string,
): ProductNameSearchMatch {
  const query = rawQuery.trim();
  if (!query) {
    return {
      exactMatch: null,
      similarMatch: null,
      filteredItems: sortCandidatesDefault(candidates),
    };
  }

  const exactQuery = normalizeProductNameExact(query);
  const looseQuery = normalizeThaiLoose(query);
  const compactQuery = compactLoose(looseQuery);
  const queryNums = extractNumbers(query);
  const queryTokens = looseQuery.split(' ').filter((token) => token.length >= 2);

  const exactMatch =
    candidates.find((item) => normalizeProductNameExact(item.name) === exactQuery) ??
    null;

  // Compute filtered candidates with relevance ranks
  const rankedMatches: Array<{ item: ProductNameCandidate; rank: number }> = [];

  for (const item of candidates) {
    const exactName = normalizeProductNameExact(item.name);
    const looseName = normalizeThaiLoose(item.name);
    const compactName = compactLoose(looseName);

    if (exactName === exactQuery) {
      rankedMatches.push({ item, rank: 0 });
      continue;
    }

    if (
      exactName.startsWith(exactQuery) ||
      (compactQuery.length >= 2 && compactName.startsWith(compactQuery))
    ) {
      rankedMatches.push({ item, rank: 1 });
      continue;
    }

    if (
      exactName.includes(exactQuery) ||
      (looseQuery.length >= 2 && looseName.includes(looseQuery)) ||
      (compactQuery.length >= 2 && compactName.includes(compactQuery)) ||
      (compactName.length >= 2 &&
        compactQuery.length >= 2 &&
        compactQuery.includes(compactName))
    ) {
      rankedMatches.push({ item, rank: 2 });
      continue;
    }

    if (
      queryTokens.length > 0 &&
      queryTokens.some((token) => looseName.includes(token))
    ) {
      rankedMatches.push({ item, rank: 3 });
    }
  }

  if (exactMatch) {
    rankedMatches.sort(
      (a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, 'th'),
    );
    return {
      exactMatch,
      similarMatch: null,
      filteredItems: rankedMatches.map((entry) => entry.item),
    };
  }

  // Find closest similar product name to warn against duplicates / typos
  let bestMatch: {
    item: ProductNameCandidate;
    tier: number;
    tieScore: number;
  } | null = null;

  const considerSimilar = (
    item: ProductNameCandidate,
    tier: number,
    tieScore: number,
  ) => {
    const adjustedTier = tier + (item.isHidden ? 0.5 : 0);
    if (
      !bestMatch ||
      adjustedTier < bestMatch.tier ||
      (adjustedTier === bestMatch.tier && tieScore < bestMatch.tieScore)
    ) {
      bestMatch = { item, tier: adjustedTier, tieScore };
    }
  };

  if (query.length >= 2) {
    for (const item of candidates) {
      const looseName = normalizeThaiLoose(item.name);
      const compactName = compactLoose(looseName);
      if (!compactName) continue;

      const candNums = extractNumbers(item.name);
      if (hasConflictingNumbers(queryNums, candNums)) {
        continue;
      }

      // Tier 0: identical after Thai loose & whitespace/punctuation normalization
      // e.g. "ทิชชู" vs "ทิชชู่", "น้ำดื่ม600มล" vs "น้ำดื่ม 600 มล.", "เเก้วน้ำ" vs "แก้วน้ำ"
      if (compactName === compactQuery) {
        considerSimilar(item, 0, 0);
        continue;
      }

      if (compactQuery.length < 2) continue;

      // Tier 1: prefix match on compact loose form
      // e.g. "นำดื่ม" -> "น้ำดื่ม 600 มล.", "กระดาษทิชชู่กล่อง" -> "กระดาษทิชชู่"
      if (
        compactName.startsWith(compactQuery) ||
        (compactName.length >= 2 && compactQuery.startsWith(compactName))
      ) {
        considerSimilar(item, 1, Math.abs(compactName.length - compactQuery.length));
        continue;
      }

      // Tier 2: meaningful substring match (>= 3 compact chars)
      // e.g. "ทิชชู่" -> "กระดาษทิชชู่"
      if (
        (compactQuery.length >= 3 && compactName.includes(compactQuery)) ||
        (compactName.length >= 3 && compactQuery.includes(compactName))
      ) {
        considerSimilar(item, 2, Math.abs(compactName.length - compactQuery.length));
        continue;
      }

      // Tier 3: small Levenshtein typo distance on full compact name
      const maxLen = Math.max(compactQuery.length, compactName.length);
      const minLen = Math.min(compactQuery.length, compactName.length);
      const dist = levenshtein(compactQuery, compactName);
      const sharesFirstChar = compactQuery[0] === compactName[0];
      const maxAllowedDist = maxLen <= 4 ? 1 : maxLen <= 9 ? 2 : 3;

      if (
        dist <= maxAllowedDist &&
        (sharesFirstChar || (minLen >= 3 && dist === 1)) &&
        dist / maxLen <= 0.34
      ) {
        considerSimilar(item, 3, dist);
        continue;
      }

      // Tier 4: typo on the leading word (e.g. "กาแฟซ่อง" -> "กาแฟซอง 3in1")
      const firstWord = compactLoose(looseName.split(' ')[0] ?? '');
      if (
        firstWord.length >= 3 &&
        compactQuery.length >= 3 &&
        compactQuery[0] === firstWord[0]
      ) {
        const wordMax = Math.max(compactQuery.length, firstWord.length);
        const wordDist = levenshtein(compactQuery, firstWord);
        const wordAllowed = wordMax <= 5 ? 1 : 2;
        if (wordDist <= wordAllowed && wordDist / wordMax <= 0.34) {
          considerSimilar(item, 4, wordDist);
          continue;
        }
      }

      // Tier 5: 1-char typo in leading Thai compound prefix without spaces
      // e.g. "ปากา" -> "ปากกาไวท์บอร์ด", "นำดม" -> "น้ำดื่ม 600 มล."
      if (
        compactQuery.length >= 4 &&
        compactName.length > compactQuery.length &&
        compactQuery[0] === compactName[0] &&
        compactQuery[1] === compactName[1]
      ) {
        const prefixSame = compactName.slice(0, compactQuery.length);
        const prefixPlusOne = compactName.slice(0, compactQuery.length + 1);
        const prefixDist = Math.min(
          levenshtein(compactQuery, prefixSame),
          levenshtein(compactQuery, prefixPlusOne),
        );
        if (prefixDist === 1) {
          considerSimilar(item, 5, Math.abs(compactName.length - compactQuery.length));
        }
      }
    }
  }

  const bestSimilar = (
    bestMatch as {
      item: ProductNameCandidate;
      tier: number;
      tieScore: number;
    } | null
  )?.item ?? null;

  // Merge bestSimilar into filteredItems at the top (matching UnitCombobox behavior)
  rankedMatches.sort(
    (a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, 'th'),
  );

  const combinedMap = new Map<string, ProductNameCandidate>();
  if (bestSimilar) {
    combinedMap.set(bestSimilar.id, bestSimilar);
  }
  for (const entry of rankedMatches) {
    if (!combinedMap.has(entry.item.id)) {
      combinedMap.set(entry.item.id, entry.item);
    }
  }

  return {
    exactMatch: null,
    similarMatch: bestSimilar,
    filteredItems: Array.from(combinedMap.values()),
  };
}
