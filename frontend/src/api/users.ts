import { apiClient } from './client';
import type {
  ManagedUser,
  UserRole,
  UsersListResponse,
} from '../types/equipment';

export async function listUsers(): Promise<ManagedUser[]> {
  const response = await apiClient.get<UsersListResponse>('/api/users');
  return response.data.data;
}

export async function updateUserRole(
  id: string,
  role: UserRole,
): Promise<ManagedUser> {
  const response = await apiClient.patch<ManagedUser>(`/api/users/${id}/role`, {
    role,
  });
  return response.data;
}

export async function deleteUser(id: string): Promise<void> {
  await apiClient.delete(`/api/users/${id}`);
}
