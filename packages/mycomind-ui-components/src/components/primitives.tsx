import * as React from "react";
import { cn } from "../utils/cn.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}
export function Button({ variant = "primary", size = "md", loading = false, fullWidth = false, disabled, className, children, ...props }: ButtonProps) {
  return <button {...props} disabled={disabled || loading} aria-busy={loading || undefined}
    className={cn("ui-button", `ui-button--${variant}`, `ui-button--${size}`, fullWidth && "ui-button--full", className)}>
    {loading && <span className="ui-spinner" aria-hidden="true" />}<span>{children}</span>
  </button>;
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: ButtonSize;
}
export function IconButton({ label, size = "md", className, children, ...props }: IconButtonProps) {
  return <button {...props} type={props.type ?? "button"} aria-label={label}
    className={cn("ui-icon-button", `ui-button--${size}`, className)}>{children}</button>;
}

export function Badge({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "info" | "success" | "warning" | "danger" }) {
  return <span {...props} className={cn("ui-badge", `ui-badge--${tone}`, className)} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <section {...props} className={cn("ui-card", className)} />;
}
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("ui-card__header", className)} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 {...props} className={cn("ui-card__title", className)} />;
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("ui-card__content", className)} />;
}
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} aria-hidden="true" className={cn("ui-skeleton", className)} />;
}
export function EmptyState({ title, description, action, className }: { title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return <div className={cn("ui-empty-state", className)} role="status"><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>;
}
export function Alert({ tone = "info", title, children, className }: { tone?: "info" | "success" | "warning" | "danger"; title?: string; children: React.ReactNode; className?: string }) {
  return <div role={tone === "danger" ? "alert" : "status"} className={cn("ui-alert", `ui-alert--${tone}`, className)}>{title && <strong>{title}</strong>}<div>{children}</div></div>;
}
