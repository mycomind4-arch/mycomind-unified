import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { cn } from "../utils/cn.js";
export function StepProgress({ steps, activeIndex, onStepClick, orientation = "horizontal", className }) {
    return _jsx("ol", { "aria-label": "Workflow progress", className: cn("ui-step-progress", `ui-step-progress--${orientation}`, className), children: steps.map((step, index) => {
            const status = step.status ?? (index < activeIndex ? "complete" : index === activeIndex ? "current" : "upcoming");
            const content = _jsxs(_Fragment, { children: [_jsx("span", { className: "ui-step-progress__marker", "aria-hidden": "true", children: status === "complete" ? "✓" : status === "error" ? "!" : index + 1 }), _jsxs("span", { className: "ui-step-progress__copy", children: [_jsx("strong", { children: step.title }), step.description && _jsx("small", { children: step.description })] })] });
            return _jsx("li", { className: cn("ui-step-progress__step", `is-${status}`), "aria-current": status === "current" ? "step" : undefined, children: onStepClick && status !== "upcoming" ? _jsx("button", { type: "button", onClick: () => onStepClick(index), className: "ui-step-progress__action", children: content }) : _jsx("div", { className: "ui-step-progress__action", children: content }) }, step.id);
        }) });
}
export function Timeline({ items, className, label = "Activity timeline" }) {
    return _jsx("ol", { "aria-label": label, className: cn("ui-timeline", className), children: items.map(item => _jsxs("li", { className: cn("ui-timeline__item", `is-${item.tone ?? "neutral"}`), children: [_jsx("span", { className: "ui-timeline__marker", "aria-hidden": "true" }), _jsxs("div", { className: "ui-timeline__body", children: [_jsxs("div", { className: "ui-timeline__heading", children: [_jsx("strong", { children: item.title }), item.date && _jsx("time", { children: item.date })] }), item.description && _jsx("div", { className: "ui-timeline__description", children: item.description })] })] }, item.id)) });
}
export function StatCard({ label, value, detail, trend, tone = "neutral", className }) {
    return _jsxs("section", { className: cn("ui-stat-card", className), children: [_jsx("div", { className: "ui-stat-card__label", children: label }), _jsx("div", { className: "ui-stat-card__value", children: value }), _jsxs("div", { className: "ui-stat-card__footer", children: [detail && _jsx("span", { children: detail }), trend && _jsx("span", { className: `ui-stat-card__trend is-${tone}`, children: trend })] })] });
}
//# sourceMappingURL=workflow.js.map