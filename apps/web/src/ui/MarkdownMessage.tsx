import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type MarkdownMessageProps = { content: string };

function isSafeHttpUrl(value?: string): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isVideoUrl(value?: string): value is string {
  return isSafeHttpUrl(value) && /\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(value);
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  return <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      a: ({ href, children }) => isVideoUrl(href)
        ? <video className="chat-markdown-video" src={href} controls preload="metadata" aria-label="Video preview" />
        : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
      img: ({ src, alt }) => <img className="chat-markdown-image" src={src} alt={alt || ''} loading="lazy" />,
      table: ({ children }) => <div className="chat-markdown-table-wrap"><table>{children}</table></div>
    }}
  >{content}</ReactMarkdown>;
}
