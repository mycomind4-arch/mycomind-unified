import * as React from "react";
export interface WorkspaceNavItem {
    id: string;
    label: string;
    icon?: React.ReactNode;
    href?: string;
    active?: boolean;
    badge?: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
}
export interface WorkspaceNavSection {
    id: string;
    label: string;
    items: WorkspaceNavItem[];
}
export interface WorkspaceShellProps {
    brand: React.ReactNode;
    sections: WorkspaceNavSection[];
    children: React.ReactNode;
    header?: React.ReactNode;
    footer?: React.ReactNode;
    collapsed?: boolean;
    defaultCollapsed?: boolean;
    onCollapsedChange?: (collapsed: boolean) => void;
    collapseLabel?: string;
    onSidebarMouseEnter?: () => void;
    onSidebarMouseLeave?: () => void;
    className?: string;
}
/**
 * A compact, collapsible MycoMind workspace frame.
 * Navigation and routing remain owned by the host application.
 */
export declare function WorkspaceShell({ brand, sections, children, header, footer, collapsed, defaultCollapsed, onCollapsedChange, collapseLabel, onSidebarMouseEnter, onSidebarMouseLeave, className, }: WorkspaceShellProps): React.JSX.Element;
//# sourceMappingURL=workspace-shell.d.ts.map