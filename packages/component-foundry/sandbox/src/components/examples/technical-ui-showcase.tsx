import { useMemo, useRef } from "react";
import { Activity, Cpu, Globe2, ShieldCheck } from "lucide-react";
import { AnimatedGridPattern } from "@/components/magicui/animated-grid-pattern";
import { BorderBeam } from "@/components/magicui/border-beam";
import { MagicCard } from "@/components/magicui/magic-card";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { AuroraText } from "@/components/magicui/aurora-text";
import { Marquee } from "@/components/magicui/marquee";
import { OrbitingCircles } from "@/components/magicui/orbiting-circles";
import { AnimatedBeam } from "@/components/magicui/animated-beam";
import { Dock, DockIcon } from "@/components/magicui/dock";
import { FlickeringGrid } from "@/components/magicui/flickering-grid";
import { GlyphMatrix } from "@/components/magicui/glyph-matrix";
import { NeonGradientCard } from "@/components/magicui/neon-gradient-card";
import { AnimatedCircularProgressBar } from "@/components/magicui/animated-circular-progress-bar";
import { AnimatedSpan, Terminal, TypingAnimation } from "@/components/magicui/terminal";
import { AnimatedBackground } from "@/components/motion-primitives/animated-background";
import { AnimatedNumber } from "@/components/motion-primitives/animated-number";
import { BorderTrail } from "@/components/motion-primitives/border-trail";
import { Spotlight } from "@/components/motion-primitives/spotlight";
import { TextEffect } from "@/components/motion-primitives/text-effect";
import { TextScramble } from "@/components/motion-primitives/text-scramble";
import { Tilt } from "@/components/motion-primitives/tilt";
import { TextLoop } from "@/components/motion-primitives/text-loop";
import {
  ContributionGraph,
  ContributionGraphBlock,
  ContributionGraphCalendar,
  ContributionGraphFooter,
  ContributionGraphLegend,
  ContributionGraphTotalCount,
} from "@/components/kibo/contribution-graph";

export function TechnicalUiShowcase() {
  const beamContainerRef = useRef<HTMLDivElement>(null);
  const beamSourceRef = useRef<HTMLDivElement>(null);
  const beamTargetRef = useRef<HTMLDivElement>(null);
  const activity = useMemo(
    () =>
      Array.from({ length: 190 }, (_, index) => {
        const day = new Date(Date.now() - (189 - index) * 86_400_000);
        const count = (index * 13 + 7) % 18;
        return {
          date: day.toISOString().slice(0, 10),
          count,
          level: count === 0 ? 0 : Math.min(4, Math.ceil(count / 4)),
        };
      }),
    [],
  );

  return (
    <div className="min-h-screen space-y-10 bg-[#05060a] p-5 text-zinc-100 md:p-8">
      <section className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#090b13] px-6 py-12 md:px-10">
        <AnimatedGridPattern
          className="absolute inset-0 -z-10 opacity-35 [mask-image:radial-gradient(ellipse_at_center,white,transparent_72%)]"
          numSquares={42}
          maxOpacity={0.24}
          duration={5}
        />
        <div className="relative z-10 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-violet-300">
            MyComind · Component Foundry
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
            <TextEffect per="word" preset="fade-in-blur">
              Interfaces with real engineering underneath.
            </TextEffect>
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400 md:text-base">
            A curated intake of motion systems, technical surfaces, developer UI
            and data visualizations from open-source projects.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-md border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-amber-200/80">
            <span aria-hidden="true">●</span> Demonstration only · all metrics and activity are synthetic
          </p>
          <div className="mt-6">
            <TextScramble className="font-mono text-xs text-cyan-300" duration={1.1}>
              COMPONENTS / MOTION / DATA / SYSTEMS
            </TextScramble>
          </div>
        </div>
      </section>

      <section id="metrics" className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">01 · Interactive metrics</p>
          <h3 className="mt-1 text-xl font-semibold">Cards that respond to the pointer</h3>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <MagicCard className="min-h-36 rounded-2xl border-white/10 bg-[#0d101a] p-5" gradientFrom="#8b5cf6" gradientTo="#22d3ee">
            <div className="relative z-40">
              <p className="text-sm text-zinc-400">Demo projects indexed</p>
              <p className="mt-3 text-4xl font-semibold tabular-nums"><NumberTicker value={1284} /></p>
              <p className="mt-2 text-xs text-emerald-300">Illustrative trend · not live data</p>
            </div>
            <BorderBeam size={110} duration={9} colorFrom="#8b5cf6" colorTo="#22d3ee" />
          </MagicCard>
          <MagicCard className="min-h-36 rounded-2xl border-white/10 bg-[#0d101a] p-5" gradientFrom="#2563eb" gradientTo="#a78bfa">
            <div className="relative z-40">
              <p className="text-sm text-zinc-400">Demo automation runs</p>
              <p className="mt-3 text-4xl font-semibold tabular-nums"><AnimatedNumber value={24816} /></p>
              <p className="mt-2 text-xs text-cyan-300">Animated demo value</p>
            </div>
            <BorderTrail className="bg-cyan-300" size={80} />
          </MagicCard>
          <Tilt className="h-full rounded-2xl">
            <div className="relative h-full min-h-36 overflow-hidden rounded-2xl border border-white/10 bg-[#0d101a] p-5">
              <Spotlight className="from-violet-400/25 via-blue-300/10 to-transparent" size={260} />
              <p className="relative z-10 text-sm text-zinc-400">Demo system status</p>
              <p className="relative z-10 mt-3 text-4xl font-semibold">99.98%</p>
              <p className="relative z-10 mt-2 text-xs text-emerald-300">Illustrative status · no services monitored</p>
            </div>
          </Tilt>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d101a] p-5">
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">Visual system</p>
          <AuroraText className="mt-3 text-2xl font-semibold" colors={["#8b5cf6", "#22d3ee", "#3b82f6"]}>
            Signals in motion
          </AuroraText>
          <Marquee className="mt-5 [--duration:28s] [--gap:1.25rem]" pauseOnHover repeat={3}>
            {["DEPLOY PIPELINE", "SYSTEM TELEMETRY", "AGENT SYSTEMS", "DATA STREAMS"].map((item) => (
              <span key={item} className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[10px] tracking-[0.16em] text-zinc-400">
                {item}
              </span>
            ))}
          </Marquee>
        </div>
        <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#090b13]">
          <div className="z-10 flex size-14 items-center justify-center rounded-full border border-violet-400/40 bg-violet-500/10 font-mono text-xs text-violet-200">
            CORE
          </div>
          <OrbitingCircles radius={82} duration={24} iconSize={30} className="border border-white/10 bg-[#121827] text-cyan-200">
            <span className="flex size-full items-center justify-center"><Cpu size={14} /></span>
            <span className="flex size-full items-center justify-center"><Globe2 size={14} /></span>
            <span className="flex size-full items-center justify-center"><ShieldCheck size={14} /></span>
            <span className="flex size-full items-center justify-center"><Activity size={14} /></span>
          </OrbitingCircles>
        </div>
      </section>

      <section id="motion" className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">02 · Motion primitives</p>
            <h3 className="mt-1 text-xl font-semibold">Subtle interface transitions</h3>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d101a] p-5">
            <p className="mb-4 text-sm text-zinc-400">Shared-layout selection background</p>
            <AnimatedBackground
              defaultValue="overview"
              className="rounded-lg bg-violet-500/20"
              transition={{ type: "spring", bounce: 0.2, duration: 0.45 }}
            >
              {["Overview", "Activity", "Settings"].map((label) => (
                <button
                  key={label}
                  data-id={label.toLowerCase()}
                  className="rounded-lg px-4 py-2 text-sm text-zinc-200"
                >
                  {label}
                </button>
              ))}
            </AnimatedBackground>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
              <div>
                <p className="text-xs text-zinc-500">Animated value</p>
                <p className="mt-1 text-2xl font-semibold"><AnimatedNumber value={6342} /></p>
              </div>
              <div className="text-right">
                <p className="text-xs text-zinc-500">Entrance treatment</p>
                <TextEffect className="mt-1 text-sm text-cyan-300" preset="slide" per="word">
                  Precise motion, not decoration.
                </TextEffect>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p id="developer" className="text-xs uppercase tracking-[0.22em] text-zinc-500">03 · Developer surfaces</p>
            <h3 className="mt-1 text-xl font-semibold">Terminal-style activity</h3>
          </div>
          <Terminal className="max-w-none border-white/10 bg-[#090b13]" sequence>
            <AnimatedSpan className="text-emerald-300">✓ workspace connected</AnimatedSpan>
            <AnimatedSpan className="text-zinc-300">↳ scanning component sources</AnimatedSpan>
            <AnimatedSpan className="text-zinc-300">↳ checking dependency graph</AnimatedSpan>
            <TypingAnimation className="text-cyan-300" duration={28}>
              build: typecheck && test && bundle
            </TypingAnimation>
            <AnimatedSpan className="text-emerald-300">✓ ready for visual review</AnimatedSpan>
          </Terminal>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">04 · Synthetic activity visualization</p>
          <h3 className="mt-1 text-xl font-semibold">Illustrative heatmap · generated sample data</h3>
        </div>
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d101a] p-5">
          <ContributionGraph
            data={activity}
            blockSize={11}
            blockMargin={3}
            className="text-xs text-zinc-400"
            style={{ color: "#a1a1aa" }}
          >
            <ContributionGraphCalendar>
              {({ activity: day, dayIndex, weekIndex }) => (
                <ContributionGraphBlock
                  key={day.date}
                  activity={day}
                  dayIndex={dayIndex}
                  weekIndex={weekIndex}
                  className="data-[level='0']:fill-zinc-800 data-[level='1']:fill-violet-950 data-[level='2']:fill-violet-800 data-[level='3']:fill-violet-600 data-[level='4']:fill-cyan-400"
                />
              )}
            </ContributionGraphCalendar>
            <ContributionGraphFooter className="mt-2 text-xs text-zinc-500">
              <ContributionGraphTotalCount />
              <ContributionGraphLegend />
            </ContributionGraphFooter>
          </ContributionGraph>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">05 · Remaining visual components</p>
          <h3 className="mt-1 text-xl font-semibold">Canvas, progress and gradient surfaces</h3>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="relative min-h-48 overflow-hidden rounded-2xl border border-white/10 bg-[#090b13]">
            <FlickeringGrid className="absolute inset-0 opacity-60" color="#22d3ee" squareSize={3} gridGap={7} flickerChance={0.18} maxOpacity={0.22} />
            <div className="relative z-10 p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-200/70">Flickering grid</p>
              <p className="mt-2 text-lg font-medium">Ambient system field</p>
              <p className="mt-1 text-xs text-zinc-500">Decorative canvas · reduced-motion fallback enabled</p>
            </div>
          </div>
          <div className="relative min-h-48 overflow-hidden rounded-2xl border border-white/10 bg-[#090b13]">
            <GlyphMatrix className="absolute inset-0 opacity-70" color="#67e8f9" cellSize={16} interval={120} />
            <div className="relative z-10 p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-200/70">Glyph matrix</p>
              <p className="mt-2 text-lg font-medium">Encoded data texture</p>
              <p className="mt-1 text-xs text-zinc-500">Decorative canvas · hidden from assistive technology</p>
            </div>
          </div>
          <NeonGradientCard className="min-h-48" borderSize={2} borderRadius={18} neonColors={{ firstColor: "#7c3aed", secondColor: "#22d3ee" }}>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Neon gradient card</p>
            <p className="mt-3 text-xl font-semibold text-white">Signal detected</p>
            <p className="mt-2 text-sm text-zinc-400">Gradient treatment for a featured status or insight.</p>
          </NeonGradientCard>
          <div className="flex min-h-48 items-center justify-around rounded-2xl border border-white/10 bg-[#0d101a] p-5">
            <div className="text-center">
              <AnimatedCircularProgressBar value={72} max={100} gaugePrimaryColor="#22d3ee" gaugeSecondaryColor="#272b38" />
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">Accessible progress</p>
            </div>
            <div className="max-w-36">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">Text loop</p>
              <div className="mt-3 text-xl font-semibold text-violet-200">
                <TextLoop interval={3}>
                  {[
                    <span key="design">Design clearly.</span>,
                    <span key="build">Build carefully.</span>,
                    <span key="validate">Validate everything.</span>,
                  ]}
                </TextLoop>
              </div>
              <p className="mt-3 text-xs text-zinc-500">Auto-cycle pauses when reduced motion is preferred.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">06 · Connected systems</p>
          <h3 className="mt-1 text-xl font-semibold">Animated relationship beam</h3>
        </div>
        <div ref={beamContainerRef} className="relative flex min-h-44 items-center justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#090b13] px-8 md:px-16">
          <div ref={beamSourceRef} className="z-10 rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 font-mono text-xs text-violet-200">SOURCE</div>
          <div ref={beamTargetRef} className="z-10 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 font-mono text-xs text-cyan-200">TARGET</div>
          <AnimatedBeam containerRef={beamContainerRef} fromRef={beamSourceRef} toRef={beamTargetRef} curvature={-36} pathColor="#334155" pathOpacity={0.8} gradientStartColor="#8b5cf6" gradientStopColor="#22d3ee" duration={4} />
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-zinc-500">07 · Navigation primitive</p>
          <h3 className="mt-1 text-xl font-semibold">Magnifying dock</h3>
          <p className="mt-1 text-xs text-zinc-500">Keyboard-operable links; magnification disabled when reduced motion is preferred.</p>
        </div>
        <Dock className="border-white/10 bg-[#101522]/80" iconSize={38} iconMagnification={54} iconDistance={130}>
          <DockIcon className="bg-white/5 text-zinc-200"><a href="#metrics" aria-label="Metrics" title="Metrics" className="flex size-full items-center justify-center">◫</a></DockIcon>
          <DockIcon className="bg-white/5 text-zinc-200"><a href="#motion" aria-label="Motion" title="Motion" className="flex size-full items-center justify-center">✧</a></DockIcon>
          <DockIcon className="bg-white/5 text-zinc-200"><a href="#developer" aria-label="Developer surfaces" title="Developer surfaces" className="flex size-full items-center justify-center">⌘</a></DockIcon>
        </Dock>
      </section>
    </div>
  );
}
