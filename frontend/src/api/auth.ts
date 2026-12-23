import { apiClient } from './client';
import type { AuthResponse, User } from '../types/equipment';

export async function loginRequest(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/login', {
    email,
    password,
  });
  return response.data;
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/register', {
    name,
    email,
    password,
  });
  return response.data;
}

export async function getCurrentUser(): Promise<User> {
  const response = await apiClient.get<User>('/api/auth/me');
  return response.data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post('/api/auth/logout');
}
