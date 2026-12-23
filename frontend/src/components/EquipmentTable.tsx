import { Pencil, Trash2 } from 'lucide-react';
import type { Equipment, EquipmentStatus } from '../types/equipment';
import { formatAbsoluteTime, formatRelativeTime } from '../utils/format';
import { EquipmentIcon } from './EquipmentIcon';
import { StatusSelect } from './StatusSelect';

interface EquipmentTableProps {
  items: Equipment[];
  highlightedIds: Record<string, string>;
  updatingStatusIds: Set<string>;
  nowMs: number;
  canDelete: boolean;
  onStatusChange: (item: Equipment, nextStatus: EquipmentStatus) => void;
  onEdit: (item: Equipment) => void;
  onDelete: (item: Equipment) => void;
}

export function EquipmentTable({
  items,
  highlightedIds,
  updatingStatusIds,
  nowMs,
  canDelete,
  onStatusChange,
  onEdit,
  onDelete,
}: EquipmentTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead>
          <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-muted">
            <th className="py-3 pl-5 pr-3">ID</th>
            <th className="px-3 py-3">Name</th>
            <th className="px-3 py-3">Type</th>
            <th className="px-3 py-3">Status</th>
            <th className="px-3 py-3">Last updated</th>
            <th className="py-3 pl-3 pr-5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => {
            const syncActor = highlightedIds[item.id];
            const isHighlighted = syncActor !== undefined;
            const isUpdatingStatus = updatingStatusIds.has(item.id);
            const relative = formatRelativeTime(item.updatedAt, nowMs);
            const absolute = formatAbsoluteTime(item.updatedAt);

            return (
              <tr
                key={item.id}
                className={`transition-colors hover:bg-surface-hover ${
                  isHighlighted ? 'row-sync-flash' : 'bg-white'
                }`}
              >
                <td className="py-3.5 pl-5 pr-3 font-mono text-[13px] font-medium text-ink-muted tabular-nums whitespace-nowrap">
                  {item.equipmentCode}
                </td>
                <td className="px-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <EquipmentIcon type={item.type} />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {item.name}
                      </span>
                      {isHighlighted ? (
                        <span className="rounded-full border border-accent-border bg-accent-tint px-2 py-0.5 text-[11px] font-medium text-accent-hover">
                          Synced
                        </span>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3.5 text-[13px] text-ink-muted whitespace-nowrap">
                  {item.type}
                </td>
                <td className="px-3 py-3.5 whitespace-nowrap">
                  <StatusSelect
                    value={item.status}
                    equipmentName={item.name}
                    isUpdating={isUpdatingStatus}
                    onChange={(nextStatus) => onStatusChange(item, nextStatus)}
                  />
                </td>
                <td
                  title={
                    item.updatedBy
                      ? `${absolute} · Updated by ${item.updatedBy.name}`
                      : absolute
                  }
                  className="px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums whitespace-nowrap"
                >
                  <span
                    className={
                      isHighlighted ? 'font-medium text-accent-hover' : ''
                    }
                  >
                    {relative}
                  </span>
                  {item.updatedBy ? (
                    <span className="ml-1.5 font-sans text-xs text-slate-400">
                      ({item.updatedBy.name})
                    </span>
                  ) : null}
                </td>
                <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      title={`Edit ${item.name}`}
                      aria-label={`Edit ${item.name}`}
                      className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-primary focus:outline-none focus:ring-2 focus:ring-accent/40"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        title={`Delete ${item.name}`}
                        aria-label={`Delete ${item.name}`}
                        className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus:outline-none focus:ring-2 focus:ring-danger/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
