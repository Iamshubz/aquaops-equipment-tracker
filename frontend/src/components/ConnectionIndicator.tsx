import type { ConnectionState } from '../types/equipment';

const STATE_CONFIG: Record<
  ConnectionState,
  { label: string; dotClass: string; pillClass: string; title: string }
> = {
  live: {
    label: 'Live',
    dotClass: 'bg-available',
    pillClass: 'border-emerald-200 bg-emerald-50/70 text-available-ink',
    title: 'Real-time WebSocket connected and synchronized',
  },
  reconnecting: {
    label: 'Reconnecting',
    dotClass: 'bg-maintenance animate-pulse',
    pillClass: 'border-amber-200 bg-amber-50 text-maintenance-ink',
    title: 'Connection interrupted — attempting to reconnect and resync',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-danger',
    pillClass: 'border-red-200 bg-red-50 text-danger-ink',
    title: 'Real-time updates unavailable — displayed data may be outdated',
  },
};

export function ConnectionIndicator({ state }: { state: ConnectionState }) {
  const config = STATE_CONFIG[state];
  return (
    <span
      title={config.title}
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${config.pillClass}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${config.dotClass}`}
        aria-hidden="true"
      />
      {config.label}
    </span>
  );
}
