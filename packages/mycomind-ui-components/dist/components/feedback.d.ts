import * as React from "react";
type ToastTone = "info" | "success" | "warning" | "danger";
export interface ToastInput {
    title: string;
    description?: string;
    tone?: ToastTone;
    duration?: number;
}
interface ToastContextValue {
    addToast: (toast: ToastInput) => string;
    dismissToast: (id: string) => void;
}
export declare function useToast(): ToastContextValue;
export declare function ToastProvider({ children, position }: {
    children: React.ReactNode;
    position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}): React.JSX.Element;
export declare function Progress({ value, max, label, showValue, className }: {
    value: number;
    max?: number;
    label: string;
    showValue?: boolean;
    className?: string;
}): React.JSX.Element;
export {};
//# sourceMappingURL=feedback.d.ts.map