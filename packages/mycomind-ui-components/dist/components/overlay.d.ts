import * as React from "react";
export declare function Dialog({ open, onClose, title, description, children, footer, className }: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    className?: string;
}): React.ReactPortal | null;
//# sourceMappingURL=overlay.d.ts.map