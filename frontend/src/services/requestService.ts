import { CATEGORY_LABELS, type ProductCategory } from '../types/product';
import type { NewProductRequestValues, ProductRequest, RequestStatus } from '../types/request';
import { apiRequest } from './apiClient';
import { mapApiCategoryToFrontend } from './productService';

export type BackendRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PURCHASED';

export interface BackendProductRequestItemDto {
  id: string;
  request_id: string;
  item_name: string;
  quantity: number;
  unit: string;
  item_detail: string | null;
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

function parseCategoryFromDetail(detail: string | null | undefined): ProductCategory | undefined {
  const clean = (detail ?? '').trim();
  if (!clean) return undefined;
  const match = clean.match(/^หมวดหมู่:\s*(.+)$/);
  const candidate = match ? match[1].trim() : clean;
  const { category } = mapApiCategoryToFrontend(candidate);
  return category === 'uncategorized' ? undefined : category;
}

function mapBackendRequest(dto: BackendProductRequestDto): ProductRequest | null {
  if (dto.status === 'CANCELLED') {
    return null;
  }

  const firstItem = dto.items?.[0];
  const extraItemsCount = Math.max(0, (dto.items?.length ?? 0) - 1);
  const productName = firstItem
    ? extraItemsCount > 0
      ? `${firstItem.item_name} (+อีก ${extraItemsCount} รายการ)`
      : firstItem.item_name
    : dto.reason;

  const quantity = firstItem ? Number(firstItem.quantity ?? 1) : 1;
  const unit = firstItem?.unit?.trim() || 'ชิ้น';
  const category = parseCategoryFromDetail(firstItem?.item_detail);

  let status: RequestStatus = 'pending';
  let adminComment: string | undefined;
  let approvedStatusText: string | undefined;
  let rejectReason: string | undefined;

  if (dto.status === 'APPROVED') {
    status = 'approved';
    adminComment = dto.admin_note?.trim() || 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ';
    approvedStatusText = 'อนุมัติแล้ว · รอจัดซื้อ';
  } else if (dto.status === 'PURCHASED') {
    status = 'approved';
    adminComment = dto.admin_note?.trim() || 'จัดซื้อสินค้าเรียบร้อยแล้ว';
    approvedStatusText = 'จัดซื้อแล้ว';
  } else if (dto.status === 'REJECTED') {
    status = 'rejected';
    rejectReason = dto.admin_note?.trim() || 'ไม่อนุมัติคำขอ';
  }

  const extraItemsNote =
    extraItemsCount > 0
      ? dto.items
          .slice(1)
          .map((item) => `• ${item.item_name} (${item.quantity} ${item.unit})`)
          .join('\n')
      : undefined;

  const cleanReason = dto.reason?.trim() || undefined;
  const rawNote = dto.note?.trim();
  const distinctNote =
    rawNote && rawNote !== cleanReason ? rawNote : undefined;
  const combinedExtraNote =
    [distinctNote, extraItemsNote].filter(Boolean).join('\n') || undefined;

  return {
    id: dto.id,
    requesterName: dto.requester_name || 'พนักงาน',
    productName,
    category,
    quantity,
    unit,
    reason: cleanReason,
    extraNote: combinedExtraNote,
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
  const categoryDetail =
    values.category && values.category !== 'uncategorized'
      ? `หมวดหมู่: ${CATEGORY_LABELS[values.category]}`
      : null;

  const created = await apiRequest<BackendProductRequestDto>('/product-requests', {
    method: 'POST',
    body: {
      reason: cleanReason.slice(0, 150),
      note: cleanNote,
      items: [
        {
          item_name: values.productName.trim(),
          quantity: Math.max(1, Number(values.quantity) || 1),
          unit: values.unit.trim() || 'ชิ้น',
          item_detail: categoryDetail,
        },
      ],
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
): Promise<ProductRequest> {
  const updated = await apiRequest<BackendProductRequestDto>(
    `/product-requests/${encodeURIComponent(requestId)}/review`,
    {
      method: 'PATCH',
      body: {
        status: 'APPROVED',
        admin_note: comment?.trim() || null,
      },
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
