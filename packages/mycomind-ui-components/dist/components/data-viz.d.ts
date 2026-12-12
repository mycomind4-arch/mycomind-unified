import * as React from "react";
export interface ChartDatum {
    label: string;
    value: number;
}
export declare function Sparkline({ data, label, valueSuffix, className }: {
    data: ChartDatum[];
    label: string;
    valueSuffix?: string;
    className?: string;
}): React.JSX.Element;
export declare function BarChart({ data, label, valueSuffix, className }: {
    data: ChartDatum[];
    label: string;
    valueSuffix?: string;
    className?: string;
}): React.JSX.Element;
export interface FilterOption {
    value: string;
    label: string;
}
export declare function SearchInput({ value, onChange, placeholder, label, className }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    label?: string;
    className?: string;
}): React.JSX.Element;
export declare function FilterBar({ filters, values, onChange, onClear, className }: {
    filters: Array<{
        key: string;
        label: string;
        options: FilterOption[];
    }>;
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
    onClear?: () => void;
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=data-viz.d.ts.map