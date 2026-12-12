import * as React from "react";
import { cn } from "../utils/cn.js";

export interface UploadFile { file: File; errors: string[] }
export function FileDropzone({ onFiles, accept, multiple = true, maxSizeBytes, disabled = false, label = "Add files", description = "Drag files here or browse", className }: { onFiles: (files: UploadFile[]) => void; accept?: string; multiple?: boolean; maxSizeBytes?: number; disabled?: boolean; label?: string; description?: string; className?: string }) {
  const [dragging, setDragging] = React.useState(false); const input = React.useRef<HTMLInputElement>(null);
  const process = (list: FileList | File[]) => { const files = Array.from(list).map(file => ({ file, errors: maxSizeBytes && file.size > maxSizeBytes ? [`File exceeds maximum size of ${Math.round(maxSizeBytes / 1024 / 1024)} MB`] : [] })); onFiles(files); };
  return <div className={cn("ui-file-dropzone", dragging && "is-dragging", disabled && "is-disabled", className)} onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); if (!disabled) process(event.dataTransfer.files); }}><input ref={input} type="file" accept={accept} multiple={multiple} disabled={disabled} className="ui-sr-only" aria-label={label} onChange={event => { if (event.target.files) process(event.target.files); event.target.value = ""; }} /><div><strong>{label}</strong><p>{description}</p><button type="button" disabled={disabled} onClick={() => input.current?.click()}>Browse files</button></div></div>;
}

export function DocumentWorkspace({ toolbar, viewer, inspector, className }: { toolbar?: React.ReactNode; viewer: React.ReactNode; inspector?: React.ReactNode; className?: string }) {
  return <section className={cn("ui-document-workspace", className)}><header className="ui-document-workspace__toolbar">{toolbar}</header><div className="ui-document-workspace__body"><main className="ui-document-workspace__viewer" aria-label="Document viewer">{viewer}</main>{inspector && <aside className="ui-document-workspace__inspector" aria-label="Document inspector">{inspector}</aside>}</div></section>;
}

export function DocumentPageList({ pages, selectedPage, onSelect }: { pages: Array<{ id: string; label: string; thumbnail?: React.ReactNode }>; selectedPage: string; onSelect: (id: string) => void }) {
  return <nav className="ui-document-pages" aria-label="Document pages">{pages.map((page, index) => <button key={page.id} type="button" aria-current={page.id === selectedPage ? "page" : undefined} className={page.id === selectedPage ? "is-active" : undefined} onClick={() => onSelect(page.id)}><span className="ui-document-pages__thumb">{page.thumbnail ?? <span>{index + 1}</span>}</span><span>{page.label}</span></button>)}</nav>;
}

export function ReviewNote({ author, date, children, tone = "neutral" }: { author: string; date?: string; children: React.ReactNode; tone?: "neutral" | "warning" | "success" }) {
  return <article className={cn("ui-review-note", `is-${tone}`)}><header><strong>{author}</strong>{date && <time>{date}</time>}</header><div>{children}</div></article>;
}
