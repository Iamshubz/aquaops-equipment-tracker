import { ChevronDown, Loader2 } from 'lucide-react';
import type { EquipmentStatus } from '../types/equipment';
import { STATUS_OPTIONS } from '../utils/format';
import { STATUS_STYLES } from './StatusBadge';

interface StatusSelectProps {
  value: EquipmentStatus;
  equipmentName: string;
  disabled?: boolean;
  isUpdating?: boolean;
  onChange: (nextStatus: EquipmentStatus) => void;
}

export function StatusSelect({
  value,
  equipmentName,
  disabled = false,
  isUpdating = false,
  onChange,
}: StatusSelectProps) {
  const style = STATUS_STYLES[value];
  const Icon = style.Icon;

  return (
    <div className="relative inline-flex items-center">
      <span
        className={`pointer-events-none absolute left-2.5 flex items-center ${style.text}`}
        aria-hidden="true"
      >
        {isUpdating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Icon className="h-3.5 w-3.5" />
        )}
      </span>
      <select
        aria-label={`Change status for ${equipmentName}`}
        value={value}
        disabled={disabled || isUpdating}
        onChange={(event) => onChange(event.target.value as EquipmentStatus)}
        className={`h-7 cursor-pointer appearance-none rounded-full border pl-7 pr-7 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-65 ${style.bg} ${style.text} ${style.border}`}
      >
        {STATUS_OPTIONS.map((option) => (
          <option
            key={option.value}
            value={option.value}
            className="bg-white text-ink"
          >
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute right-2 h-3.5 w-3.5 ${style.text}`}
        aria-hidden="true"
      />
    </div>
  );
}
