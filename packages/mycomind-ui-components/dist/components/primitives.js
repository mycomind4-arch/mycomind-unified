import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn } from "../utils/cn.js";
export function Button({ variant = "primary", size = "md", loading = false, fullWidth = false, disabled, className, children, ...props }) {
    return _jsxs("button", { ...props, disabled: disabled || loading, "aria-busy": loading || undefined, className: cn("ui-button", `ui-button--${variant}`, `ui-button--${size}`, fullWidth && "ui-button--full", className), children: [loading && _jsx("span", { className: "ui-spinner", "aria-hidden": "true" }), _jsx("span", { children: children })] });
}
export function IconButton({ label, size = "md", className, children, ...props }) {
    return _jsx("button", { ...props, type: props.type ?? "button", "aria-label": label, className: cn("ui-icon-button", `ui-button--${size}`, className), children: children });
}
export function Badge({ tone = "neutral", className, ...props }) {
    return _jsx("span", { ...props, className: cn("ui-badge", `ui-badge--${tone}`, className) });
}
export function Card({ className, ...props }) {
    return _jsx("section", { ...props, className: cn("ui-card", className) });
}
export function CardHeader({ className, ...props }) {
    return _jsx("div", { ...props, className: cn("ui-card__header", className) });
}
export function CardTitle({ className, ...props }) {
    return _jsx("h3", { ...props, className: cn("ui-card__title", className) });
}
export function CardContent({ className, ...props }) {
    return _jsx("div", { ...props, className: cn("ui-card__content", className) });
}
export function Skeleton({ className, ...props }) {
    return _jsx("div", { ...props, "aria-hidden": "true", className: cn("ui-skeleton", className) });
}
export function EmptyState({ title, description, action, className }) {
    return _jsxs("div", { className: cn("ui-empty-state", className), role: "status", children: [_jsx("h3", { children: title }), description && _jsx("p", { children: description }), action] });
}
export function Alert({ tone = "info", title, children, className }) {
    return _jsxs("div", { role: tone === "danger" ? "alert" : "status", className: cn("ui-alert", `ui-alert--${tone}`, className), children: [title && _jsx("strong", { children: title }), _jsx("div", { children: children })] });
}
//# sourceMappingURL=primitives.js.map