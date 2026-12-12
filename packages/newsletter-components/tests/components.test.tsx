import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  AutomationSequence, CampaignApprovalPanel, CampaignComposer, CampaignMetricsPanel, CampaignStatusBadge,
  CsvImportPreview, DeliverabilityChecklist, EmailFooterSettingsForm, EmailHeaderPreview, EmailSizeWarning,
  EmailSubjectField, JourneyBuilderStepper, NewsletterArchiveGrid, NewsletterPreview, NewsletterTemplateGallery,
  SegmentBuilder, SignupFormPreview, SubscriberProfileCard, SubscriberTable, TestSendForm, UnsubscribePreferenceCenter
} from "../src/index.js";
import type { CampaignDraft, NewsletterSubscriber } from "../src/index.js";

const draft: CampaignDraft = { name: "Weekly digest", subject: "This week", preheader: "A short update", fromName: "Team", fromEmail: "team@example.com", audienceId: "all", scheduleAt: "", contentHtml: "<h1>Hello</h1>" };
const subscribers: NewsletterSubscriber[] = [
  { id: "1", email: "a@example.com", name: "Avery", status: "subscribed", tags: ["founders"] },
  { id: "2", email: "b@example.com", status: "unsubscribed", tags: ["readers"] }
];

describe("newsletter component package", () => {
  it("updates campaign fields and saves a draft", () => {
    const onChange = vi.fn(); const onSave = vi.fn();
    render(<CampaignComposer value={draft} audiences={[{ id: "all", name: "Everyone", subscriberCount: 2 }]} onChange={onChange} onSave={onSave} />);
    fireEvent.change(screen.getByLabelText("Email subject"), { target: { value: "New subject" } });
    expect(onChange).toHaveBeenCalledWith({ ...draft, subject: "New subject" });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("selects a template from the gallery", () => {
    const onSelect = vi.fn();
    render(<NewsletterTemplateGallery templates={[{ id: "digest", name: "Digest", description: "A clean roundup", category: "digest" }]} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: /Digest/ }));
    expect(onSelect).toHaveBeenCalledWith("digest");
  });

  it("filters subscribers and emits controlled selection", () => {
    const onSelectionChange = vi.fn();
    render(<SubscriberTable subscribers={subscribers} onSelectionChange={onSelectionChange} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Avery" } });
    expect(screen.getByText("Avery")).toBeInTheDocument();
    expect(screen.queryByText("b@example.com")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select a@example.com" }));
    expect(onSelectionChange).toHaveBeenCalledWith(["1"]);
  });

  it("adds a segment condition", () => {
    const onChange = vi.fn();
    render(<SegmentBuilder rules={[]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Add condition/ }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ field: "email", operator: "contains" })]);
  });

  it("calculates engagement rates using delivered messages", () => {
    render(<CampaignMetricsPanel metrics={{ sent: 120, delivered: 100, opens: 42, clicks: 12, bounced: 20, unsubscribed: 1 }} />);
    expect(screen.getByText("42.0% open rate")).toBeInTheDocument();
    expect(screen.getByText("12.0%")).toBeInTheDocument();
  });

  it("requires consent before subscribing", () => {
    const onSubscribe = vi.fn();
    render(<SignupFormPreview onSubscribe={onSubscribe} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "hello@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(onSubscribe).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(onSubscribe).toHaveBeenCalledWith("hello@example.com", true);
  });

  it("previews validated CSV rows and rejects invalid addresses", () => {
    const onImport = vi.fn();
    render(<CsvImportPreview csvText={'email,name,tags\na@example.com,"Avery, A.","founders;readers"\nbad-email,Broken,nope'} onImport={onImport} />);
    expect(screen.getByText("Row 3: invalid or missing email.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Import 1 valid contacts" }));
    expect(onImport).toHaveBeenCalledWith([{ email: "a@example.com", name: "Avery, A.", tags: ["founders", "readers"] }]);
  });

  it("commits subject on blur and falls back to the newsletter title", () => {
    const onChange = vi.fn(); const onCommit = vi.fn();
    render(<EmailSubjectField value={null} fallback="Issue title" onChange={onChange} onCommit={onCommit} />);
    const field = screen.getByRole("textbox", { name: "Email subject" });
    expect(field).toHaveValue("Issue title");
    fireEvent.change(field, { target: { value: "Custom subject" } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledWith("Custom subject");
    expect(onCommit).toHaveBeenCalledOnce();
  });

  it("shows the header metadata and warns when an email exceeds the clipping threshold", () => {
    render(<><EmailHeaderPreview to="reader@example.com" from="Team <team@example.com>" subject="Issue 4" /><EmailSizeWarning html={"<p>x</p>".padEnd(102400, " ")} siteUrl="https://example.com" /></>);
    expect(screen.getByText("reader@example.com")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/Long email/);
  });

  it("exposes journey step navigation", () => {
    const onStepClick = vi.fn();
    render(<JourneyBuilderStepper steps={[{ id: "a", label: "Build" }, { id: "b", label: "Configure" }]} activeIndex={0} onStepClick={onStepClick} />);
    fireEvent.click(screen.getByRole("button", { name: /Configure/ }));
    expect(onStepClick).toHaveBeenCalledWith(1);
  });

  it("reorders automation steps only through the supplied callback", () => {
    const steps = [{ id: "a", title: "Welcome", kind: "email" as const }, { id: "b", title: "Wait", kind: "delay" as const }];
    const onReorder = vi.fn();
    render(<AutomationSequence steps={steps} onReorder={onReorder} />);
    fireEvent.click(screen.getByRole("button", { name: "Move Welcome down" }));
    expect(onReorder).toHaveBeenCalledWith([steps[1], steps[0]]);
  });

  it("renders public archive issue links", () => {
    render(<NewsletterArchiveGrid posts={[{ id: "1", title: "December issue", excerpt: "Highlights", date: "2026-12-11", href: "/archive/december" }]} />);
    expect(screen.getByRole("link", { name: /Read issue/ })).toHaveAttribute("href", "/archive/december");
  });

  it("shows deliverability checks from the provider", () => {
    render(<DeliverabilityChecklist checks={[{ id: "spf", label: "SPF verified", status: "passed" }, { id: "dkim", label: "DKIM pending", status: "pending" }]} />);
    expect(screen.getByText("SPF verified")).toBeInTheDocument();
    expect(screen.getByText("1/2 passed")).toBeInTheDocument();
  });

  it("captures a test-send recipient", () => {
    const onSend = vi.fn();
    render(<TestSendForm onSend={onSend} />);
    fireEvent.change(screen.getByLabelText("Send a test to"), { target: { value: "qa@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send test" }));
    expect(onSend).toHaveBeenCalledWith("qa@example.com");
  });

  it("isolates email HTML in a sandboxed preview frame", () => {
    render(<NewsletterPreview html="<h1>Preview</h1>" title="Issue preview" />);
    const frame = screen.getByTitle("Issue preview");
    expect(frame).toHaveAttribute("sandbox", "");
    expect(frame).toHaveAttribute("srcdoc");
  });

  it("updates the compliance footer fields", () => {
    const value = { organizationName: "MyCo", postalAddress: "1 Main Street", unsubscribeUrl: "https://example.com/unsubscribe" };
    const onChange = vi.fn();
    render(<EmailFooterSettingsForm value={value} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Organization name"), { target: { value: "MyCo Inc." } });
    expect(onChange).toHaveBeenCalledWith({ ...value, organizationName: "MyCo Inc." });
  });

  it("updates topic preferences and offers a global unsubscribe action", () => {
    const onChange = vi.fn(); const onUnsubscribeAll = vi.fn();
    render(<UnsubscribePreferenceCenter topics={[{ id: "news", label: "News" }, { id: "offers", label: "Offers" }]} selectedTopicIds={["news"]} onChange={onChange} onUnsubscribeAll={onUnsubscribeAll} />);
    fireEvent.click(screen.getByLabelText("Offers"));
    expect(onChange).toHaveBeenCalledWith(["news", "offers"]);
    fireEvent.click(screen.getByRole("button", { name: "Unsubscribe from all email" }));
    expect(onUnsubscribeAll).toHaveBeenCalledOnce();
  });

  it("requires human approval and passing pre-send checks", () => {
    const onApprove = vi.fn();
    render(<CampaignApprovalPanel subject="Issue 12" audienceCount={250} checks={[{ id: "spf", label: "SPF", status: "passed" }]} onApprove={onApprove} />);
    const approve = screen.getByRole("button", { name: "Approve campaign" });
    expect(approve).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(approve);
    expect(onApprove).toHaveBeenCalledOnce();
  });

  it("blocks approval when no pre-send checks have been run", () => {
    const onApprove = vi.fn();
    render(<CampaignApprovalPanel subject="Issue 12" audienceCount={250} checks={[]} onApprove={onApprove} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Approve campaign" })).toBeDisabled();
    expect(screen.getByText("Run pre-send checks before approval.")).toBeInTheDocument();
    expect(onApprove).not.toHaveBeenCalled();
  });

  it("shows subscriber details and invokes unsubscribe through the host", () => {
    const onUnsubscribe = vi.fn();
    render(<SubscriberProfileCard subscriber={subscribers[0]} onUnsubscribe={onUnsubscribe} />);
    fireEvent.click(screen.getByRole("button", { name: "Unsubscribe contact" }));
    expect(onUnsubscribe).toHaveBeenCalledWith("1");
  });

  it("renders campaign status", () => {
    render(<CampaignStatusBadge status="scheduled" />);
    expect(screen.getByText("scheduled")).toBeInTheDocument();
  });
});
