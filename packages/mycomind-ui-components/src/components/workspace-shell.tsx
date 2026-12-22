import * as React from "react";
import { cn } from "../utils/cn.js";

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
export function WorkspaceShell({
  brand,
  sections,
  children,
  header,
  footer,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  collapseLabel = "Workspace navigation",
  onSidebarMouseEnter,
  onSidebarMouseLeave,
  className,
}: WorkspaceShellProps) {
  const [internalCollapsed, setInternalCollapsed] = React.useState(defaultCollapsed);
  const isCollapsed = collapsed ?? internalCollapsed;
  const navId = React.useId();

  const toggle = () => {
    const next = !isCollapsed;
    if (collapsed === undefined) setInternalCollapsed(next);
    onCollapsedChange?.(next);
  };

  return (
    <div className={cn("ui-workspace", isCollapsed && "is-collapsed", className)} data-ui-theme="dark">
      <aside className="ui-workspace__sidebar" onMouseEnter={onSidebarMouseEnter} onMouseLeave={onSidebarMouseLeave}>
        <div className="ui-workspace__brand-row">
          <div className="ui-workspace__brand" title={isCollapsed ? "MycoMind" : undefined}>{brand}</div>
          <button
            type="button"
            className="ui-workspace__collapse"
            onClick={toggle}
            aria-label={isCollapsed ? "Expand navigation" : "Collapse navigation"}
            aria-expanded={!isCollapsed}
            aria-controls={navId}
            title={isCollapsed ? "Expand navigation" : "Collapse navigation"}
          >
            <span aria-hidden="true">{isCollapsed ? "›" : "‹"}</span>
          </button>
        </div>

        <nav id={navId} className="ui-workspace__nav" aria-label={collapseLabel}>
          {sections.map((section) => (
            <section className="ui-workspace__section" key={section.id} aria-label={section.label}>
              {!isCollapsed && <h2 className="ui-workspace__section-label">{section.label}</h2>}
              <div className="ui-workspace__items">
                {section.items.map((item) => {
                  const content = (
                    <>
                      {item.icon && <span className="ui-workspace__icon" aria-hidden="true">{item.icon}</span>}
                      <span className="ui-workspace__item-label">{item.label}</span>
                      {item.badge != null && <span className="ui-workspace__item-badge">{item.badge}</span>}
                    </>
                  );
                  const common = {
                    className: cn("ui-workspace__item", item.active && "is-active", item.disabled && "is-disabled"),
                    title: isCollapsed ? item.label : undefined,
                    "aria-label": isCollapsed ? item.label : undefined,
                    "aria-disabled": item.disabled || undefined,
                  };
                  return item.href ? (
                    <a key={item.id} href={item.disabled ? undefined : item.href} {...common} aria-current={item.active ? "page" : undefined}>
                      {content}
                    </a>
                  ) : (
                    <button key={item.id} type="button" {...common} disabled={item.disabled} aria-pressed={item.active || undefined} onClick={item.onClick}>
                      {content}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>

        {footer && <div className="ui-workspace__footer">{footer}</div>}
      </aside>

      <div className="ui-workspace__main">
        {header && <header className="ui-workspace__header">{header}</header>}
        <div className="ui-workspace__content">{children}</div>
      </div>
    </div>
  );
}
