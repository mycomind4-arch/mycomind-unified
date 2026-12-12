import * as React from "react";
import { cn } from "../utils/cn.js";

export interface WorkflowStepItem { id: string; title: string; description?: string; status?: "complete" | "current" | "upcoming" | "error" }
export function StepProgress({ steps, activeIndex, onStepClick, orientation = "horizontal", className }: { steps: WorkflowStepItem[]; activeIndex: number; onStepClick?: (index: number) => void; orientation?: "horizontal" | "vertical"; className?: string }) {
  return <ol aria-label="Workflow progress" className={cn("ui-step-progress", `ui-step-progress--${orientation}`, className)}>{steps.map((step, index) => {
    const status = step.status ?? (index < activeIndex ? "complete" : index === activeIndex ? "current" : "upcoming");
    const content = <><span className="ui-step-progress__marker" aria-hidden="true">{status === "complete" ? "✓" : status === "error" ? "!" : index + 1}</span><span className="ui-step-progress__copy"><strong>{step.title}</strong>{step.description && <small>{step.description}</small>}</span></>;
    return <li key={step.id} className={cn("ui-step-progress__step", `is-${status}`)} aria-current={status === "current" ? "step" : undefined}>{onStepClick && status !== "upcoming" ? <button type="button" onClick={() => onStepClick(index)} className="ui-step-progress__action">{content}</button> : <div className="ui-step-progress__action">{content}</div>}</li>;
  })}</ol>;
}
export interface TimelineItem { id: string; title: string; description?: React.ReactNode; date?: string; tone?: "neutral" | "info" | "success" | "warning" | "danger" }
export function Timeline({ items, className, label = "Activity timeline" }: { items: TimelineItem[]; className?: string; label?: string }) {
  return <ol aria-label={label} className={cn("ui-timeline", className)}>{items.map(item => <li key={item.id} className={cn("ui-timeline__item", `is-${item.tone ?? "neutral"}`)}><span className="ui-timeline__marker" aria-hidden="true" /><div className="ui-timeline__body"><div className="ui-timeline__heading"><strong>{item.title}</strong>{item.date && <time>{item.date}</time>}</div>{item.description && <div className="ui-timeline__description">{item.description}</div>}</div></li>)}</ol>;
}
export function StatCard({ label, value, detail, trend, tone = "neutral", className }: { label: string; value: React.ReactNode; detail?: string; trend?: string; tone?: "neutral" | "success" | "warning" | "danger"; className?: string }) {
  return <section className={cn("ui-stat-card", className)}><div className="ui-stat-card__label">{label}</div><div className="ui-stat-card__value">{value}</div><div className="ui-stat-card__footer">{detail && <span>{detail}</span>}{trend && <span className={`ui-stat-card__trend is-${tone}`}>{trend}</span>}</div></section>;
}
