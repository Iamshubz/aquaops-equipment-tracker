import { apiClient } from './client';
import type {
  CreateEquipmentPayload,
  Equipment,
  EquipmentListResponse,
  EquipmentQueryParams,
  EquipmentStatus,
  EventsReplayResponse,
  UpdateEquipmentPayload,
} from '../types/equipment';

export async function listEquipment(
  params: EquipmentQueryParams,
): Promise<EquipmentListResponse> {
  const response = await apiClient.get<EquipmentListResponse>(
    '/api/equipment',
    {
      params,
    },
  );
  return response.data;
}

export async function getEquipmentById(id: string): Promise<Equipment> {
  const response = await apiClient.get<Equipment>(`/api/equipment/${id}`);
  return response.data;
}

export async function createEquipment(
  payload: CreateEquipmentPayload,
): Promise<Equipment> {
  const response = await apiClient.post<Equipment>('/api/equipment', payload);
  return response.data;
}

export async function updateEquipment(
  id: string,
  payload: UpdateEquipmentPayload,
): Promise<Equipment> {
  const response = await apiClient.patch<Equipment>(
    `/api/equipment/${id}`,
    payload,
  );
  return response.data;
}

export async function updateEquipmentStatus(
  id: string,
  status: EquipmentStatus,
): Promise<Equipment> {
  const response = await apiClient.patch<Equipment>(
    `/api/equipment/${id}/status`,
    { status },
  );
  return response.data;
}

export async function deleteEquipment(id: string): Promise<void> {
  await apiClient.delete(`/api/equipment/${id}`);
}

export async function fetchMissedEvents(
  after: string,
  limit = 200,
): Promise<EventsReplayResponse> {
  const response = await apiClient.get<EventsReplayResponse>('/api/events', {
    params: { after, limit },
  });
  return response.data;
}
