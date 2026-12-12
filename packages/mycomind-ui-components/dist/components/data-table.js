import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
export function DataTable({ rows, columns, getRowId, pageSize = 10, emptyState, caption, className }) {
    const [sort, setSort] = React.useState(null);
    const [page, setPage] = React.useState(0);
    const sorted = React.useMemo(() => {
        if (!sort)
            return rows;
        const column = columns.find(item => item.key === sort.key);
        if (!column)
            return rows;
        return [...rows].sort((a, b) => {
            const av = column.accessor(a);
            const bv = column.accessor(b);
            const result = typeof av === "number" && typeof bv === "number" ? av - bv : String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true, sensitivity: "base" });
            return sort.direction === "asc" ? result : -result;
        });
    }, [rows, columns, sort]);
    const pages = Math.max(1, Math.ceil(sorted.length / Math.max(1, pageSize)));
    const currentPage = Math.min(page, pages - 1);
    const visible = sorted.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
    React.useEffect(() => { setPage(current => current === 0 ? current : 0); }, [rows]);
    const toggleSort = (key) => setSort(current => current?.key === key ? { key, direction: current.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" });
    return _jsxs("div", { className: cn("ui-data-table", className), children: [_jsx("div", { className: "ui-data-table__scroll", children: _jsxs("table", { children: [_jsx("caption", { className: "ui-sr-only", children: caption ?? "Data table" }), _jsx("thead", { children: _jsx("tr", { children: columns.map(column => _jsx("th", { scope: "col", "aria-sort": sort?.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : undefined, className: cn(`is-${column.align ?? "start"}`, column.className), children: column.sortable ? _jsxs("button", { type: "button", className: "ui-data-table__sort", onClick: () => toggleSort(column.key), "aria-label": `Sort by ${String(column.header)}`, children: [column.header, _jsx("span", { "aria-hidden": "true", children: sort?.key === column.key ? (sort.direction === "asc" ? " ↑" : " ↓") : " ↕" })] }) : column.header }, column.key)) }) }), _jsx("tbody", { children: visible.map(row => _jsx("tr", { children: columns.map(column => _jsx("td", { className: cn(`is-${column.align ?? "start"}`, column.className), children: column.cell ? column.cell(row) : String(column.accessor(row) ?? "—") }, column.key)) }, getRowId(row))) })] }) }), rows.length === 0 ? (emptyState ?? _jsx("p", { className: "ui-data-table__empty", children: "No records found." })) : _jsxs("div", { className: "ui-data-table__footer", children: [_jsxs("span", { "aria-live": "polite", children: ["Showing ", currentPage * pageSize + 1, "\u2013", Math.min((currentPage + 1) * pageSize, rows.length), " of ", rows.length] }), _jsxs("div", { children: [_jsx("button", { type: "button", onClick: () => setPage(p => Math.max(0, p - 1)), disabled: currentPage === 0, children: "Previous" }), _jsxs("span", { children: ["Page ", currentPage + 1, " of ", pages] }), _jsx("button", { type: "button", onClick: () => setPage(p => Math.min(pages - 1, p + 1)), disabled: currentPage >= pages - 1, children: "Next" })] })] })] });
}
//# sourceMappingURL=data-table.js.map