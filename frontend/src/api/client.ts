import axios, { AxiosError } from 'axios';
import type { ApiErrorBody } from '../types/equipment';
import { getStoredToken } from '../utils/storage';

const rawBaseUrl = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.trim();

export const apiClient = axios.create({
  baseURL: rawBaseUrl || '',
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? '';
    const isLoginRequest = requestUrl.includes('/api/auth/login');
    if (status === 401 && !isLoginRequest && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  },
);

export function extractApiError(
  error: unknown,
  fallback = 'An unexpected error occurred.',
): { code: string; message: string; status?: number; details?: unknown } {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const status = error.response?.status;
    const body = error.response?.data?.error;
    if (body?.message) {
      return {
        code: body.code || 'API_ERROR',
        message: body.message,
        status,
        details: body.details,
      };
    }
    if (error.code === 'ECONNABORTED') {
      return {
        code: 'TIMEOUT',
        message: 'The request timed out. Please try again.',
      };
    }
    if (!error.response) {
      return {
        code: 'NETWORK_ERROR',
        message:
          'Unable to reach the AquaOps operations API. Check your connection and retry.',
      };
    }
  }
  return { code: 'UNKNOWN_ERROR', message: fallback };
}
