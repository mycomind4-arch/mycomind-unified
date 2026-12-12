import * as React from "react";
export interface WorkflowStepItem {
    id: string;
    title: string;
    description?: string;
    status?: "complete" | "current" | "upcoming" | "error";
}
export declare function StepProgress({ steps, activeIndex, onStepClick, orientation, className }: {
    steps: WorkflowStepItem[];
    activeIndex: number;
    onStepClick?: (index: number) => void;
    orientation?: "horizontal" | "vertical";
    className?: string;
}): React.JSX.Element;
export interface TimelineItem {
    id: string;
    title: string;
    description?: React.ReactNode;
    date?: string;
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
}
export declare function Timeline({ items, className, label }: {
    items: TimelineItem[];
    className?: string;
    label?: string;
}): React.JSX.Element;
export declare function StatCard({ label, value, detail, trend, tone, className }: {
    label: string;
    value: React.ReactNode;
    detail?: string;
    trend?: string;
    tone?: "neutral" | "success" | "warning" | "danger";
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=workflow.d.ts.map