import { lazy, Suspense, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MotionConfig } from "motion/react";

const DataGridPattern = lazy(() =>
  import("@/components/examples/c-data-grid-9").then((module) => ({ default: module.Pattern }))
);
const FiltersPattern = lazy(() =>
  import("@/components/examples/c-filters-5").then((module) => ({ default: module.Pattern }))
);
const TechnicalUiShowcase = lazy(() =>
  import("@/components/examples/technical-ui-showcase").then((module) => ({ default: module.TechnicalUiShowcase }))
);

type View = "grid" | "filters" | "technical";

export default function App() {
  const [view, setView] = useState<View>("technical");
  const tabClass = (active: boolean) =>
    active
      ? "rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
      : "rounded-md border px-4 py-2 text-sm";

  return (
    <MotionConfig reducedMotion="user">
    <TooltipProvider>
      <main className="min-h-screen bg-background text-foreground">
        <header className="border-b bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">MyComind · Reusable UI</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">Component Foundry</h1>
              <p className="mt-1 text-sm text-muted-foreground">Isolated source intake and visual evaluation sandbox</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={tabClass(view === "technical")} onClick={() => setView("technical")}>Technical UI</button>
              <button className={tabClass(view === "grid")} onClick={() => setView("grid")}>Advanced Data Grid</button>
              <button className={tabClass(view === "filters")} onClick={() => setView("filters")}>Advanced Filters</button>
            </div>
          </div>
        </header>
        <Suspense fallback={<div className="mx-auto max-w-7xl p-8 text-sm text-muted-foreground">Loading component showcase…</div>}>
          {view === "grid" ? (
            <section className="mx-auto max-w-7xl px-5 py-8"><DataGridPattern /></section>
          ) : view === "filters" ? (
            <section className="mx-auto max-w-7xl px-5 py-8"><FiltersPattern /></section>
          ) : (
            <TechnicalUiShowcase />
          )}
        </Suspense>
      </main>
    </TooltipProvider>
    </MotionConfig>
  );
}
