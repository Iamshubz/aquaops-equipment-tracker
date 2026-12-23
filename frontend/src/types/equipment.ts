export type UserRole = 'ADMIN' | 'USER';

export type EquipmentStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE';

export type ConnectionState = 'live' | 'reconnecting' | 'offline';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface ManagedUser extends User {
  createdAt: string;
  updatedAt: string;
  updatedEquipmentCount: number;
}

export interface UsersListResponse {
  data: ManagedUser[];
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: User;
}

export interface EquipmentUserSummary {
  id: string;
  name: string;
}

export interface Equipment {
  id: string;
  equipmentCode: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  updatedById: string | null;
  updatedBy: EquipmentUserSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentSummaryCounts {
  total: number;
  available: number;
  inUse: number;
  maintenance: number;
}

export interface EquipmentListResponse {
  data: Equipment[];
  page: number;
  limit: number;
  total: number;
  summary: EquipmentSummaryCounts;
  types: string[];
  latestEventId: string;
}

export interface EquipmentQueryParams {
  q?: string;
  type?: string;
  status?: EquipmentStatus;
  sortBy?: 'updatedAt' | 'name' | 'equipmentCode';
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CreateEquipmentPayload {
  name: string;
  type: string;
  status: EquipmentStatus;
}

export interface UpdateEquipmentPayload {
  name?: string;
  type?: string;
  status?: EquipmentStatus;
  expectedUpdatedAt?: string;
}

export type EquipmentEventType =
  | 'equipment:created'
  | 'equipment:updated'
  | 'equipment:statusChanged'
  | 'equipment:deleted';

export interface EquipmentEventMessage {
  id: string;
  type: EquipmentEventType;
  equipmentId: string;
  occurredAt: string;
  payload: {
    equipment?: Equipment;
    id?: string;
    equipmentCode?: string;
    name?: string;
    actor?: EquipmentUserSummary | null;
    previousStatus?: EquipmentStatus;
  };
}

export interface EventsReplayResponse {
  data: EquipmentEventMessage[];
  nextCursor: string;
  hasMore: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ToastItem {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}
