import { useEffect } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { Equipment } from '../types/equipment';

interface DeleteEquipmentModalProps {
  equipment: Equipment | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteEquipmentModal({
  equipment,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteEquipmentModalProps) {
  useEffect(() => {
    if (!equipment) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [equipment, isDeleting, onCancel]);

  if (!equipment) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-description"
    >
      <div
        className="fixed inset-0 bg-[#102A3A]/40"
        onClick={() => {
          if (!isDeleting) onCancel();
        }}
        aria-hidden="true"
      />
      <div className="modal-enter relative z-10 w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(16,42,58,0.16)]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-ink"
            >
              Delete equipment?
            </h2>
            <p className="mt-0.5 font-mono text-xs text-ink-muted">
              {equipment.equipmentCode} — {equipment.name}
            </p>
            <p
              id="delete-modal-description"
              className="mt-3 text-[13px] leading-relaxed text-ink-muted"
            >
              This permanently deletes{' '}
              <span className="font-semibold text-ink">
                {equipment.name} ({equipment.equipmentCode})
              </span>{' '}
              from the shared inventory. All connected browser tabs will remove
              this record immediately. This action cannot be undone.
            </p>
            {errorMessage ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-danger-ink"
              >
                {errorMessage}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="h-9 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-hover focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-sm font-medium text-white transition-colors hover:bg-danger-hover focus:outline-none focus:ring-2 focus:ring-danger/30 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Delete Equipment
          </button>
        </div>
      </div>
    </div>
  );
}
