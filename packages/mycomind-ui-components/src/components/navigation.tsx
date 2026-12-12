import * as React from "react";
import { cn } from "../utils/cn.js";

export function AppShell({ sidebar, header, children, className }: { sidebar?: React.ReactNode; header?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <div className={cn("ui-app-shell", className)}>{sidebar && <aside className="ui-app-shell__sidebar">{sidebar}</aside>}<div className="ui-app-shell__main">{header && <header className="ui-app-shell__header">{header}</header>}<main className="ui-app-shell__content">{children}</main></div></div>;
}
export function Sidebar({ brand, children, footer, className }: { brand?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; className?: string }) {
  return <nav aria-label="Main navigation" className={cn("ui-sidebar", className)}>{brand && <div className="ui-sidebar__brand">{brand}</div>}<div className="ui-sidebar__items">{children}</div>{footer && <div className="ui-sidebar__footer">{footer}</div>}</nav>;
}
export function NavItem({ href, active = false, icon, children, onClick, className }: { href?: string; active?: boolean; icon?: React.ReactNode; children: React.ReactNode; onClick?: () => void; className?: string }) {
  const classes = cn("ui-nav-item", active && "is-active", className);
  return href ? <a href={href} aria-current={active ? "page" : undefined} className={classes}>{icon && <span aria-hidden="true">{icon}</span>}<span>{children}</span></a> : <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={classes}>{icon && <span aria-hidden="true">{icon}</span>}<span>{children}</span></button>;
}

export interface TabItem { id: string; label: React.ReactNode; content: React.ReactNode; disabled?: boolean }
export function Tabs({ items, value, defaultValue, onChange, ariaLabel = "Tabs", className }: { items: TabItem[]; value?: string; defaultValue?: string; onChange?: (id: string) => void; ariaLabel?: string; className?: string }) {
  const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.id ?? "");
  const active = value ?? internal;
  const select = (id: string) => { if (value === undefined) setInternal(id); onChange?.(id); };
  const refs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items.filter(item => !item.disabled);
  const move = (current: string, direction: number) => {
    const index = enabled.findIndex(item => item.id === current);
    const next = enabled[(index + direction + enabled.length) % enabled.length];
    if (next) { select(next.id); refs.current[items.findIndex(item => item.id === next.id)]?.focus(); }
  };
  const selected = items.find(item => item.id === active) ?? enabled[0];
  return <div className={cn("ui-tabs", className)}><div role="tablist" aria-label={ariaLabel} className="ui-tabs__list">{items.map((item, index) => <button key={item.id} ref={node => { refs.current[index] = node; }} type="button" role="tab" id={`tab-${item.id}`} aria-controls={`panel-${item.id}`} aria-selected={item.id === selected?.id} tabIndex={item.id === selected?.id ? 0 : -1} disabled={item.disabled} className="ui-tabs__tab" onClick={() => select(item.id)} onKeyDown={event => { if (event.key === "ArrowRight") { event.preventDefault(); move(item.id, 1); } if (event.key === "ArrowLeft") { event.preventDefault(); move(item.id, -1); } }}>{item.label}</button>)}</div>{selected && <section role="tabpanel" id={`panel-${selected.id}`} aria-labelledby={`tab-${selected.id}`} tabIndex={0} className="ui-tabs__panel">{selected.content}</section>}</div>;
}
