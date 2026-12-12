import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn.js";
const ToastContext = React.createContext(null);
export function useToast() {
    const context = React.useContext(ToastContext);
    if (!context)
        throw new Error("useToast must be used inside ToastProvider");
    return context;
}
export function ToastProvider({ children, position = "bottom-right" }) {
    const [toasts, setToasts] = React.useState([]);
    const timers = React.useRef(new Map());
    const dismissToast = React.useCallback((id) => { const timer = timers.current.get(id); if (timer)
        clearTimeout(timer); timers.current.delete(id); setToasts(items => items.filter(item => item.id !== id)); }, []);
    const addToast = React.useCallback((toast) => {
        const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        setToasts(items => [...items, { ...toast, id }]);
        if (toast.duration !== 0)
            timers.current.set(id, setTimeout(() => dismissToast(id), toast.duration ?? 5000));
        return id;
    }, [dismissToast]);
    React.useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current.clear(); }, []);
    return _jsxs(ToastContext.Provider, { value: { addToast, dismissToast }, children: [children, typeof document !== "undefined" && createPortal(_jsx("div", { className: cn("ui-toast-region", `ui-toast-region--${position}`), "aria-label": "Notifications", "aria-live": "polite", "aria-relevant": "additions", children: _jsx("ol", { children: toasts.map(toast => _jsxs("li", { className: cn("ui-toast", `ui-toast--${toast.tone ?? "info"}`), children: [_jsxs("div", { children: [_jsx("strong", { children: toast.title }), toast.description && _jsx("p", { children: toast.description })] }), _jsx("button", { type: "button", "aria-label": `Dismiss ${toast.title}`, onClick: () => dismissToast(toast.id), children: "\u00D7" })] }, toast.id)) }) }), document.body)] });
}
export function Progress({ value, max = 100, label, showValue = false, className }) {
    const safeMax = max > 0 ? max : 100;
    const safeValue = Math.min(safeMax, Math.max(0, value));
    const percent = Math.round(safeValue / safeMax * 100);
    return _jsxs("div", { className: cn("ui-progress", className), children: [_jsxs("div", { className: "ui-progress__label", children: [_jsx("span", { children: label }), showValue && _jsxs("span", { children: [percent, "%"] })] }), _jsx("div", { className: "ui-progress__track", role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": safeMax, "aria-valuenow": safeValue, children: _jsx("span", { style: { width: `${percent}%` } }) })] });
}
//# sourceMappingURL=feedback.js.map