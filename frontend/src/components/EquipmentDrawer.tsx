import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, AlertTriangle, Loader2, X } from 'lucide-react';
import type {
  CreateEquipmentPayload,
  Equipment,
  EquipmentStatus,
  UpdateEquipmentPayload,
} from '../types/equipment';
import { DEFAULT_EQUIPMENT_TYPES, STATUS_OPTIONS } from '../utils/format';

const equipmentFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Equipment name is required before saving.')
    .max(200, 'Equipment name must be 200 characters or fewer.'),
  type: z
    .string()
    .trim()
    .min(1, 'Please select or enter an equipment type.')
    .max(100, 'Equipment type must be 100 characters or fewer.'),
  status: z.enum(['AVAILABLE', 'IN_USE', 'MAINTENANCE']),
});

type EquipmentFormValues = z.infer<typeof equipmentFormSchema>;

interface EquipmentDrawerProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  equipment: Equipment | null;
  availableTypes: string[];
  remoteUpdateNotice: string | null;
  serverError: string | null;
  onReloadLatest?: () => void;
  onClose: () => void;
  onCreate: (payload: CreateEquipmentPayload) => Promise<void>;
  onUpdate: (id: string, payload: UpdateEquipmentPayload) => Promise<void>;
}

const BADGE_CLASS: Record<EquipmentStatus, string> = {
  AVAILABLE: 'border-emerald-200 bg-available-bg text-available-ink',
  IN_USE: 'border-blue-200 bg-in-use-bg text-in-use-ink',
  MAINTENANCE: 'border-amber-200 bg-maintenance-bg text-maintenance-ink',
};

export function EquipmentDrawer({
  isOpen,
  mode,
  equipment,
  availableTypes,
  remoteUpdateNotice,
  serverError,
  onReloadLatest,
  onClose,
  onCreate,
  onUpdate,
}: EquipmentDrawerProps) {
  const [submitting, setSubmitting] = useState(false);

  const mergedTypes = Array.from(
    new Set([...DEFAULT_EQUIPMENT_TYPES, ...availableTypes]),
  ).sort((a, b) => a.localeCompare(b));

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setFocus,
    formState: { errors },
  } = useForm<EquipmentFormValues>({
    resolver: zodResolver(equipmentFormSchema),
    defaultValues: {
      name: '',
      type: 'Underwater Vehicle',
      status: 'AVAILABLE',
    },
  });

  const selectedStatus = watch('status');

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && equipment) {
      reset({
        name: equipment.name,
        type: equipment.type,
        status: equipment.status,
      });
    } else {
      reset({
        name: '',
        type: mergedTypes[0] ?? 'Underwater Vehicle',
        status: 'AVAILABLE',
      });
    }
    const timer = window.setTimeout(() => setFocus('name'), 60);
    return () => window.clearTimeout(timer);
    // Reset only when opening or switching record ID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode, equipment?.id, reset, setFocus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const submitForm = async (values: EquipmentFormValues) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onCreate({
          name: values.name.trim(),
          type: values.type.trim(),
          status: values.status,
        });
      } else if (equipment) {
        await onUpdate(equipment.id, {
          name: values.name.trim(),
          type: values.type.trim(),
          status: values.status,
          expectedUpdatedAt: equipment.updatedAt,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const title = mode === 'create' ? 'Add Equipment' : 'Edit Equipment';
  const subtitle =
    mode === 'create'
      ? 'Register a new unit in shared operational inventory.'
      : 'Modify equipment metadata and operational status.';

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-drawer-title"
    >
      <div
        className="fixed inset-0 bg-[#102A3A]/35 transition-opacity"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />

      <div className="drawer-enter relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-[0_12px_32px_rgba(16,42,58,0.16)]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <h2
              id="equipment-drawer-title"
              className="text-lg font-semibold text-ink"
            >
              {title}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close form"
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form
          id="equipment-form"
          noValidate
          onSubmit={handleSubmit(submitForm)}
          className="flex flex-1 flex-col overflow-y-auto px-6 py-5"
        >
          <div className="space-y-5">
            {remoteUpdateNotice ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-maintenance" />
                <div className="flex-1">
                  <p className="font-medium">{remoteUpdateNotice}</p>
                  {onReloadLatest ? (
                    <button
                      type="button"
                      onClick={onReloadLatest}
                      className="mt-1.5 text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                    >
                      Load latest values
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {serverError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-danger-ink"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <span>{serverError}</span>
              </div>
            ) : null}

            {mode === 'edit' && equipment ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="equipment-code-readonly"
                    className="text-[13px] font-medium text-ink"
                  >
                    Equipment identifier
                  </label>
                  <span className="text-xs text-ink-muted">Read-only</span>
                </div>
                <input
                  id="equipment-code-readonly"
                  type="text"
                  readOnly
                  value={equipment.equipmentCode}
                  className="h-10 w-full cursor-not-allowed rounded-lg border border-line bg-surface-subtle px-3 font-mono text-[13px] font-medium text-ink-muted"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="equipment-name-input"
                className="mb-1.5 block text-[13px] font-medium text-ink"
              >
                Equipment name <span className="text-danger">*</span>
              </label>
              <input
                id="equipment-name-input"
                type="text"
                placeholder="e.g., Multibeam Echo Sounder"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'equipment-name-error' : undefined
                }
                {...register('name')}
                className={`h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                  errors.name
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-line focus:border-accent focus:ring-accent/25'
                }`}
              />
              {errors.name ? (
                <p
                  id="equipment-name-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.name.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="equipment-type-select"
                className="mb-1.5 block text-[13px] font-medium text-ink"
              >
                Equipment type <span className="text-danger">*</span>
              </label>
              <select
                id="equipment-type-select"
                aria-invalid={Boolean(errors.type)}
                aria-describedby={
                  errors.type ? 'equipment-type-error' : undefined
                }
                {...register('type')}
                className={`h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink transition-colors focus:outline-none focus:ring-2 ${
                  errors.type
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-line focus:border-accent focus:ring-accent/25'
                }`}
              >
                {mergedTypes.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
              {errors.type ? (
                <p
                  id="equipment-type-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.type.message}
                </p>
              ) : null}
            </div>

            <fieldset>
              <legend className="mb-2 text-[13px] font-medium text-ink">
                {mode === 'create'
                  ? 'Initial operational status'
                  : 'Operational status'}{' '}
                <span className="text-danger">*</span>
              </legend>
              <div className="space-y-2">
                {STATUS_OPTIONS.map((option) => {
                  const isSelected = selectedStatus === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                        isSelected
                          ? 'border-primary bg-surface-hover ring-1 ring-primary/20'
                          : 'border-line bg-white hover:border-line-strong hover:bg-surface-hover/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          value={option.value}
                          {...register('status')}
                          className="h-4 w-4 accent-primary"
                        />
                        <div>
                          <div className="text-[13px] font-medium text-ink">
                            {option.label}
                          </div>
                          <div className="text-xs text-ink-muted">
                            {option.description}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE_CLASS[option.value]}`}
                      >
                        {option.badgeText}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {mode === 'create' ? (
              <p className="rounded-lg border border-line bg-surface-subtle/60 px-3 py-2 text-xs text-ink-muted">
                A unique equipment identifier (for example{' '}
                <span className="font-mono font-medium text-ink">SNR-011</span>)
                is generated automatically by the backend.
              </p>
            ) : null}
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-line bg-surface px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-hover focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="equipment-form"
            disabled={submitting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {mode === 'create' ? 'Save Equipment' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
