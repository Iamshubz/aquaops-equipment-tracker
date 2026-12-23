import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../hooks/useToast';

const TONE_STYLES = {
  success: {
    container: 'border-accent-border bg-white text-ink',
    dot: 'text-accent',
    Icon: CheckCircle2,
  },
  info: {
    container: 'border-accent-border bg-white text-ink',
    dot: 'text-accent',
    Icon: Info,
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-900',
    dot: 'text-maintenance',
    Icon: AlertTriangle,
  },
  error: {
    container: 'border-red-200 bg-red-50 text-red-900',
    dot: 'text-danger',
    Icon: XCircle,
  },
} as const;

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const style = TONE_STYLES[toast.tone];
        const Icon = style.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`modal-enter pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-[0_12px_32px_rgba(16,42,58,0.10)] ${style.container}`}
          >
            <Icon
              className={`mt-0.5 h-4 w-4 shrink-0 ${style.dot}`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-snug">
                {toast.title}
              </p>
              {toast.description ? (
                <p className="mt-0.5 text-xs text-ink-muted leading-snug">
                  {toast.description}
                </p>
              ) : null}
              {toast.actionLabel && toast.onAction ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  className="mt-2 inline-flex rounded-md border border-line bg-white px-2 py-1 text-xs font-medium text-primary hover:bg-surface-hover"
                >
                  {toast.actionLabel}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
