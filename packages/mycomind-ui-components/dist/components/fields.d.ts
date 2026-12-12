import * as React from "react";
type FieldBase = {
    label: string;
    hint?: string;
    error?: string;
    id?: string;
    className?: string;
};
export interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "id">, FieldBase {
}
export declare function TextField({ label, hint, error, id, className, ...props }: TextFieldProps): React.JSX.Element;
export interface TextAreaFieldProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id">, FieldBase {
}
export declare function TextAreaField({ label, hint, error, id, className, ...props }: TextAreaFieldProps): React.JSX.Element;
export declare function Checkbox({ label, className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
    label: React.ReactNode;
}): React.JSX.Element;
export declare function Switch({ label, checked, defaultChecked, onChange, disabled, className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & {
    label: string;
    onChange?: (checked: boolean) => void;
}): React.JSX.Element;
export {};
//# sourceMappingURL=fields.d.ts.map