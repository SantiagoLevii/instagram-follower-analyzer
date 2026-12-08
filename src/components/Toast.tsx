import type { ToastItem } from '../types';

interface Props {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function Toast({ toasts, onDismiss }: Props) {
  return (
    <div class="ifa-toast-container" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map(t => (
        <div
          key={t.id}
          class={`ifa-toast ifa-toast--${t.type}`}
          role={t.type === 'error' ? 'alert' : undefined}
        >
          <span>{t.message}</span>
          <button
            class="ifa-toast__close"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            x
          </button>
        </div>
      ))}
    </div>
  );
}
