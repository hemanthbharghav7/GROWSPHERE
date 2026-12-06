import { useEffect, useId } from 'react';
import { ArrowsClockwise, CheckCircle, WarningCircle, X } from '@phosphor-icons/react';

/**
 * Clean, airy card surface with full perimeter border (B4: never single-sided borders).
 */
export function Card({ children, className = '' }) {
  const hasBg = /\bbg-/.test(className);
  const hasBorderColor = /\bborder-(?!collapse|separate|spacing|dashed)/.test(className);
  return (
    <section
      className={`rounded-2xl border ${hasBorderColor ? '' : 'border-slate-200'} ${
        hasBg ? '' : 'bg-white'
      } ${className}`}
    >
      {children}
    </section>
  );
}

/**
 * Focused modal dialog so forms never clutter the main page layout.
 */
export function Modal({ open, onClose, title, subtitle, children }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/35 px-4 py-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-view-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="title-2 text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="caption-4 mt-1 text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            aria-label="Close modal"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="space-y-4 animate-view-in">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-28 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12 caption-2 text-slate-500">
        <span className="mr-3 inline-block h-2 w-2 animate-ping rounded-full bg-emerald-500" />
        {label}
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 body-6 text-rose-800"
    >
      <div className="flex items-center gap-3">
        <WarningCircle size={18} weight="fill" className="shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="button-xsm inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-rose-700 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        >
          <ArrowsClockwise size={14} weight="bold" />
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastContainer({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-3 py-3 caption-3 shadow-lg backdrop-blur-md animate-view-in ${
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-slate-700 bg-slate-900 text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.tone === 'error' ? (
              <WarningCircle size={16} weight="fill" className="shrink-0 text-rose-600" />
            ) : (
              <CheckCircle size={16} weight="fill" className="shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="rounded p-1 opacity-70 transition-opacity duration-300 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X size={14} weight="bold" />
          </button>
        </div>
      ))}
    </div>
  );
}
