import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn } from "../utils/cn.js";
export function ChatMessageList({ messages, emptyState = "Start a conversation", className }) {
    const bottom = React.useRef(null);
    React.useEffect(() => { bottom.current?.scrollIntoView?.({ block: "end" }); }, [messages]);
    return _jsxs("div", { className: cn("ui-chat-messages", className), "aria-label": "Conversation", "aria-live": "polite", children: [messages.length === 0 ? _jsx("div", { className: "ui-chat-empty", children: emptyState }) : messages.map(message => _jsxs("article", { className: cn("ui-chat-message", `is-${message.role}`, message.status === "error" && "is-error"), children: [_jsx("div", { className: "ui-chat-message__role", children: message.role === "user" ? "You" : message.role === "assistant" ? "Assistant" : message.role === "tool" ? "Tool" : "System" }), _jsxs("div", { className: "ui-chat-message__content", children: [message.content, message.status === "streaming" && _jsx("span", { className: "ui-chat-cursor", "aria-label": "Generating", children: "\u258B" })] }), message.timestamp && _jsx("time", { className: "ui-chat-message__time", children: message.timestamp })] }, message.id)), _jsx("div", { ref: bottom })] });
}
export function ChatComposer({ onSend, placeholder = "Message…", disabled = false, sendLabel = "Send" }) {
    const [value, setValue] = React.useState("");
    const submit = (event) => { event.preventDefault(); const message = value.trim(); if (!message || disabled)
        return; onSend(message); setValue(""); };
    return _jsxs("form", { className: "ui-chat-composer", onSubmit: submit, children: [_jsx("label", { className: "ui-sr-only", htmlFor: "ui-chat-composer-input", children: "Your message" }), _jsx("textarea", { id: "ui-chat-composer-input", rows: 2, value: value, disabled: disabled, placeholder: placeholder, onChange: event => setValue(event.target.value), onKeyDown: event => { if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                } } }), _jsx("button", { type: "submit", disabled: disabled || !value.trim(), children: sendLabel }), _jsx("small", { children: "Enter to send \u00B7 Shift+Enter for a new line" })] });
}
export function AgentActivity({ tasks, title = "Agent activity" }) {
    return _jsxs("section", { className: "ui-agent-activity", "aria-label": title, children: [_jsx("h3", { children: title }), _jsx("ol", { children: tasks.map(task => _jsxs("li", { className: `is-${task.status}`, children: [_jsx("span", { className: "ui-agent-activity__status", "aria-hidden": "true", children: task.status === "complete" ? "✓" : task.status === "failed" ? "!" : task.status === "running" ? "…" : "○" }), _jsxs("div", { children: [_jsx("strong", { children: task.label }), task.detail && _jsx("p", { children: task.detail })] }), _jsx("span", { className: "ui-agent-activity__label", children: task.status })] }, task.id)) })] });
}
export function ApprovalCard({ title, description, details, onApprove, onReject, approveLabel = "Approve", rejectLabel = "Reject", disabled = false }) {
    return _jsxs("section", { className: "ui-approval-card", children: [_jsxs("div", { children: [_jsx("h3", { children: title }), description && _jsx("p", { children: description }), details && _jsx("div", { className: "ui-approval-card__details", children: details })] }), _jsxs("div", { className: "ui-approval-card__actions", children: [_jsx("button", { type: "button", disabled: disabled, onClick: onReject, className: "ui-button ui-button--secondary", children: rejectLabel }), _jsx("button", { type: "button", disabled: disabled, onClick: onApprove, className: "ui-button", children: approveLabel })] })] });
}
//# sourceMappingURL=ai.js.map