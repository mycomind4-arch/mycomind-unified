import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn } from "../utils/cn.js";
export function Sparkline({ data, label, valueSuffix = "", className }) {
    const values = data.map(item => item.value).filter(Number.isFinite);
    if (values.length < 2)
        return _jsx("span", { className: cn("ui-sparkline-empty", className), "aria-label": label, children: "Not enough data" });
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${36 - ((value - min) / range) * 32}`).join(" ");
    const last = values[values.length - 1];
    return _jsx("svg", { className: cn("ui-sparkline", className), viewBox: "0 0 100 40", role: "img", "aria-label": `${label}. Latest value ${last}${valueSuffix}; range ${min} to ${max}${valueSuffix}`, children: _jsx("polyline", { points: points, fill: "none", stroke: "currentColor", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" }) });
}
export function BarChart({ data, label, valueSuffix = "", className }) {
    const max = Math.max(1, ...data.map(item => Number.isFinite(item.value) ? Math.max(0, item.value) : 0));
    return _jsxs("figure", { className: cn("ui-bar-chart", className), children: [_jsx("figcaption", { children: label }), _jsx("div", { role: "list", "aria-label": label, className: "ui-bar-chart__rows", children: data.map(item => { const value = Number.isFinite(item.value) ? item.value : 0; return _jsxs("div", { role: "listitem", className: "ui-bar-chart__row", children: [_jsx("span", { className: "ui-bar-chart__label", children: item.label }), _jsx("span", { className: "ui-bar-chart__track", children: _jsx("span", { style: { width: `${Math.max(0, value) / max * 100}%` } }) }), _jsxs("span", { className: "ui-bar-chart__value", children: [value, valueSuffix] })] }, item.label); }) })] });
}
export function SearchInput({ value, onChange, placeholder = "Search…", label = "Search", className }) {
    return _jsxs("label", { className: cn("ui-search-input", className), children: [_jsx("span", { className: "ui-sr-only", children: label }), _jsx("span", { "aria-hidden": "true", children: "\u2315" }), _jsx("input", { type: "search", value: value, placeholder: placeholder, onChange: event => onChange(event.target.value) })] });
}
export function FilterBar({ filters, values, onChange, onClear, className }) {
    const activeCount = Object.values(values).filter(Boolean).length;
    return _jsxs("div", { className: cn("ui-filter-bar", className), children: [filters.map(filter => _jsxs("label", { children: [_jsx("span", { children: filter.label }), _jsxs("select", { value: values[filter.key] ?? "", onChange: event => onChange(filter.key, event.target.value), children: [_jsx("option", { value: "", children: "All" }), filter.options.map(option => _jsx("option", { value: option.value, children: option.label }, option.value))] })] }, filter.key)), onClear && activeCount > 0 && _jsxs("button", { type: "button", onClick: onClear, children: ["Clear filters (", activeCount, ")"] })] });
}
//# sourceMappingURL=data-viz.js.map