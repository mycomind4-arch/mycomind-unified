import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn.js";
export function Dialog({ open, onClose, title, description, children, footer, className }) {
    const titleId = React.useId();
    const descriptionId = React.useId();
    React.useEffect(() => {
        if (!open)
            return;
        const previous = document.activeElement;
        const onKey = (event) => { if (event.key === "Escape")
            onClose(); };
        document.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";
        return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; previous?.focus(); };
    }, [open, onClose]);
    if (!open || typeof document === "undefined")
        return null;
    return createPortal(_jsx("div", { className: "ui-dialog-backdrop", onMouseDown: e => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("section", { role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, "aria-describedby": description ? descriptionId : undefined, className: cn("ui-dialog", className), children: [_jsxs("header", { className: "ui-dialog__header", children: [_jsxs("div", { children: [_jsx("h2", { id: titleId, children: title }), description && _jsx("p", { id: descriptionId, children: description })] }), _jsx("button", { type: "button", className: "ui-dialog__close", "aria-label": "Close dialog", onClick: onClose, children: "\u00D7" })] }), _jsx("div", { className: "ui-dialog__body", children: children }), footer && _jsx("footer", { className: "ui-dialog__footer", children: footer })] }) }), document.body);
}
//# sourceMappingURL=overlay.js.map