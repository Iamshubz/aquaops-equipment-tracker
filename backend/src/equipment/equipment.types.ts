export type EquipmentStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE';

export type EquipmentEventType =
  | 'equipment:created'
  | 'equipment:updated'
  | 'equipment:statusChanged'
  | 'equipment:deleted';

export interface EquipmentUserSummary {
  id: string;
  name: string;
}

export interface EquipmentRecord {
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
  data: EquipmentRecord[];
  page: number;
  limit: number;
  total: number;
  summary: EquipmentSummaryCounts;
  types: string[];
  latestEventId: string;
}

export interface EquipmentEventPayload {
  equipment?: EquipmentRecord;
  id?: string;
  equipmentCode?: string;
  name?: string;
  actor?: EquipmentUserSummary | null;
  previousStatus?: EquipmentStatus;
}

export interface EquipmentEventMessage {
  id: string;
  type: EquipmentEventType;
  equipmentId: string;
  occurredAt: string;
  payload: EquipmentEventPayload;
}
