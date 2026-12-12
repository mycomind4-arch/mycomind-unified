import * as React from "react";
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md" | "lg";
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    fullWidth?: boolean;
}
export declare function Button({ variant, size, loading, fullWidth, disabled, className, children, ...props }: ButtonProps): React.JSX.Element;
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    label: string;
    size?: ButtonSize;
}
export declare function IconButton({ label, size, className, children, ...props }: IconButtonProps): React.JSX.Element;
export declare function Badge({ tone, className, ...props }: React.HTMLAttributes<HTMLSpanElement> & {
    tone?: "neutral" | "info" | "success" | "warning" | "danger";
}): React.JSX.Element;
export declare function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element;
export declare function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element;
export declare function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>): React.JSX.Element;
export declare function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element;
export declare function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): React.JSX.Element;
export declare function EmptyState({ title, description, action, className }: {
    title: string;
    description?: string;
    action?: React.ReactNode;
    className?: string;
}): React.JSX.Element;
export declare function Alert({ tone, title, children, className }: {
    tone?: "info" | "success" | "warning" | "danger";
    title?: string;
    children: React.ReactNode;
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=primitives.d.ts.map