import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn.js";

export interface MenuItem { id: string; label: React.ReactNode; onSelect: () => void; disabled?: boolean; destructive?: boolean }
export function DropdownMenu({ label, items, align = "start" }: { label: React.ReactNode; items: MenuItem[]; align?: "start" | "end" }) {
  const [open, setOpen] = React.useState(false); const root = React.useRef<HTMLDivElement>(null); const first = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { if (!open) return; const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); } }; document.addEventListener("pointerdown", outside); document.addEventListener("keydown", key); first.current?.focus(); return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); }; }, [open]);
  return <div className="ui-dropdown" ref={root}><button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)}>{label}</button>{open && <div role="menu" className={cn("ui-dropdown__menu", `is-${align}`)}>{items.map((item, index) => <button key={item.id} ref={index === 0 ? first : undefined} type="button" role="menuitem" disabled={item.disabled} className={cn("ui-dropdown__item", item.destructive && "is-destructive")} onClick={() => { setOpen(false); item.onSelect(); }}>{item.label}</button>)}</div>}</div>;
}

export function Tooltip({ content, children, side = "top" }: { content: string; children: React.ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return <span className={cn("ui-tooltip", `ui-tooltip--${side}`)}><span tabIndex={0} className="ui-tooltip__trigger">{children}</span><span role="tooltip" className="ui-tooltip__content">{content}</span></span>;
}

export function Popover({ trigger, children, align = "start", label = "More information" }: { trigger: React.ReactNode; children: React.ReactNode; align?: "start" | "end"; label?: string }) {
  const [open, setOpen] = React.useState(false); const root = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (!open) return; const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; const key = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); }; document.addEventListener("pointerdown", outside); document.addEventListener("keydown", key); return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); }; }, [open]);
  return <div className="ui-popover" ref={root}><button type="button" aria-expanded={open} aria-label={label} onClick={() => setOpen(v => !v)}>{trigger}</button>{open && <div className={cn("ui-popover__panel", `is-${align}`)}>{children}</div>}</div>;
}

export function Drawer({ open, onClose, title, children, side = "right", footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; side?: "left" | "right"; footer?: React.ReactNode }) {
  const titleId = React.useId();
  React.useEffect(() => { if (!open) return; const previous = document.activeElement as HTMLElement | null; const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); }; document.addEventListener("keydown", key); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("keydown", key); document.body.style.overflow = ""; previous?.focus(); }; }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(<div className="ui-drawer-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn("ui-drawer", `ui-drawer--${side}`)}><header className="ui-drawer__header"><h2 id={titleId}>{title}</h2><button type="button" aria-label="Close panel" onClick={onClose}>×</button></header><div className="ui-drawer__body">{children}</div>{footer && <footer className="ui-drawer__footer">{footer}</footer>}</section></div>, document.body);
}

export interface CommandItem { id: string; label: string; description?: string; keywords?: string[]; onSelect: () => void; disabled?: boolean }
export function CommandPalette({ items, placeholder = "Type a command…", shortcut = true }: { items: CommandItem[]; placeholder?: string; shortcut?: boolean }) {
  const [open, setOpen] = React.useState(false); const [query, setQuery] = React.useState(""); const [active, setActive] = React.useState(0); const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (!shortcut) return; const key = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setOpen(true); } if (event.key === "Escape") setOpen(false); }; document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key); }, [shortcut]);
  React.useEffect(() => { if (open) { setQuery(""); setActive(0); input.current?.focus(); } }, [open]);
  const filtered = items.filter(item => !item.disabled && [item.label, item.description, ...(item.keywords ?? [])].join(" ").toLowerCase().includes(query.toLowerCase()));
  const choose = (item: CommandItem) => { setOpen(false); item.onSelect(); };
  if (!open || typeof document === "undefined") return <button type="button" className="ui-command-trigger" onClick={() => setOpen(true)}>⌘K Search</button>;
  return <>{createPortal(<div className="ui-command-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}><section role="dialog" aria-modal="true" aria-label="Command palette" className="ui-command"><input ref={input} value={query} onChange={event => { setQuery(event.target.value); setActive(0); }} placeholder={placeholder} aria-label="Search commands" onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); setActive(v => Math.min(v + 1, filtered.length - 1)); } if (event.key === "ArrowUp") { event.preventDefault(); setActive(v => Math.max(0, v - 1)); } if (event.key === "Enter" && filtered[active]) choose(filtered[active]); }} /><ul role="listbox">{filtered.map((item, index) => <li key={item.id}><button type="button" role="option" aria-selected={index === active} onMouseEnter={() => setActive(index)} onClick={() => choose(item)}><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</button></li>)}{filtered.length === 0 && <li className="ui-command__empty">No matching commands</li>}</ul></section></div>, document.body)}<button type="button" className="ui-command-trigger" onClick={() => setOpen(true)}>⌘K Search</button></>;
}
