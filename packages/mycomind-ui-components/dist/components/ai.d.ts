import * as React from "react";
export interface ChatMessage {
    id: string;
    role: "user" | "assistant" | "system" | "tool";
    content: React.ReactNode;
    timestamp?: string;
    status?: "streaming" | "complete" | "error";
}
export declare function ChatMessageList({ messages, emptyState, className }: {
    messages: ChatMessage[];
    emptyState?: React.ReactNode;
    className?: string;
}): React.JSX.Element;
export declare function ChatComposer({ onSend, placeholder, disabled, sendLabel }: {
    onSend: (message: string) => void;
    placeholder?: string;
    disabled?: boolean;
    sendLabel?: string;
}): React.JSX.Element;
export interface AgentTask {
    id: string;
    label: string;
    status: "pending" | "running" | "complete" | "failed";
    detail?: string;
}
export declare function AgentActivity({ tasks, title }: {
    tasks: AgentTask[];
    title?: string;
}): React.JSX.Element;
export declare function ApprovalCard({ title, description, details, onApprove, onReject, approveLabel, rejectLabel, disabled }: {
    title: string;
    description?: string;
    details?: React.ReactNode;
    onApprove: () => void;
    onReject: () => void;
    approveLabel?: string;
    rejectLabel?: string;
    disabled?: boolean;
}): React.JSX.Element;
//# sourceMappingURL=ai.d.ts.map