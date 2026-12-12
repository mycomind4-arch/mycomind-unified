export interface ApprovalCardElementOptions {
  title: string;
  description?: string;
  details?: string;
  timestamp?: string;
  approveLabel?: string;
  rejectLabel?: string;
  onApprove: () => void | Promise<void>;
  onReject: () => void | Promise<void>;
}

const HTMLElementBase = (typeof HTMLElement === "undefined" ? class {} : HTMLElement) as typeof HTMLElement;

export class ApprovalCardElement extends HTMLElementBase {
  private options?: ApprovalCardElementOptions;

  configure(options: ApprovalCardElementOptions): void {
    this.options = options;
    this.render();
  }

  connectedCallback(): void {
    this.render();
  }

  private render(): void {
    if (!this.options || typeof document === "undefined") return;
    const options = this.options;
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host{display:block;margin:0 0 9px;color:#e6edff;font:12px/1.5 Inter,system-ui,sans-serif}
      article{display:grid;gap:9px;padding:12px;border:1px solid rgba(238,183,104,.3);border-radius:10px;background:linear-gradient(145deg,rgba(199,145,65,.1),rgba(255,255,255,.025));box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
      h4{margin:0;color:#f2d49e;font-size:10px;letter-spacing:.06em;text-transform:uppercase}
      p{margin:0;color:#aab8d6;font-size:10px;line-height:1.6}
      pre{max-height:145px;overflow:auto;margin:0;padding:9px;border:1px solid rgba(120,143,207,.18);border-radius:7px;background:rgba(2,5,16,.68);color:#c9d8f6;font:9px/1.6 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
      time{color:#8092b8;font-size:8px}
      footer{display:flex;gap:8px;flex-wrap:wrap}
      button{padding:8px 11px;border:1px solid rgba(88,220,174,.3);border-radius:7px;background:rgba(55,170,125,.12);color:#a6f2d6;font:600 9px Inter,system-ui,sans-serif;cursor:pointer}
      button.reject{border-color:rgba(255,133,153,.35);background:rgba(143,55,85,.18);color:#f0b5c3}
      button:disabled{opacity:.5;cursor:wait}
    `;
    const article = document.createElement("article");
    const title = document.createElement("h4");
    title.textContent = options.title;
    article.append(title);
    if (options.description) {
      const description = document.createElement("p");
      description.textContent = options.description;
      article.append(description);
    }
    if (options.details) {
      const details = document.createElement("pre");
      details.textContent = options.details;
      article.append(details);
    }
    if (options.timestamp) {
      const timestamp = document.createElement("time");
      timestamp.textContent = options.timestamp;
      article.append(timestamp);
    }
    const footer = document.createElement("footer");
    const reject = document.createElement("button");
    reject.className = "reject";
    reject.textContent = options.rejectLabel ?? "Deny";
    const approve = document.createElement("button");
    approve.textContent = options.approveLabel ?? "Approve this action";
    const run = async (button: HTMLButtonElement, action: () => void | Promise<void>) => {
      reject.disabled = true;
      approve.disabled = true;
      try { await action(); } catch (error) {
        reject.disabled = false;
        approve.disabled = false;
        this.dispatchEvent(new CustomEvent("approval-error", { detail: error, bubbles: true }));
      }
    };
    reject.addEventListener("click", () => void run(reject, options.onReject));
    approve.addEventListener("click", () => void run(approve, options.onApprove));
    footer.append(reject, approve);
    article.append(footer);
    root.replaceChildren(style, article);
  }
}

if (typeof customElements !== "undefined" && !customElements.get("mycomind-approval-card")) {
  customElements.define("mycomind-approval-card", ApprovalCardElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "mycomind-approval-card": ApprovalCardElement;
  }
}
