import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
/**
 * A compact, collapsible MycoMind workspace frame.
 * Navigation and routing remain owned by the host application.
 */
export function WorkspaceShell({ brand, sections, children, header, footer, collapsed, defaultCollapsed = false, onCollapsedChange, collapseLabel = "Workspace navigation", onSidebarMouseEnter, onSidebarMouseLeave, className, }) {
    const [internalCollapsed, setInternalCollapsed] = React.useState(defaultCollapsed);
    const isCollapsed = collapsed ?? internalCollapsed;
    const navId = React.useId();
    const toggle = () => {
        const next = !isCollapsed;
        if (collapsed === undefined)
            setInternalCollapsed(next);
        onCollapsedChange?.(next);
    };
    return (_jsxs("div", { className: cn("ui-workspace", isCollapsed && "is-collapsed", className), "data-ui-theme": "dark", children: [_jsxs("aside", { className: "ui-workspace__sidebar", onMouseEnter: onSidebarMouseEnter, onMouseLeave: onSidebarMouseLeave, children: [_jsxs("div", { className: "ui-workspace__brand-row", children: [_jsx("div", { className: "ui-workspace__brand", title: isCollapsed ? "MycoMind" : undefined, children: brand }), _jsx("button", { type: "button", className: "ui-workspace__collapse", onClick: toggle, "aria-label": isCollapsed ? "Expand navigation" : "Collapse navigation", "aria-expanded": !isCollapsed, "aria-controls": navId, title: isCollapsed ? "Expand navigation" : "Collapse navigation", children: _jsx("span", { "aria-hidden": "true", children: isCollapsed ? "›" : "‹" }) })] }), _jsx("nav", { id: navId, className: "ui-workspace__nav", "aria-label": collapseLabel, children: sections.map((section) => (_jsxs("section", { className: "ui-workspace__section", "aria-label": section.label, children: [!isCollapsed && _jsx("h2", { className: "ui-workspace__section-label", children: section.label }), _jsx("div", { className: "ui-workspace__items", children: section.items.map((item) => {
                                        const content = (_jsxs(_Fragment, { children: [item.icon && _jsx("span", { className: "ui-workspace__icon", "aria-hidden": "true", children: item.icon }), _jsx("span", { className: "ui-workspace__item-label", children: item.label }), item.badge != null && _jsx("span", { className: "ui-workspace__item-badge", children: item.badge })] }));
                                        const common = {
                                            className: cn("ui-workspace__item", item.active && "is-active", item.disabled && "is-disabled"),
                                            title: isCollapsed ? item.label : undefined,
                                            "aria-label": isCollapsed ? item.label : undefined,
                                            "aria-disabled": item.disabled || undefined,
                                        };
                                        return item.href ? (_jsx("a", { href: item.disabled ? undefined : item.href, ...common, "aria-current": item.active ? "page" : undefined, children: content }, item.id)) : (_jsx("button", { type: "button", ...common, disabled: item.disabled, "aria-pressed": item.active || undefined, onClick: item.onClick, children: content }, item.id));
                                    }) })] }, section.id))) }), footer && _jsx("div", { className: "ui-workspace__footer", children: footer })] }), _jsxs("div", { className: "ui-workspace__main", children: [header && _jsx("header", { className: "ui-workspace__header", children: header }), _jsx("div", { className: "ui-workspace__content", children: children })] })] }));
}
//# sourceMappingURL=workspace-shell.js.map