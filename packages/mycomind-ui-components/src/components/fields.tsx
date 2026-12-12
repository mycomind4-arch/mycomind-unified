import * as React from "react";
import { cn } from "../utils/cn.js";

type FieldBase = { label: string; hint?: string; error?: string; id?: string; className?: string };
export interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "id">, FieldBase {}
export function TextField({ label, hint, error, id, className, ...props }: TextFieldProps) {
  const generated = React.useId(); const fieldId = id ?? generated; const hintId = hint ? `${fieldId}-hint` : undefined; const errorId = error ? `${fieldId}-error` : undefined;
  return <div className={cn("ui-field", className)}><label className="ui-label" htmlFor={fieldId}>{label}{props.required && <span aria-hidden="true"> *</span>}</label>
    <input {...props} id={fieldId} className={cn("ui-input", error && "ui-input--error")} aria-invalid={!!error} aria-describedby={[hintId,errorId].filter(Boolean).join(" ") || undefined} />
    {hint && <small id={hintId} className="ui-hint">{hint}</small>}{error && <small id={errorId} className="ui-error">{error}</small>}</div>;
}
export interface TextAreaFieldProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id">, FieldBase {}
export function TextAreaField({ label, hint, error, id, className, ...props }: TextAreaFieldProps) {
  const generated = React.useId(); const fieldId = id ?? generated;
  return <div className={cn("ui-field", className)}><label className="ui-label" htmlFor={fieldId}>{label}</label>
    <textarea {...props} id={fieldId} className={cn("ui-textarea", error && "ui-input--error")} aria-invalid={!!error} aria-describedby={[hint ? `${fieldId}-hint` : "", error ? `${fieldId}-error` : ""].filter(Boolean).join(" ") || undefined} />
    {hint && <small id={`${fieldId}-hint`} className="ui-hint">{hint}</small>}{error && <small id={`${fieldId}-error`} className="ui-error">{error}</small>}</div>;
}
export function Checkbox({ label, className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label: React.ReactNode }) {
  return <label className={cn("ui-checkbox", className)}><input {...props} type="checkbox" /><span>{label}</span></label>;
}
export function Switch({ label, checked, defaultChecked, onChange, disabled, className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & { label: string; onChange?: (checked: boolean) => void }) {
  return <label className={cn("ui-switch", className)}><span>{label}</span><input {...props} type="checkbox" role="switch" checked={checked} defaultChecked={defaultChecked} disabled={disabled} onChange={e => onChange?.(e.target.checked)} /><span className="ui-switch__track" aria-hidden="true" /></label>;
}
