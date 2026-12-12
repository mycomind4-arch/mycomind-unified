import * as React from "react";
export declare function AppShell({ sidebar, header, children, className }: {
    sidebar?: React.ReactNode;
    header?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}): React.JSX.Element;
export declare function Sidebar({ brand, children, footer, className }: {
    brand?: React.ReactNode;
    children: React.ReactNode;
    footer?: React.ReactNode;
    className?: string;
}): React.JSX.Element;
export declare function NavItem({ href, active, icon, children, onClick, className }: {
    href?: string;
    active?: boolean;
    icon?: React.ReactNode;
    children: React.ReactNode;
    onClick?: () => void;
    className?: string;
}): React.JSX.Element;
export interface TabItem {
    id: string;
    label: React.ReactNode;
    content: React.ReactNode;
    disabled?: boolean;
}
export declare function Tabs({ items, value, defaultValue, onChange, ariaLabel, className }: {
    items: TabItem[];
    value?: string;
    defaultValue?: string;
    onChange?: (id: string) => void;
    ariaLabel?: string;
    className?: string;
}): React.JSX.Element;
//# sourceMappingURL=navigation.d.ts.map