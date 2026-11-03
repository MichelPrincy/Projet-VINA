import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface ToastContextValue {
  /** Affiche une notification non bloquante. */
  notify: (message: string, kind?: ToastKind) => void;
  /** Ouvre une boîte de confirmation ; résout true si l'utilisateur confirme. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast doit être utilisé dans <ToastProvider>.');
  return context;
};

const KIND_STYLES: Record<ToastKind, string> = {
  success: 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100',
  error: 'bg-red-50 dark:bg-red-950/80 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100',
  info: 'bg-blue-50 dark:bg-vina-surface border-blue-200 dark:border-vina-border text-slate-900 dark:text-vina-text',
};

const KIND_ICONS: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />,
  error: <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />,
  info: <Info className="w-4 h-4 shrink-0 text-blue-600" />,
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const notify = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4000);
    },
    [dismiss]
  );

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...options, resolve })),
    []
  );

  const closeDialog = useCallback(
    (result: boolean) => {
      dialog?.resolve(result);
      setDialog(null);
    },
    [dialog]
  );

  // Échap = annuler
  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, closeDialog]);

  const value = useMemo(() => ({ notify, confirm }), [notify, confirm]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div aria-live="polite" className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(24rem,calc(100vw-2rem))]">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            className={`vina-toast-enter flex items-start gap-2.5 p-3 rounded-xl border shadow-lg text-xs ${KIND_STYLES[toast.kind]}`}
          >
            {KIND_ICONS[toast.kind]}
            <span className="flex-1 leading-relaxed">{toast.message}</span>
            <button type="button" onClick={() => dismiss(toast.id)} className="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Fermer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4" onClick={() => closeDialog(false)}>
          <div
            role="dialog"
            aria-modal="true"
            className="vina-dialog-enter w-full max-w-sm rounded-2xl bg-white dark:bg-vina-surface border border-slate-200 dark:border-vina-border shadow-xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-vina-text">{dialog.title ?? 'Confirmation'}</h3>
            <p className="text-xs text-slate-600 dark:text-vina-body leading-relaxed whitespace-pre-line">{dialog.message}</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => closeDialog(false)} className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-vina-body hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Annuler
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => closeDialog(true)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer ${dialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'}`}
              >
                {dialog.confirmLabel ?? 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};
