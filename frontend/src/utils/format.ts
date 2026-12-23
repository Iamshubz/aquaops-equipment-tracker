import type { EquipmentStatus } from '../types/equipment';

export const STATUS_OPTIONS: Array<{
  value: EquipmentStatus;
  label: string;
  badgeText: string;
  description: string;
}> = [
  {
    value: 'AVAILABLE',
    label: 'Available',
    badgeText: 'Ready',
    description: 'Ready for mission deployment',
  },
  {
    value: 'IN_USE',
    label: 'In Use',
    badgeText: 'Deployed',
    description: 'Currently assigned to active operations',
  },
  {
    value: 'MAINTENANCE',
    label: 'Maintenance',
    badgeText: 'Service',
    description: 'Under inspection, calibration, or repair',
  },
];

export const DEFAULT_EQUIPMENT_TYPES = [
  'Underwater Vehicle',
  'Camera',
  'Sonar',
  'Power System',
  'Propulsion',
  'Sensor',
  'Controller',
  'Lighting',
  'Tether System',
  'Communication',
  'Navigation',
];

export function formatStatusLabel(status: EquipmentStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Available';
    case 'IN_USE':
      return 'In Use';
    case 'MAINTENANCE':
      return 'Maintenance';
  }
}

export function formatRelativeTime(
  isoString: string,
  nowMs = Date.now(),
): string {
  const targetMs = Date.parse(isoString);
  if (Number.isNaN(targetMs)) return '—';
  const diffSeconds = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
  if (diffSeconds < 10) return 'Just now';
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(targetMs));
}

export function formatAbsoluteTime(isoString: string): string {
  const targetMs = Date.parse(isoString);
  if (Number.isNaN(targetMs)) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(targetMs));
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OP';
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}
