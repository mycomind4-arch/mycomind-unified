import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
export function FileDropzone({ onFiles, accept, multiple = true, maxSizeBytes, disabled = false, label = "Add files", description = "Drag files here or browse", className }) {
    const [dragging, setDragging] = React.useState(false);
    const input = React.useRef(null);
    const process = (list) => { const files = Array.from(list).map(file => ({ file, errors: maxSizeBytes && file.size > maxSizeBytes ? [`File exceeds maximum size of ${Math.round(maxSizeBytes / 1024 / 1024)} MB`] : [] })); onFiles(files); };
    return _jsxs("div", { className: cn("ui-file-dropzone", dragging && "is-dragging", disabled && "is-disabled", className), onDragOver: event => { event.preventDefault(); if (!disabled)
            setDragging(true); }, onDragLeave: () => setDragging(false), onDrop: event => { event.preventDefault(); setDragging(false); if (!disabled)
            process(event.dataTransfer.files); }, children: [_jsx("input", { ref: input, type: "file", accept: accept, multiple: multiple, disabled: disabled, className: "ui-sr-only", "aria-label": label, onChange: event => { if (event.target.files)
                    process(event.target.files); event.target.value = ""; } }), _jsxs("div", { children: [_jsx("strong", { children: label }), _jsx("p", { children: description }), _jsx("button", { type: "button", disabled: disabled, onClick: () => input.current?.click(), children: "Browse files" })] })] });
}
export function DocumentWorkspace({ toolbar, viewer, inspector, className }) {
    return _jsxs("section", { className: cn("ui-document-workspace", className), children: [_jsx("header", { className: "ui-document-workspace__toolbar", children: toolbar }), _jsxs("div", { className: "ui-document-workspace__body", children: [_jsx("main", { className: "ui-document-workspace__viewer", "aria-label": "Document viewer", children: viewer }), inspector && _jsx("aside", { className: "ui-document-workspace__inspector", "aria-label": "Document inspector", children: inspector })] })] });
}
export function DocumentPageList({ pages, selectedPage, onSelect }) {
    return _jsx("nav", { className: "ui-document-pages", "aria-label": "Document pages", children: pages.map((page, index) => _jsxs("button", { type: "button", "aria-current": page.id === selectedPage ? "page" : undefined, className: page.id === selectedPage ? "is-active" : undefined, onClick: () => onSelect(page.id), children: [_jsx("span", { className: "ui-document-pages__thumb", children: page.thumbnail ?? _jsx("span", { children: index + 1 }) }), _jsx("span", { children: page.label })] }, page.id)) });
}
export function ReviewNote({ author, date, children, tone = "neutral" }) {
    return _jsxs("article", { className: cn("ui-review-note", `is-${tone}`), children: [_jsxs("header", { children: [_jsx("strong", { children: author }), date && _jsx("time", { children: date })] }), _jsx("div", { children: children })] });
}
//# sourceMappingURL=documents.js.map