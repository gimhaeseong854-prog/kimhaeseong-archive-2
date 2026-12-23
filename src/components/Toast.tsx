import { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const bgClass =
    toast.tone === 'error'
      ? 'bg-rose-700 text-white'
      : toast.tone === 'success'
        ? 'bg-slate-900 text-white'
        : 'bg-slate-900 text-white';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      <div
        className={`animate-fade-in rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg ${bgClass}`}
      >
        {toast.text}
      </div>
    </div>
  );
}
