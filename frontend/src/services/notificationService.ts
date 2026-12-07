import { apiRequest } from './apiClient';
import { formatThaiTimestamp } from './requestService';

export type BackendNotificationType =
  | 'REQUEST_SUBMITTED'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK';

export interface BackendNotificationDto {
  id: string;
  recipient_id: string;
  type: BackendNotificationType;
  title: string;
  message: string;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  type: BackendNotificationType;
  title: string;
  message: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
  createdAtLabel: string;
}

export type NotificationBadgeTone =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'low'
  | 'out';

export function getNotificationBadge(type: BackendNotificationType): {
  label: string;
  tone: NotificationBadgeTone;
} {
  switch (type) {
    case 'REQUEST_SUBMITTED':
      return { label: 'คำขอใหม่', tone: 'pending' };
    case 'REQUEST_APPROVED':
      return { label: 'อนุมัติแล้ว', tone: 'approved' };
    case 'REQUEST_REJECTED':
      return { label: 'ไม่อนุมัติ', tone: 'rejected' };
    case 'LOW_STOCK':
      return { label: 'ใกล้หมด', tone: 'low' };
    case 'OUT_OF_STOCK':
      return { label: 'หมด', tone: 'out' };
    default:
      return { label: 'แจ้งเตือน', tone: 'pending' };
  }
}

export function mapBackendNotification(
  dto: BackendNotificationDto,
): AppNotification {
  return {
    id: dto.id,
    recipientId: dto.recipient_id,
    type: dto.type,
    title: dto.title,
    message: dto.message,
    referenceId: dto.reference_id,
    isRead: Boolean(dto.is_read),
    createdAt: dto.created_at,
    createdAtLabel: formatThaiTimestamp(new Date(dto.created_at)),
  };
}

export async function fetchNotifications(
  signal?: AbortSignal,
): Promise<AppNotification[]> {
  const rows = await apiRequest<BackendNotificationDto[]>('/notifications', {
    signal,
  });
  return (Array.isArray(rows) ? rows : []).map(mapBackendNotification);
}

export async function markNotificationReadApi(
  id: string,
): Promise<AppNotification> {
  const updated = await apiRequest<BackendNotificationDto>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
  );
  return mapBackendNotification(updated);
}

export async function markAllNotificationsReadApi(): Promise<{
  updated: number;
}> {
  return apiRequest<{ updated: number }>('/notifications/read-all', {
    method: 'PATCH',
  });
}
