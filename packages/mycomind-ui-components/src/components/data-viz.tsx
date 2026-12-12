import * as React from "react";
import { cn } from "../utils/cn.js";

export interface ChartDatum { label: string; value: number }
export function Sparkline({ data, label, valueSuffix = "", className }: { data: ChartDatum[]; label: string; valueSuffix?: string; className?: string }) {
  const values = data.map(item => item.value).filter(Number.isFinite);
  if (values.length < 2) return <span className={cn("ui-sparkline-empty", className)} aria-label={label}>Not enough data</span>;
  const min = Math.min(...values); const max = Math.max(...values); const range = max - min || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${36 - ((value - min) / range) * 32}`).join(" ");
  const last = values[values.length - 1];
  return <svg className={cn("ui-sparkline", className)} viewBox="0 0 100 40" role="img" aria-label={`${label}. Latest value ${last}${valueSuffix}; range ${min} to ${max}${valueSuffix}`}><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}
export function BarChart({ data, label, valueSuffix = "", className }: { data: ChartDatum[]; label: string; valueSuffix?: string; className?: string }) {
  const max = Math.max(1, ...data.map(item => Number.isFinite(item.value) ? Math.max(0, item.value) : 0));
  return <figure className={cn("ui-bar-chart", className)}><figcaption>{label}</figcaption><div role="list" aria-label={label} className="ui-bar-chart__rows">{data.map(item => { const value = Number.isFinite(item.value) ? item.value : 0; return <div role="listitem" key={item.label} className="ui-bar-chart__row"><span className="ui-bar-chart__label">{item.label}</span><span className="ui-bar-chart__track"><span style={{ width: `${Math.max(0, value) / max * 100}%` }} /></span><span className="ui-bar-chart__value">{value}{valueSuffix}</span></div>; })}</div></figure>;
}
export interface FilterOption { value: string; label: string }
export function SearchInput({ value, onChange, placeholder = "Search…", label = "Search", className }: { value: string; onChange: (value: string) => void; placeholder?: string; label?: string; className?: string }) {
  return <label className={cn("ui-search-input", className)}><span className="ui-sr-only">{label}</span><span aria-hidden="true">⌕</span><input type="search" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} /></label>;
}
export function FilterBar({ filters, values, onChange, onClear, className }: { filters: Array<{ key: string; label: string; options: FilterOption[] }>; values: Record<string, string>; onChange: (key: string, value: string) => void; onClear?: () => void; className?: string }) {
  const activeCount = Object.values(values).filter(Boolean).length;
  return <div className={cn("ui-filter-bar", className)}>{filters.map(filter => <label key={filter.key}><span>{filter.label}</span><select value={values[filter.key] ?? ""} onChange={event => onChange(filter.key, event.target.value)}><option value="">All</option>{filter.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}{onClear && activeCount > 0 && <button type="button" onClick={onClear}>Clear filters ({activeCount})</button>}</div>;
}
