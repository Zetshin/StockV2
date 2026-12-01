export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken?: string;
  user?: {
    id?: string | number;
    username: string;
    name?: string;
    role?: string;
  };
  message?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export async function loginUser(credentials: LoginCredentials): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  });

  let data: LoginResponse | null = null;
  try {
    data = (await response.json()) as LoginResponse;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errorMessage =
      data?.message ||
      (response.status === 401
        ? 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง'
        : 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
    throw new Error(errorMessage);
  }

  return data ?? { message: 'เข้าสู่ระบบสำเร็จ' };
}
