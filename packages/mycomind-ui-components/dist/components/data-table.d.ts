import * as React from "react";
export interface DataColumn<T> {
    key: string;
    header: React.ReactNode;
    accessor: (row: T) => unknown;
    cell?: (row: T) => React.ReactNode;
    sortable?: boolean;
    align?: "start" | "center" | "end";
    className?: string;
}
export declare function DataTable<T>({ rows, columns, getRowId, pageSize, emptyState, caption, className }: {
    rows: T[];
    columns: DataColumn<T>[];
    getRowId: (row: T) => string;
    pageSize?: number;
    emptyState?: React.ReactNode;
    caption?: string;
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=data-table.d.ts.map