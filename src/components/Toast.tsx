import { useEffect, useState } from 'react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const [rendered, setRendered] = useState<ToastMessage | null>(toast);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (toast) {
      setRendered(toast);
      setExiting(false);
      return;
    }
    if (!rendered) return;
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(null);
      setExiting(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [toast, rendered]);

  if (!rendered) return null;

  const icon =
    rendered.variant === 'error'
      ? 'error'
      : rendered.variant === 'info'
        ? 'info'
        : 'check_circle';

  const iconColor =
    rendered.variant === 'error'
      ? 'text-critical'
      : rendered.variant === 'info'
        ? 'text-medium'
        : 'text-success';

  const borderAccent =
    rendered.variant === 'error'
      ? 'border-critical/40'
      : rendered.variant === 'info'
        ? 'border-medium/40'
        : 'border-success/40';

  return (
    <div
      key={rendered.id}
      role="status"
      aria-live="polite"
      onClick={onDismiss}
      className={`${
        exiting ? 'tw-toast-out pointer-events-none' : 'tw-toast-in'
      } fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-md bg-surface-elevated border ${borderAccent} text-on-surface font-label text-label-sm shadow-lg cursor-pointer max-w-sm hover:brightness-110 transition-[filter] duration-state-change`}
    >
      <span
        className={`material-symbols-outlined text-[18px] shrink-0 ${iconColor}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="leading-snug">{rendered.message}</span>
    </div>
  );
}
