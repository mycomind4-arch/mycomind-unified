import { AlertCircle, CheckCircle2, CircleHelp, ClipboardCheck } from 'lucide-react';
import type { Book } from '../types';
import { buildPublishingReadinessReport, type ReadinessStatus } from '../lib/publishing-readiness';

interface Props {
  book: Book;
}

const statusLabel: Record<ReadinessStatus, string> = {
  ready: 'Checked',
  review: 'Review',
  'not-verified': 'Not verified',
};

export default function PublishingReadinessPanel({ book }: Props) {
  const report = buildPublishingReadinessReport(book);

  return (
    <section aria-labelledby="publishing-readiness-title" className="rounded-xl border border-stone-200 bg-stone-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck size={17} className="text-dj-prussian" />
          <div>
            <h3 id="publishing-readiness-title" className="text-sm font-semibold text-stone-800">BookForge · Publishing readiness</h3>
            <p className="text-xs text-stone-500">A first-pass checklist using the current manuscript and cover data.</p>
          </div>
        </div>
        <div className="text-right text-xs tabular-nums text-stone-500">
          <strong className="text-stone-800">{report.readyCount}</strong> checked
          <span className="mx-1">·</span>
          <strong className="text-amber-700">{report.reviewCount}</strong> to review
          <span className="mx-1">·</span>
          <strong className="text-stone-500">{report.notVerifiedCount}</strong> unverified
        </div>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {report.checks.map((item) => {
          const Icon = item.status === 'ready' ? CheckCircle2 : item.status === 'review' ? AlertCircle : CircleHelp;
          const iconClass = item.status === 'ready' ? 'text-emerald-600' : item.status === 'review' ? 'text-amber-600' : 'text-stone-400';
          return (
            <li key={item.id} className="flex items-start gap-2 rounded-lg border border-stone-200 bg-white p-3">
              <Icon size={15} className={iconClass + ' mt-0.5 shrink-0'} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs font-semibold text-stone-800">{item.label}</span>
                  <span className="text-[10px] uppercase tracking-wide text-stone-400">{statusLabel[item.status]}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">{item.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 border-t border-stone-200 pt-3 text-[11px] leading-relaxed text-stone-500">
        Preliminary local checks only. This does not certify KDP or other retailer compliance. Actual cover dimensions, trim size, page layout, embedded fonts, image resolution, metadata, and final EPUB/PDF rendering still require production preflight.
      </p>
    </section>
  );
}
