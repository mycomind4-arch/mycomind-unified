import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn.js";

type ToastTone = "info" | "success" | "warning" | "danger";
export interface ToastInput { title: string; description?: string; tone?: ToastTone; duration?: number }
interface ToastRecord extends ToastInput { id: string }
interface ToastContextValue { addToast: (toast: ToastInput) => string; dismissToast: (id: string) => void }
const ToastContext = React.createContext<ToastContextValue | null>(null);
export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
export function ToastProvider({ children, position = "bottom-right" }: { children: React.ReactNode; position?: "top-right" | "top-left" | "bottom-right" | "bottom-left" }) {
  const [toasts, setToasts] = React.useState<ToastRecord[]>([]);
  const timers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const dismissToast = React.useCallback((id: string) => { const timer = timers.current.get(id); if (timer) clearTimeout(timer); timers.current.delete(id); setToasts(items => items.filter(item => item.id !== id)); }, []);
  const addToast = React.useCallback((toast: ToastInput) => {
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts(items => [...items, { ...toast, id }]);
    if (toast.duration !== 0) timers.current.set(id, setTimeout(() => dismissToast(id), toast.duration ?? 5000));
    return id;
  }, [dismissToast]);
  React.useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current.clear(); }, []);
  return <ToastContext.Provider value={{ addToast, dismissToast }}>{children}{typeof document !== "undefined" && createPortal(<div className={cn("ui-toast-region", `ui-toast-region--${position}`)} aria-label="Notifications" aria-live="polite" aria-relevant="additions"><ol>{toasts.map(toast => <li key={toast.id} className={cn("ui-toast", `ui-toast--${toast.tone ?? "info"}`)}><div><strong>{toast.title}</strong>{toast.description && <p>{toast.description}</p>}</div><button type="button" aria-label={`Dismiss ${toast.title}`} onClick={() => dismissToast(toast.id)}>×</button></li>)}</ol></div>, document.body)}</ToastContext.Provider>;
}
export function Progress({ value, max = 100, label, showValue = false, className }: { value: number; max?: number; label: string; showValue?: boolean; className?: string }) {
  const safeMax = max > 0 ? max : 100; const safeValue = Math.min(safeMax, Math.max(0, value)); const percent = Math.round(safeValue / safeMax * 100);
  return <div className={cn("ui-progress", className)}><div className="ui-progress__label"><span>{label}</span>{showValue && <span>{percent}%</span>}</div><div className="ui-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={safeValue}><span style={{ width: `${percent}%` }} /></div></div>;
}
