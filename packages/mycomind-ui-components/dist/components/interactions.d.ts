import * as React from "react";
export interface MenuItem {
    id: string;
    label: React.ReactNode;
    onSelect: () => void;
    disabled?: boolean;
    destructive?: boolean;
}
export declare function DropdownMenu({ label, items, align }: {
    label: React.ReactNode;
    items: MenuItem[];
    align?: "start" | "end";
}): React.JSX.Element;
export declare function Tooltip({ content, children, side }: {
    content: string;
    children: React.ReactNode;
    side?: "top" | "right" | "bottom" | "left";
}): React.JSX.Element;
export declare function Popover({ trigger, children, align, label }: {
    trigger: React.ReactNode;
    children: React.ReactNode;
    align?: "start" | "end";
    label?: string;
}): React.JSX.Element;
export declare function Drawer({ open, onClose, title, children, side, footer }: {
    open: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    side?: "left" | "right";
    footer?: React.ReactNode;
}): React.ReactPortal | null;
export interface CommandItem {
    id: string;
    label: string;
    description?: string;
    keywords?: string[];
    onSelect: () => void;
    disabled?: boolean;
}
export declare function CommandPalette({ items, placeholder, shortcut }: {
    items: CommandItem[];
    placeholder?: string;
    shortcut?: boolean;
}): React.JSX.Element;
//# sourceMappingURL=interactions.d.ts.map