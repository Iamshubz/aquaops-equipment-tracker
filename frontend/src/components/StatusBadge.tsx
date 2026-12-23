import { CheckCircle2, PlayCircle, Wrench } from 'lucide-react';
import type { EquipmentStatus } from '../types/equipment';
import { formatStatusLabel } from '../utils/format';

export const STATUS_STYLES: Record<
  EquipmentStatus,
  {
    bg: string;
    text: string;
    border: string;
    dot: string;
    Icon: typeof CheckCircle2;
  }
> = {
  AVAILABLE: {
    bg: 'bg-available-bg',
    text: 'text-available-ink',
    border: 'border-emerald-200',
    dot: 'bg-available',
    Icon: CheckCircle2,
  },
  IN_USE: {
    bg: 'bg-in-use-bg',
    text: 'text-in-use-ink',
    border: 'border-blue-200',
    dot: 'bg-in-use',
    Icon: PlayCircle,
  },
  MAINTENANCE: {
    bg: 'bg-maintenance-bg',
    text: 'text-maintenance-ink',
    border: 'border-amber-200',
    dot: 'bg-maintenance',
    Icon: Wrench,
  },
};

export function StatusBadge({ status }: { status: EquipmentStatus }) {
  const style = STATUS_STYLES[status];
  const Icon = style.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {formatStatusLabel(status)}
    </span>
  );
}
