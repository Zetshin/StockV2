import { CATEGORY_LABELS, type ProductCategory } from '../types/product';
import type {
  NewProductRequestValues,
  ProductRequest,
  ProductRequestItemDecisionInput,
  ProductRequestLineItem,
  RequestItemStatus,
  RequestStatus,
} from '../types/request';
import { apiRequest } from './apiClient';
import { mapApiCategoryToFrontend } from './productService';

export type BackendRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PURCHASED';

export type BackendRequestItemStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BackendProductRequestItemDto {
  id: string;
  request_id: string;
  item_name: string;
  quantity: number;
  unit: string;
  item_detail: string | null;
  status?: BackendRequestItemStatus;
  review_note?: string | null;
}

export interface BackendProductRequestDto {
  id: string;
  requester_id: string | null;
  requester_name: string;
  reason: string;
  note: string | null;
  status: BackendRequestStatus;
  reviewed_by: string | null;
  reviewer_name: string | null;
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  items: BackendProductRequestItemDto[];
}

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatThaiTimestamp(date: Date): string {
  if (Number.isNaN(date.getTime())) return '-';
  const day = date.getDate();
  const month = THAI_SHORT_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hours}:${minutes} น.`;
}

function parseItemDetail(detail: string | null | undefined): {
  category?: ProductCategory;
  isExistingProduct: boolean;
} {
  const clean = (detail ?? '').trim();
  if (!clean) return { isExistingProduct: false };

  const isExistingProduct = clean.includes('สินค้าเดิม');
  const catMatch = clean.match(/หมวดหมู่:\s*([^·]+)/);
  const candidate = catMatch ? catMatch[1].trim() : clean.split('·')[0].trim();
  const { category } = mapApiCategoryToFrontend(candidate);
  return {
    category: category === 'uncategorized' ? undefined : category,
    isExistingProduct,
  };
}

function mapItemStatus(
  itemStatus: BackendRequestItemStatus | undefined,
  parentStatus: BackendRequestStatus,
): RequestItemStatus {
  if (itemStatus === 'APPROVED') return 'approved';
  if (itemStatus === 'REJECTED') return 'rejected';
  if (itemStatus === 'PENDING') return 'pending';
  if (parentStatus === 'APPROVED' || parentStatus === 'PURCHASED') {
    return 'approved';
  }
  if (parentStatus === 'REJECTED') {
    return 'rejected';
  }
  return 'pending';
}

function mapBackendRequest(dto: BackendProductRequestDto): ProductRequest | null {
  if (dto.status === 'CANCELLED') {
    return null;
  }

  const mappedItems: ProductRequestLineItem[] = (dto.items ?? []).map((item) => {
    const { category, isExistingProduct } = parseItemDetail(item.item_detail);
    return {
      id: item.id,
      productName: item.item_name,
      quantity: Number(item.quantity ?? 1),
      unit: item.unit?.trim() || 'ชิ้น',
      category,
      isExistingProduct,
      itemDetail: item.item_detail?.trim() || undefined,
      status: mapItemStatus(item.status, dto.status),
      reviewNote: item.review_note?.trim() || undefined,
    };
  });

  const firstItem = mappedItems[0];
  const extraItemsCount = Math.max(0, mappedItems.length - 1);
  const productName = firstItem
    ? extraItemsCount > 0
      ? `${firstItem.productName} (+อีก ${extraItemsCount} รายการ)`
      : firstItem.productName
    : dto.reason;

  const quantity = firstItem ? firstItem.quantity : 1;
  const unit = firstItem?.unit || 'ชิ้น';
  const category = firstItem?.category;

  let status: RequestStatus = 'pending';
  let adminComment: string | undefined;
  let approvedStatusText: string | undefined;
  let rejectReason: string | undefined;

  const cleanReason = dto.reason?.trim() || undefined;
  const rawNote = dto.note?.trim();
  const distinctNote =
    rawNote && rawNote !== cleanReason ? rawNote : undefined;

  const fallbackItems: ProductRequestLineItem[] =
    mappedItems.length > 0
      ? mappedItems
      : [
          {
            id: `${dto.id}-item-0`,
            productName,
            quantity,
            unit,
            category,
            status: mapItemStatus(undefined, dto.status),
          },
        ];

  const approvedItemCount = fallbackItems.filter(
    (item) => item.status === 'approved',
  ).length;
  const rejectedItemCount = fallbackItems.filter(
    (item) => item.status === 'rejected',
  ).length;

  if (dto.status === 'APPROVED') {
    status = 'approved';
  } else if (dto.status === 'PURCHASED') {
    status = 'approved';
  } else if (dto.status === 'REJECTED') {
    status = 'rejected';
    rejectReason = dto.admin_note?.trim() || 'ไม่อนุมัติคำขอ';
  }

  const isPartiallyApproved =
    status === 'approved' && approvedItemCount > 0 && rejectedItemCount > 0;

  if (dto.status === 'APPROVED') {
    adminComment =
      dto.admin_note?.trim() ||
      (isPartiallyApproved
        ? `อนุมัติ ${approvedItemCount}/${fallbackItems.length} รายการ · รอจัดซื้อ`
        : 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ');
    approvedStatusText = isPartiallyApproved
      ? `อนุมัติ ${approvedItemCount}/${fallbackItems.length} รายการ · รอจัดซื้อ`
      : 'อนุมัติแล้ว · รอจัดซื้อ';
  } else if (dto.status === 'PURCHASED') {
    adminComment =
      dto.admin_note?.trim() ||
      (isPartiallyApproved
        ? `จัดซื้อรายการที่อนุมัติแล้ว (${approvedItemCount}/${fallbackItems.length} รายการ)`
        : 'จัดซื้อสินค้าเรียบร้อยแล้ว');
    approvedStatusText = isPartiallyApproved
      ? `จัดซื้อแล้ว (${approvedItemCount}/${fallbackItems.length} รายการ)`
      : 'จัดซื้อแล้ว';
  }

  return {
    id: dto.id,
    requesterName: dto.requester_name || 'พนักงาน',
    productName,
    category,
    quantity,
    unit,
    items: fallbackItems,
    approvedItemCount,
    rejectedItemCount,
    isPartiallyApproved,
    reason: cleanReason,
    extraNote: distinctNote,
    status,
    reviewedBy: dto.reviewer_name?.trim() || undefined,
    adminComment,
    approvedStatusText,
    isPurchased: dto.status === 'PURCHASED',
    rejectReason,
    createdAtLabel: formatThaiTimestamp(new Date(dto.created_at)),
    updatedAtLabel: dto.reviewed_at
      ? formatThaiTimestamp(new Date(dto.reviewed_at))
      : dto.updated_at && dto.updated_at !== dto.created_at
        ? formatThaiTimestamp(new Date(dto.updated_at))
        : undefined,
  };
}

function mapList(dtos: BackendProductRequestDto[]): ProductRequest[] {
  return (Array.isArray(dtos) ? dtos : [])
    .map(mapBackendRequest)
    .filter((item): item is ProductRequest => item !== null);
}

export async function fetchAllRequests(signal?: AbortSignal): Promise<ProductRequest[]> {
  const rows = await apiRequest<BackendProductRequestDto[]>('/product-requests', { signal });
  return mapList(rows);
}

export async function fetchMyRequests(signal?: AbortSignal): Promise<ProductRequest[]> {
  const rows = await apiRequest<BackendProductRequestDto[]>('/product-requests/mine', { signal });
  return mapList(rows);
}

export async function fetchApprovedRequests(signal?: AbortSignal): Promise<ProductRequest[]> {
  const rows = await apiRequest<BackendProductRequestDto[]>('/product-requests/approved', {
    signal,
  });
  return mapList(rows);
}

export async function createProductRequestApi(
  values: NewProductRequestValues,
): Promise<ProductRequest> {
  const rawNote = values.extraNote?.trim() || null;
  const cleanReason =
    values.reason?.trim() ||
    (rawNote ? rawNote.slice(0, 150) : 'ขอเพิ่มรายการสินค้าเข้าคลัง');
  const cleanNote = rawNote && rawNote !== cleanReason ? rawNote : null;

  const sourceItems =
    values.items && values.items.length > 0
      ? values.items
      : [
          {
            productName: values.productName ?? '',
            category: values.category,
            quantity: values.quantity ?? 1,
            unit: values.unit ?? 'ชิ้น',
            isExistingProduct: false,
          },
        ];

  const payloadItems = sourceItems.map((line) => {
    const detailParts: string[] = [];
    if (line.category && line.category !== 'uncategorized') {
      detailParts.push(`หมวดหมู่: ${CATEGORY_LABELS[line.category]}`);
    }
    if (line.isExistingProduct) {
      detailParts.push('สินค้าเดิม');
    }
    return {
      item_name: line.productName.trim(),
      quantity: Math.max(1, Number(line.quantity) || 1),
      unit: line.unit.trim() || 'ชิ้น',
      item_detail: detailParts.length > 0 ? detailParts.join(' · ') : null,
    };
  });

  const created = await apiRequest<BackendProductRequestDto>('/product-requests', {
    method: 'POST',
    body: {
      reason: cleanReason.slice(0, 150),
      note: cleanNote,
      items: payloadItems,
    },
  });

  const mapped = mapBackendRequest(created);
  if (!mapped) {
    throw new Error('ไม่สามารถแปลงข้อมูลคำขอสินค้าได้');
  }
  return mapped;
}

export async function cancelProductRequestApi(requestId: string): Promise<void> {
  await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/cancel`,
    { method: 'PATCH' },
  );
}

export async function approveProductRequestApi(
  requestId: string,
  comment?: string,
  itemDecisions?: ProductRequestItemDecisionInput[],
): Promise<ProductRequest> {
  const body: {
    status: 'APPROVED';
    admin_note: string | null;
    item_decisions?: ProductRequestItemDecisionInput[];
  } = {
    status: 'APPROVED',
    admin_note: comment?.trim() || null,
  };
  if (itemDecisions && itemDecisions.length > 0) {
    body.item_decisions = itemDecisions;
  }

  const updated = await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/review`,
    {
      method: 'PATCH',
      body,
    },
  );
  const mapped = mapBackendRequest(updated);
  if (!mapped) {
    throw new Error('ไม่สามารถแปลงข้อมูลคำขอสินค้าได้');
  }
  return mapped;
}

export async function rejectProductRequestApi(
  requestId: string,
  rejectReason: string,
): Promise<ProductRequest> {
  const updated = await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/review`,
    {
      method: 'PATCH',
      body: {
        status: 'REJECTED',
        admin_note: rejectReason.trim() || 'ไม่อนุมัติคำขอ',
      },
    },
  );
  const mapped = mapBackendRequest(updated);
  if (!mapped) {
    throw new Error('ไม่สามารถแปลงข้อมูลคำขอสินค้าได้');
  }
  return mapped;
}

export async function updateProductRequestItemsApi(
  requestId: string,
  items: ProductRequestLineItem[],
): Promise<ProductRequest> {
  const payloadItems = items.map((line) => {
    let itemDetail = line.itemDetail?.trim() || null;
    if (!itemDetail) {
      const detailParts: string[] = [];
      if (line.category && line.category !== 'uncategorized') {
        detailParts.push(`หมวดหมู่: ${CATEGORY_LABELS[line.category]}`);
      }
      if (line.isExistingProduct) {
        detailParts.push('สินค้าเดิม');
      }
      itemDetail = detailParts.length > 0 ? detailParts.join(' · ') : null;
    }
    return {
      item_name: line.productName.trim(),
      quantity: Math.max(1, Number(line.quantity) || 1),
      unit: line.unit.trim() || 'ชิ้น',
      item_detail: itemDetail,
    };
  });

  const updated = await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/items`,
    {
      method: 'PATCH',
      body: {
        items: payloadItems,
      },
    },
  );
  const mapped = mapBackendRequest(updated);
  if (!mapped) {
    throw new Error('ไม่สามารถแปลงข้อมูลคำขอสินค้าได้');
  }
  return mapped;
}

export async function markProductRequestPurchasedApi(
  requestId: string,
  comment?: string,
): Promise<ProductRequest> {
  const updated = await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/purchase`,
    {
      method: 'PATCH',
      body: {
        admin_note: comment?.trim() || 'จัดซื้อสินค้าเรียบร้อยแล้ว',
      },
    },
  );
  const mapped = mapBackendRequest(updated);
  if (!mapped) {
    throw new Error('ไม่สามารถแปลงข้อมูลคำขอสินค้าได้');
  }
  return mapped;
}
