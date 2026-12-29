"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X, Undo2 } from "lucide-react";

type ToastType = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastOptions {
  duration?: number;
  action?: ToastAction;
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (
    message: string,
    type?: ToastType,
    options?: ToastOptions
  ) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success", options?: ToastOptions) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      const duration = options?.duration ?? (options?.action ? 5000 : 3200);
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, type, action: options?.action },
      ]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6">
        {toasts.map((toast) => {
          const styles =
            toast.type === "error"
              ? "bg-rose-950 text-rose-50 border-rose-800"
              : toast.type === "info"
                ? "bg-slate-900 text-slate-50 border-slate-700"
                : "bg-slate-900 text-white border-emerald-500/40";

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-lg ${styles}`}
            >
              {toast.type === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              {toast.type === "error" && (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              {toast.type === "info" && (
                <Info className="h-4 w-4 shrink-0 text-blue-400" />
              )}
              <span className="flex-1 text-xs font-medium leading-snug sm:text-sm">
                {toast.message}
              </span>

              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    const action = toast.action;
                    dismiss(toast.id);
                    action?.onClick();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-white/25 transition-colors cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  {toast.action.label}
                </button>
              )}

              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded-md p-1 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
