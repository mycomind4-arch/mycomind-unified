import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn.js";
export function DropdownMenu({ label, items, align = "start" }) {
    const [open, setOpen] = React.useState(false);
    const root = React.useRef(null);
    const first = React.useRef(null);
    React.useEffect(() => { if (!open)
        return; const outside = (event) => { if (!root.current?.contains(event.target))
        setOpen(false); }; const key = (event) => { if (event.key === "Escape") {
        setOpen(false);
    } }; document.addEventListener("pointerdown", outside); document.addEventListener("keydown", key); first.current?.focus(); return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); }; }, [open]);
    return _jsxs("div", { className: "ui-dropdown", ref: root, children: [_jsx("button", { type: "button", "aria-haspopup": "menu", "aria-expanded": open, onClick: () => setOpen(v => !v), children: label }), open && _jsx("div", { role: "menu", className: cn("ui-dropdown__menu", `is-${align}`), children: items.map((item, index) => _jsx("button", { ref: index === 0 ? first : undefined, type: "button", role: "menuitem", disabled: item.disabled, className: cn("ui-dropdown__item", item.destructive && "is-destructive"), onClick: () => { setOpen(false); item.onSelect(); }, children: item.label }, item.id)) })] });
}
export function Tooltip({ content, children, side = "top" }) {
    return _jsxs("span", { className: cn("ui-tooltip", `ui-tooltip--${side}`), children: [_jsx("span", { tabIndex: 0, className: "ui-tooltip__trigger", children: children }), _jsx("span", { role: "tooltip", className: "ui-tooltip__content", children: content })] });
}
export function Popover({ trigger, children, align = "start", label = "More information" }) {
    const [open, setOpen] = React.useState(false);
    const root = React.useRef(null);
    React.useEffect(() => { if (!open)
        return; const outside = (event) => { if (!root.current?.contains(event.target))
        setOpen(false); }; const key = (event) => { if (event.key === "Escape")
        setOpen(false); }; document.addEventListener("pointerdown", outside); document.addEventListener("keydown", key); return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); }; }, [open]);
    return _jsxs("div", { className: "ui-popover", ref: root, children: [_jsx("button", { type: "button", "aria-expanded": open, "aria-label": label, onClick: () => setOpen(v => !v), children: trigger }), open && _jsx("div", { className: cn("ui-popover__panel", `is-${align}`), children: children })] });
}
export function Drawer({ open, onClose, title, children, side = "right", footer }) {
    const titleId = React.useId();
    React.useEffect(() => { if (!open)
        return; const previous = document.activeElement; const key = (event) => { if (event.key === "Escape")
        onClose(); }; document.addEventListener("keydown", key); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("keydown", key); document.body.style.overflow = ""; previous?.focus(); }; }, [open, onClose]);
    if (!open || typeof document === "undefined")
        return null;
    return createPortal(_jsx("div", { className: "ui-drawer-backdrop", onMouseDown: event => { if (event.target === event.currentTarget)
            onClose(); }, children: _jsxs("section", { role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, className: cn("ui-drawer", `ui-drawer--${side}`), children: [_jsxs("header", { className: "ui-drawer__header", children: [_jsx("h2", { id: titleId, children: title }), _jsx("button", { type: "button", "aria-label": "Close panel", onClick: onClose, children: "\u00D7" })] }), _jsx("div", { className: "ui-drawer__body", children: children }), footer && _jsx("footer", { className: "ui-drawer__footer", children: footer })] }) }), document.body);
}
export function CommandPalette({ items, placeholder = "Type a command…", shortcut = true }) {
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState("");
    const [active, setActive] = React.useState(0);
    const input = React.useRef(null);
    React.useEffect(() => { if (!shortcut)
        return; const key = (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
    } if (event.key === "Escape")
        setOpen(false); }; document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key); }, [shortcut]);
    React.useEffect(() => { if (open) {
        setQuery("");
        setActive(0);
        input.current?.focus();
    } }, [open]);
    const filtered = items.filter(item => !item.disabled && [item.label, item.description, ...(item.keywords ?? [])].join(" ").toLowerCase().includes(query.toLowerCase()));
    const choose = (item) => { setOpen(false); item.onSelect(); };
    if (!open || typeof document === "undefined")
        return _jsx("button", { type: "button", className: "ui-command-trigger", onClick: () => setOpen(true), children: "\u2318K Search" });
    return _jsxs(_Fragment, { children: [createPortal(_jsx("div", { className: "ui-command-backdrop", onMouseDown: event => { if (event.target === event.currentTarget)
                    setOpen(false); }, children: _jsxs("section", { role: "dialog", "aria-modal": "true", "aria-label": "Command palette", className: "ui-command", children: [_jsx("input", { ref: input, value: query, onChange: event => { setQuery(event.target.value); setActive(0); }, placeholder: placeholder, "aria-label": "Search commands", onKeyDown: event => { if (event.key === "ArrowDown") {
                                event.preventDefault();
                                setActive(v => Math.min(v + 1, filtered.length - 1));
                            } if (event.key === "ArrowUp") {
                                event.preventDefault();
                                setActive(v => Math.max(0, v - 1));
                            } if (event.key === "Enter" && filtered[active])
                                choose(filtered[active]); } }), _jsxs("ul", { role: "listbox", children: [filtered.map((item, index) => _jsx("li", { children: _jsxs("button", { type: "button", role: "option", "aria-selected": index === active, onMouseEnter: () => setActive(index), onClick: () => choose(item), children: [_jsx("strong", { children: item.label }), item.description && _jsx("small", { children: item.description })] }) }, item.id)), filtered.length === 0 && _jsx("li", { className: "ui-command__empty", children: "No matching commands" })] })] }) }), document.body), _jsx("button", { type: "button", className: "ui-command-trigger", onClick: () => setOpen(true), children: "\u2318K Search" })] });
}
//# sourceMappingURL=interactions.js.map