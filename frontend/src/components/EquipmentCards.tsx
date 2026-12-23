import { Pencil, Trash2 } from 'lucide-react';
import type { Equipment, EquipmentStatus } from '../types/equipment';
import { formatAbsoluteTime, formatRelativeTime } from '../utils/format';
import { EquipmentIcon } from './EquipmentIcon';
import { StatusSelect } from './StatusSelect';

interface EquipmentCardsProps {
  items: Equipment[];
  highlightedIds: Record<string, string>;
  updatingStatusIds: Set<string>;
  nowMs: number;
  variant: 'mobile' | 'grid';
  canDelete: boolean;
  onStatusChange: (item: Equipment, nextStatus: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
}

export function EquipmentCards({
  items,
  highlightedIds,
  updatingStatusIds,
  nowMs,
  variant,
  canDelete,
  onStatusChange,
  onEdit,
  onDelete,
}: EquipmentCardsProps) {
  const containerClass =
    variant === 'grid'
      ? 'grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3'
      : 'divide-y divide-line';

  return (
    <div className={containerClass}>
      {items.map((item) => {
        const isHighlighted = highlightedIds[item.id] !== undefined;
        const isUpdatingStatus = updatingStatusIds.has(item.id);
        const relative = formatRelativeTime(item.updatedAt, nowMs);
        const absolute = formatAbsoluteTime(item.updatedAt);

        const cardStyle =
          variant === 'grid'
            ? `rounded-xl border border-line p-4 transition-colors ${
                isHighlighted
                  ? 'row-sync-flash border-accent-border'
                  : 'bg-white hover:border-line-strong'
              }`
            : `px-4 py-3.5 transition-colors ${
                isHighlighted ? 'row-sync-flash' : 'bg-white'
              }`;

        return (
          <article key={item.id} className={cardStyle}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                {variant === 'grid' ? <EquipmentIcon type={item.type} /> : null}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
                      {item.equipmentCode}
                    </span>
                    {isHighlighted ? (
                      <span className="rounded-full border border-accent-border bg-accent-tint px-1.5 py-0.5 text-[10px] font-medium text-accent-hover">
                        Synced
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-0.5 truncate text-[15px] font-semibold text-ink">
                    {item.name}
                  </h3>
                  <p title={absolute} className="mt-0.5 text-xs text-ink-muted">
                    {item.type} ·{' '}
                    <span className="font-mono tabular-nums">{relative}</span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  aria-label={`Edit ${item.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-primary focus:outline-none focus:ring-2 focus:ring-accent/40"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete ${item.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus:outline-none focus:ring-2 focus:ring-danger/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <StatusSelect
                value={item.status}
                equipmentName={item.name}
                isUpdating={isUpdatingStatus}
                onChange={(nextStatus) => onStatusChange(item, nextStatus)}
              />
              {item.updatedBy ? (
                <span className="truncate text-[11px] text-slate-400">
                  {item.updatedBy.name}
                </span>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
