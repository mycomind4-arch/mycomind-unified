import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
export function TextField({ label, hint, error, id, className, ...props }) {
    const generated = React.useId();
    const fieldId = id ?? generated;
    const hintId = hint ? `${fieldId}-hint` : undefined;
    const errorId = error ? `${fieldId}-error` : undefined;
    return _jsxs("div", { className: cn("ui-field", className), children: [_jsxs("label", { className: "ui-label", htmlFor: fieldId, children: [label, props.required && _jsx("span", { "aria-hidden": "true", children: " *" })] }), _jsx("input", { ...props, id: fieldId, className: cn("ui-input", error && "ui-input--error"), "aria-invalid": !!error, "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined }), hint && _jsx("small", { id: hintId, className: "ui-hint", children: hint }), error && _jsx("small", { id: errorId, className: "ui-error", children: error })] });
}
export function TextAreaField({ label, hint, error, id, className, ...props }) {
    const generated = React.useId();
    const fieldId = id ?? generated;
    return _jsxs("div", { className: cn("ui-field", className), children: [_jsx("label", { className: "ui-label", htmlFor: fieldId, children: label }), _jsx("textarea", { ...props, id: fieldId, className: cn("ui-textarea", error && "ui-input--error"), "aria-invalid": !!error, "aria-describedby": [hint ? `${fieldId}-hint` : "", error ? `${fieldId}-error` : ""].filter(Boolean).join(" ") || undefined }), hint && _jsx("small", { id: `${fieldId}-hint`, className: "ui-hint", children: hint }), error && _jsx("small", { id: `${fieldId}-error`, className: "ui-error", children: error })] });
}
export function Checkbox({ label, className, ...props }) {
    return _jsxs("label", { className: cn("ui-checkbox", className), children: [_jsx("input", { ...props, type: "checkbox" }), _jsx("span", { children: label })] });
}
export function Switch({ label, checked, defaultChecked, onChange, disabled, className, ...props }) {
    return _jsxs("label", { className: cn("ui-switch", className), children: [_jsx("span", { children: label }), _jsx("input", { ...props, type: "checkbox", role: "switch", checked: checked, defaultChecked: defaultChecked, disabled: disabled, onChange: e => onChange?.(e.target.checked) }), _jsx("span", { className: "ui-switch__track", "aria-hidden": "true" })] });
}
//# sourceMappingURL=fields.js.map