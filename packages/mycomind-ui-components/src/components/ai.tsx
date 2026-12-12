import * as React from "react";
import { cn } from "../utils/cn.js";

export interface ChatMessage { id: string; role: "user" | "assistant" | "system" | "tool"; content: React.ReactNode; timestamp?: string; status?: "streaming" | "complete" | "error" }
export function ChatMessageList({ messages, emptyState = "Start a conversation", className }: { messages: ChatMessage[]; emptyState?: React.ReactNode; className?: string }) {
  const bottom = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { bottom.current?.scrollIntoView?.({ block: "end" }); }, [messages]);
  return <div className={cn("ui-chat-messages", className)} aria-label="Conversation" aria-live="polite">{messages.length === 0 ? <div className="ui-chat-empty">{emptyState}</div> : messages.map(message => <article key={message.id} className={cn("ui-chat-message", `is-${message.role}`, message.status === "error" && "is-error")}><div className="ui-chat-message__role">{message.role === "user" ? "You" : message.role === "assistant" ? "Assistant" : message.role === "tool" ? "Tool" : "System"}</div><div className="ui-chat-message__content">{message.content}{message.status === "streaming" && <span className="ui-chat-cursor" aria-label="Generating">▋</span>}</div>{message.timestamp && <time className="ui-chat-message__time">{message.timestamp}</time>}</article>)}<div ref={bottom} /></div>;
}

export function ChatComposer({ onSend, placeholder = "Message…", disabled = false, sendLabel = "Send" }: { onSend: (message: string) => void; placeholder?: string; disabled?: boolean; sendLabel?: string }) {
  const [value, setValue] = React.useState("");
  const submit = (event: React.FormEvent) => { event.preventDefault(); const message = value.trim(); if (!message || disabled) return; onSend(message); setValue(""); };
  return <form className="ui-chat-composer" onSubmit={submit}><label className="ui-sr-only" htmlFor="ui-chat-composer-input">Your message</label><textarea id="ui-chat-composer-input" rows={2} value={value} disabled={disabled} placeholder={placeholder} onChange={event => setValue(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} /><button type="submit" disabled={disabled || !value.trim()}>{sendLabel}</button><small>Enter to send · Shift+Enter for a new line</small></form>;
}

export interface AgentTask { id: string; label: string; status: "pending" | "running" | "complete" | "failed"; detail?: string }
export function AgentActivity({ tasks, title = "Agent activity" }: { tasks: AgentTask[]; title?: string }) {
  return <section className="ui-agent-activity" aria-label={title}><h3>{title}</h3><ol>{tasks.map(task => <li key={task.id} className={`is-${task.status}`}><span className="ui-agent-activity__status" aria-hidden="true">{task.status === "complete" ? "✓" : task.status === "failed" ? "!" : task.status === "running" ? "…" : "○"}</span><div><strong>{task.label}</strong>{task.detail && <p>{task.detail}</p>}</div><span className="ui-agent-activity__label">{task.status}</span></li>)}</ol></section>;
}

export function ApprovalCard({ title, description, details, onApprove, onReject, approveLabel = "Approve", rejectLabel = "Reject", disabled = false }: { title: string; description?: string; details?: React.ReactNode; onApprove: () => void; onReject: () => void; approveLabel?: string; rejectLabel?: string; disabled?: boolean }) {
  return <section className="ui-approval-card"><div><h3>{title}</h3>{description && <p>{description}</p>}{details && <div className="ui-approval-card__details">{details}</div>}</div><div className="ui-approval-card__actions"><button type="button" disabled={disabled} onClick={onReject} className="ui-button ui-button--secondary">{rejectLabel}</button><button type="button" disabled={disabled} onClick={onApprove} className="ui-button">{approveLabel}</button></div></section>;
}
