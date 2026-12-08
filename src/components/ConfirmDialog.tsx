import { useEffect, useRef } from 'preact/hooks';
import type { ConfirmOptions } from '../types';

interface Props extends ConfirmOptions {
  onCancel: () => void;
}

export function ConfirmDialog({ message, detail, variant = 'danger', onConfirm, onCancel }: Props) {
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    confirmBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm();
        onCancel();
      } else if (e.key === 'Tab') {
        const first = cancelBtnRef.current;
        const last = confirmBtnRef.current;
        if (!first || !last) return;
        const active = document.activeElement;
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onConfirm, onCancel]);

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) onCancel();
  };

  const confirmClass =
    variant === 'primary' ? 'ifa-btn ifa-btn--primary' : 'ifa-btn ifa-btn--danger';

  return (
    <div
      class="ifa-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ifa-modal-message"
      onClick={handleBackdropClick}
    >
      <div class="ifa-modal">
        <p id="ifa-modal-message" class="ifa-modal__message">
          {message}
        </p>
        {detail && <p class="ifa-modal__detail">{detail}</p>}
        <div class="ifa-modal__actions">
          <button ref={cancelBtnRef} class="ifa-btn ifa-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            ref={confirmBtnRef}
            class={confirmClass}
            onClick={() => {
              onConfirm();
              onCancel();
            }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
