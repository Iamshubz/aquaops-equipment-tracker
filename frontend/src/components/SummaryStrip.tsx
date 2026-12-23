import type {
  EquipmentStatus,
  EquipmentSummaryCounts,
} from '../types/equipment';

interface SummaryStripProps {
  summary: EquipmentSummaryCounts;
  activeStatus: EquipmentStatus | 'ALL';
  onSelectStatus: (status: EquipmentStatus | 'ALL') => void;
}

export function SummaryStrip({
  summary,
  activeStatus,
  onSelectStatus,
}: SummaryStripProps) {
  const items: Array<{
    key: EquipmentStatus | 'ALL';
    label: string;
    mobileLabel: string;
    count: number;
    dotColor: string;
    activeClass: string;
  }> = [
    {
      key: 'ALL',
      label: 'Total',
      mobileLabel: 'Total',
      count: summary.total,
      dotColor: 'bg-primary',
      activeClass: 'border-primary bg-surface-subtle text-ink shadow-xs',
    },
    {
      key: 'AVAILABLE',
      label: 'Available',
      mobileLabel: 'Available',
      count: summary.available,
      dotColor: 'bg-available',
      activeClass: 'border-emerald-300 bg-available-bg/70 text-available-ink',
    },
    {
      key: 'IN_USE',
      label: 'In Use',
      mobileLabel: 'In Use',
      count: summary.inUse,
      dotColor: 'bg-in-use',
      activeClass: 'border-blue-300 bg-in-use-bg/70 text-in-use-ink',
    },
    {
      key: 'MAINTENANCE',
      label: 'Maintenance',
      mobileLabel: 'Maint.',
      count: summary.maintenance,
      dotColor: 'bg-maintenance',
      activeClass: 'border-amber-300 bg-maintenance-bg/70 text-maintenance-ink',
    },
  ];

  return (
    <div
      role="group"
      aria-label="Filter equipment by status"
      className="grid grid-cols-2 gap-2 sm:inline-flex sm:flex-wrap sm:items-center sm:gap-1 sm:rounded-xl sm:border sm:border-line sm:bg-surface sm:p-1.5 sm:shadow-[0_1px_2px_rgba(16,42,58,0.04)]"
    >
      {items.map((item, idx) => {
        const isActive = activeStatus === item.key;
        return (
          <div key={item.key} className="flex items-center">
            {idx > 0 ? (
              <span
                className="mx-1 hidden h-4 w-px bg-line sm:inline-block"
                aria-hidden="true"
              />
            ) : null}
            <button
              type="button"
              onClick={() => onSelectStatus(item.key)}
              aria-pressed={isActive}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 sm:w-auto sm:justify-start sm:py-1.5 ${
                isActive
                  ? item.activeClass
                  : 'border-line bg-surface text-ink-muted hover:bg-surface-hover hover:text-ink sm:border-transparent sm:bg-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${item.dotColor}`}
                  aria-hidden="true"
                />
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>
              <span className="tabular-nums font-semibold text-ink">
                {item.count}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
