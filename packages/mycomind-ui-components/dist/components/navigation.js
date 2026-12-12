import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
export function AppShell({ sidebar, header, children, className }) {
    return _jsxs("div", { className: cn("ui-app-shell", className), children: [sidebar && _jsx("aside", { className: "ui-app-shell__sidebar", children: sidebar }), _jsxs("div", { className: "ui-app-shell__main", children: [header && _jsx("header", { className: "ui-app-shell__header", children: header }), _jsx("main", { className: "ui-app-shell__content", children: children })] })] });
}
export function Sidebar({ brand, children, footer, className }) {
    return _jsxs("nav", { "aria-label": "Main navigation", className: cn("ui-sidebar", className), children: [brand && _jsx("div", { className: "ui-sidebar__brand", children: brand }), _jsx("div", { className: "ui-sidebar__items", children: children }), footer && _jsx("div", { className: "ui-sidebar__footer", children: footer })] });
}
export function NavItem({ href, active = false, icon, children, onClick, className }) {
    const classes = cn("ui-nav-item", active && "is-active", className);
    return href ? _jsxs("a", { href: href, "aria-current": active ? "page" : undefined, className: classes, children: [icon && _jsx("span", { "aria-hidden": "true", children: icon }), _jsx("span", { children: children })] }) : _jsxs("button", { type: "button", onClick: onClick, "aria-current": active ? "page" : undefined, className: classes, children: [icon && _jsx("span", { "aria-hidden": "true", children: icon }), _jsx("span", { children: children })] });
}
export function Tabs({ items, value, defaultValue, onChange, ariaLabel = "Tabs", className }) {
    const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.id ?? "");
    const active = value ?? internal;
    const select = (id) => { if (value === undefined)
        setInternal(id); onChange?.(id); };
    const refs = React.useRef([]);
    const enabled = items.filter(item => !item.disabled);
    const move = (current, direction) => {
        const index = enabled.findIndex(item => item.id === current);
        const next = enabled[(index + direction + enabled.length) % enabled.length];
        if (next) {
            select(next.id);
            refs.current[items.findIndex(item => item.id === next.id)]?.focus();
        }
    };
    const selected = items.find(item => item.id === active) ?? enabled[0];
    return _jsxs("div", { className: cn("ui-tabs", className), children: [_jsx("div", { role: "tablist", "aria-label": ariaLabel, className: "ui-tabs__list", children: items.map((item, index) => _jsx("button", { ref: node => { refs.current[index] = node; }, type: "button", role: "tab", id: `tab-${item.id}`, "aria-controls": `panel-${item.id}`, "aria-selected": item.id === selected?.id, tabIndex: item.id === selected?.id ? 0 : -1, disabled: item.disabled, className: "ui-tabs__tab", onClick: () => select(item.id), onKeyDown: event => { if (event.key === "ArrowRight") {
                        event.preventDefault();
                        move(item.id, 1);
                    } if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        move(item.id, -1);
                    } }, children: item.label }, item.id)) }), selected && _jsx("section", { role: "tabpanel", id: `panel-${selected.id}`, "aria-labelledby": `tab-${selected.id}`, tabIndex: 0, className: "ui-tabs__panel", children: selected.content })] });
}
//# sourceMappingURL=navigation.js.map