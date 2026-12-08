import { INITIAL_MOCK_REQUESTS } from '../data/mockRequests';
import type { AuthUser } from '../types/auth';
import type { NewProductRequestValues, ProductRequest } from '../types/request';

const STORAGE_KEY = 'siamit_stock_requests_v2';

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
  const day = date.getDate();
  const month = THAI_SHORT_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hours}:${minutes} น.`;
}

export function loadRequests(): ProductRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_MOCK_REQUESTS));
      return INITIAL_MOCK_REQUESTS;
    }
    const parsed = JSON.parse(raw) as ProductRequest[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback to initial mock data
  }
  return INITIAL_MOCK_REQUESTS;
}

export function saveRequests(requests: ProductRequest[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  } catch {
    // Ignore storage quota errors
  }
}

export function isRequestOwnedByUser(
  request: ProductRequest,
  user: AuthUser | null,
): boolean {
  if (!user) return false;

  if (request.requesterId !== undefined && user.id !== undefined) {
    return String(request.requesterId) === String(user.id);
  }

  if (request.requesterUsername && user.username) {
    return (
      request.requesterUsername.trim().toLowerCase() ===
      user.username.trim().toLowerCase()
    );
  }

  const reqName = request.requesterName.trim().toLowerCase();
  const userDisplay = user.name?.trim().toLowerCase();
  const userHandle = user.username?.trim().toLowerCase();

  return Boolean(
    reqName &&
      ((userDisplay && reqName === userDisplay) ||
        (userHandle && reqName === userHandle)),
  );
}

export function createProductRequest(
  existing: ProductRequest[],
  requesterName: string,
  values: NewProductRequestValues,
): ProductRequest[] {
  const nextRequest: ProductRequest = {
    id: `req-${Date.now()}`,
    requesterId: values.requesterId,
    requesterUsername: values.requesterUsername?.trim() || undefined,
    requesterName: requesterName.trim() || 'Donut',
    department: values.department?.trim() || 'พนักงาน',
    productName: values.productName.trim(),
    category: values.category,
    quantity: Math.max(1, Math.floor(values.quantity)),
    unit: values.unit.trim() || 'ชิ้น',
    reason: values.reason?.trim() || undefined,
    extraNote: values.extraNote?.trim() || undefined,
    status: 'pending',
    createdAtLabel: formatThaiTimestamp(new Date()),
  };

  const next = [nextRequest, ...existing];
  saveRequests(next);
  return next;
}

export function cancelProductRequest(
  existing: ProductRequest[],
  requestId: string,
): ProductRequest[] {
  const next = existing.filter((item) => item.id !== requestId);
  saveRequests(next);
  return next;
}

export function approveProductRequest(
  existing: ProductRequest[],
  requestId: string,
  reviewerName: string,
  comment?: string,
): ProductRequest[] {
  const nowLabel = formatThaiTimestamp(new Date());
  const finalComment =
    comment?.trim() || 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ';

  const next = existing.map((item) =>
    item.id === requestId
      ? {
          ...item,
          status: 'approved' as const,
          reviewedBy: reviewerName.trim() || 'Admin',
          adminComment: finalComment,
          approvedStatusText: 'อนุมัติแล้ว · รอจัดซื้อ',
          rejectReason: undefined,
          updatedAtLabel: nowLabel,
        }
      : item,
  );
  saveRequests(next);
  return next;
}

export function rejectProductRequest(
  existing: ProductRequest[],
  requestId: string,
  reviewerName: string,
  rejectReason: string,
): ProductRequest[] {
  const nowLabel = formatThaiTimestamp(new Date());
  const next = existing.map((item) =>
    item.id === requestId
      ? {
          ...item,
          status: 'rejected' as const,
          reviewedBy: reviewerName.trim() || 'Admin',
          rejectReason: rejectReason.trim() || 'ไม่อนุมัติคำขอ',
          adminComment: undefined,
          approvedStatusText: undefined,
          updatedAtLabel: nowLabel,
        }
      : item,
  );
  saveRequests(next);
  return next;
}
