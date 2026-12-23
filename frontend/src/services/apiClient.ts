export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');
export const TOKEN_STORAGE_KEY = 'accessToken';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface UnauthorizedInfo {
  message?: string;
  code?: string;
}

type UnauthorizedListener = (info?: UnauthorizedInfo) => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function registerUnauthorizedHandler(listener: UnauthorizedListener | null): void {
  unauthorizedListener = listener;
}

export function getAccessToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setAccessToken(token: string | null | undefined): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    // Remove any legacy shared token so tabs never collide across accounts
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota or private mode errors
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  skipAuth?: boolean;
  skipUnauthorizedRedirect?: boolean;
  tokenOverride?: string;
  signal?: AbortSignal;
}

function extractErrorCode(payload: unknown): string | undefined {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.errorCode === 'string' && record.errorCode.trim()) {
      return record.errorCode.trim();
    }
    if (typeof record.code === 'string' && record.code.trim()) {
      return record.code.trim();
    }
  }
  return undefined;
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.message)) {
      const joined = record.message
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .join(', ');
      if (joined) return joined;
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      const trimmed = record.message.trim();
      if (status === 401 && trimmed.toLowerCase() === 'unauthorized') {
        return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
      }
      return trimmed;
    }
    if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail.trim();
    }
  }

  if (status === 401) return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  if (status === 403) return 'คุณไม่มีสิทธิ์ดำเนินการนี้';
  if (status === 404) return 'ไม่พบข้อมูลที่ร้องขอ';
  return `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (HTTP ${status})`;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    skipAuth = false,
    skipUnauthorizedRedirect = false,
    tokenOverride,
    signal,
  } = options;

  const headers: Record<string, string> = {};
  const requestToken = !skipAuth ? (tokenOverride ?? getAccessToken()) : '';
  if (requestToken) {
    headers.Authorization = `Bearer ${requestToken}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบว่าเปิด Backend แล้ว', 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    const errorMessage = extractErrorMessage(payload, response.status);
    const errorCode = extractErrorCode(payload);
    if (
      response.status === 401 &&
      !skipAuth &&
      !skipUnauthorizedRedirect &&
      (!requestToken || getAccessToken() === requestToken)
    ) {
      unauthorizedListener?.({ message: errorMessage, code: errorCode });
    }
    throw new ApiError(errorMessage, response.status, errorCode);
  }

  return payload as T;
}
