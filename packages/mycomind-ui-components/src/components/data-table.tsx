import * as React from "react";
import { cn } from "../utils/cn.js";

export interface DataColumn<T> { key: string; header: React.ReactNode; accessor: (row: T) => unknown; cell?: (row: T) => React.ReactNode; sortable?: boolean; align?: "start" | "center" | "end"; className?: string }
export function DataTable<T>({ rows, columns, getRowId, pageSize = 10, emptyState, caption, className }: { rows: T[]; columns: DataColumn<T>[]; getRowId: (row: T) => string; pageSize?: number; emptyState?: React.ReactNode; caption?: string; className?: string }) {
  const [sort, setSort] = React.useState<{ key: string; direction: "asc" | "desc" } | null>(null);
  const [page, setPage] = React.useState(0);
  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const column = columns.find(item => item.key === sort.key);
    if (!column) return rows;
    return [...rows].sort((a, b) => {
      const av = column.accessor(a); const bv = column.accessor(b);
      const result = typeof av === "number" && typeof bv === "number" ? av - bv : String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sort.direction === "asc" ? result : -result;
    });
  }, [rows, columns, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / Math.max(1, pageSize)));
  const currentPage = Math.min(page, pages - 1);
  const visible = sorted.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  React.useEffect(() => { setPage(current => current === 0 ? current : 0); }, [rows]);
  const toggleSort = (key: string) => setSort(current => current?.key === key ? { key, direction: current.direction === "asc" ? "desc" : "asc" } : { key, direction: "asc" });
  return <div className={cn("ui-data-table", className)}><div className="ui-data-table__scroll"><table><caption className="ui-sr-only">{caption ?? "Data table"}</caption><thead><tr>{columns.map(column => <th key={column.key} scope="col" aria-sort={sort?.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : undefined} className={cn(`is-${column.align ?? "start"}`, column.className)}>{column.sortable ? <button type="button" className="ui-data-table__sort" onClick={() => toggleSort(column.key)} aria-label={`Sort by ${String(column.header)}`}>{column.header}<span aria-hidden="true">{sort?.key === column.key ? (sort.direction === "asc" ? " ↑" : " ↓") : " ↕"}</span></button> : column.header}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={getRowId(row)}>{columns.map(column => <td key={column.key} className={cn(`is-${column.align ?? "start"}`, column.className)}>{column.cell ? column.cell(row) : String(column.accessor(row) ?? "—")}</td>)}</tr>)}</tbody></table></div>{rows.length === 0 ? (emptyState ?? <p className="ui-data-table__empty">No records found.</p>) : <div className="ui-data-table__footer"><span aria-live="polite">Showing {currentPage * pageSize + 1}–{Math.min((currentPage + 1) * pageSize, rows.length)} of {rows.length}</span><div><button type="button" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={currentPage === 0}>Previous</button><span>Page {currentPage + 1} of {pages}</span><button type="button" onClick={() => setPage(p => Math.min(pages - 1, p + 1))} disabled={currentPage >= pages - 1}>Next</button></div></div>}</div>;
}
