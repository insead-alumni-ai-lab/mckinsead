import { useConvexAuth } from "convex/react";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Compass,
  FileBarChart,
  Layers,
  LineChart,
  Network,
  Search,
  Shield,
  Target,
  Workflow,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Wordmark } from "@/components/Wordmark";

const WORKFLOW_STEPS = [
  {
    icon: Target,
    label: "Scope",
    desc: "Say what decision you face, in plain words",
    color: "text-info",
  },
  {
    icon: Search,
    label: "Diagnose",
    desc: "See your market from 8 proven angles",
    color: "text-indigo-500",
  },
  {
    icon: Network,
    label: "Hypothesize",
    desc: "Turn hunches into testable claims",
    color: "text-violet-500",
  },
  {
    icon: LineChart,
    label: "Analyze",
    desc: "Check each claim against evidence",
    color: "text-purple-500",
  },
  {
    icon: Layers,
    label: "Synthesize",
    desc: "Put the answer first, then the reasons",
    color: "text-fuchsia-500",
  },
  {
    icon: FileBarChart,
    label: "Communicate",
    desc: "Build slide deck",
    color: "text-pink-500",
  },
  {
    icon: CheckCircle2,
    label: "Export",
    desc: "Board-ready deck",
    color: "text-success",
  },
];

const FRAMEWORKS = [
  "SWOT + TOWS",
  "PESTEL",
  "Porter's Five Forces",
  "BCG Matrix",
  "Ansoff Matrix",
  "SIPOC",
  "Porter Value Chain",
  "Root Cause (5 Whys + Ishikawa)",
];

const SHIPPED_FEATURES = [
  "Autopilot: one problem in, guided run to a deck, pausing only at your checkpoints",
  "Web research (Tavily) and your own documents attached as citable sources",
  "Citations on sourced claims; estimates labelled as estimates, never dressed as facts",
  "8 frameworks with inline visuals, hypothesis tree and data-gap test plan",
  "Share with your co-founder or board: viewer, commenter and editor roles",
  "Board-ready PowerPoint export with appendix visuals and a deck quality check",
  "Free trial with cloud AI included — no API key needed; Founder plan €49/month",
];

const SAMPLE_SLIDES = [
  "Grow revenue without opening more cafés",
  "Retention is the cheapest growth we have",
  "Wholesale turns spare roastery capacity into margin",
  "A fourth café can wait",
  "Next 90 days",
];

export function LandingPage() {
  const { isAuthenticated } = useConvexAuth();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Hero */}
      <section className="relative flex-1 flex flex-col items-center justify-center px-4 py-20 md:py-28">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-40" />
        </div>

        <div className="max-w-5xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border bg-background text-xs font-medium">
            <Brain className="size-3 text-primary" />
            For founders and executives
          </div>

          <div aria-hidden="true" className="mx-auto h-px w-16 bg-brass" />
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold leading-[1.08]">
            A consultant's discipline,
            <span className="block text-primary"> without the consultant</span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            mckinsead walks you through a real strategy decision step by step —
            frame the problem, test your assumptions, and finish with a
            board-ready deck. Start with a free trial, cloud AI included; the
            Founder plan is €49/month.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button size="lg" className="gap-2 text-base px-8" asChild>
              <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
                Start free trial <ArrowRight className="size-4" />
              </Link>
            </Button>
            {!isAuthenticated && (
              <Button
                size="lg"
                variant="outline"
                className="text-base px-8"
                asChild
              >
                <Link to="/login">Sign In</Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section className="px-4 py-16 bg-muted/40">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">
            How it works
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            Seven guided stages, with 4 approval checkpoints where you decide
            before the AI moves on. You stay in control of the judgement; the
            tool keeps the structure.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4">
            {WORKFLOW_STEPS.map((step, i) => (
              <Card
                key={step.label}
                className="text-center border border-none shadow-sm"
              >
                <CardContent className="pt-6 pb-4">
                  <div className="flex items-center justify-center mb-3">
                    <div className={`rounded-xl bg-background border p-3`}>
                      <step.icon className={`size-6 ${step.color}`} />
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mb-1">
                    Stage {i + 1}
                  </div>
                  <div className="font-semibold text-sm">{step.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {step.desc}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Frameworks */}
      <section className="px-4 py-16">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">
            8 Strategy Frameworks
          </h2>
          <p className="text-muted-foreground text-center mb-10">
            Proven strategy lenses, explained in plain language as you go. You
            do not need a consulting background to use them.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {FRAMEWORKS.map(fw => (
              <div
                key={fw}
                className="flex items-center gap-2 px-4 py-3 rounded-lg border bg-background"
              >
                <CheckCircle2 className="size-4 text-primary shrink-0" />
                <span className="text-sm font-medium">{fw}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Proof: sample deck + before/after (sprint 9). The sample is
          the in-app Northwind Coffee example — labelled as a sample,
          no invented testimonials, logos or metrics. */}
      <section className="px-4 py-16">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">
            See what comes out
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            Below is the sample engagement built into the app — a fictional
            coffee business deciding how to grow. Explore it yourself in the
            free trial; your own deck is built from your decision, your sources
            and your approvals.
          </p>
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <div className="rounded-xl border p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Before
                </p>
                <p className="text-sm text-muted-foreground">
                  “Growth has stalled. Should we open another café, push
                  subscriptions, or sell wholesale?” — a decision stuck in your
                  head, argued from gut feel.
                </p>
              </div>
              <div className="rounded-xl border border-primary/40 p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">
                  After
                </p>
                <p className="text-sm">
                  A framed decision, 8-lens diagnosis with cited sources,
                  hypotheses with a test plan and labelled data gaps, and a deck
                  whose titles already make the argument — ready to export to
                  PowerPoint.
                </p>
              </div>
              <ul className="space-y-2 text-sm">
                {SHIPPED_FEATURES.map(feature => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border shadow-sm overflow-hidden">
              <div className="bg-muted/60 px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold">
                  Northwind Coffee — sample deck
                </span>
                <span className="text-xs font-medium rounded-full border px-2 py-0.5">
                  Sample
                </span>
              </div>
              <ol className="divide-y">
                {SAMPLE_SLIDES.map((title, i) => (
                  <li key={title} className="px-5 py-4 flex gap-3">
                    <span className="text-xs text-muted-foreground mt-0.5">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-medium text-sm">{title}</p>
                      <p className="text-xs text-muted-foreground">
                        Action title — the slide makes one point, sources
                        footnoted, estimates labelled.
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="px-5 py-4 bg-muted/40">
                <Button className="gap-2" asChild>
                  <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
                    Explore the sample free <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="px-4 py-16 bg-muted/40">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-10">
            How we keep the thinking honest
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Layers,
                title: "No overlaps, no gaps (MECE)",
                desc: "Every breakdown is mutually exclusive, collectively exhaustive. No overlaps, no gaps.",
              },
              {
                icon: Shield,
                title: "Claims before data",
                desc: "Say what you believe first, then look for evidence that could prove you wrong.",
              },
              {
                icon: Workflow,
                title: "You approve the big calls",
                desc: "4 checkpoints where the AI pauses for your approval before proceeding.",
              },
              {
                icon: Compass,
                title: "Every finding answers \u201cso what?\u201d",
                desc: "Every finding must answer 'so what does this mean?' with actionable implications.",
              },
              {
                icon: Brain,
                title: "Answer first",
                desc: "Lead with the recommendation, then the reasons — the way boards actually read.",
              },
              {
                icon: FileBarChart,
                title: "Show your working",
                desc: "Assumptions and data gaps are labelled, so you know what still needs checking.",
              },
            ].map(p => (
              <Card key={p.title} className="border border-none shadow-sm">
                <CardContent className="pt-6">
                  <p.icon className="size-8 text-primary mb-3" />
                  <h3 className="font-semibold mb-1">{p.title}</h3>
                  <p className="text-sm text-muted-foreground">{p.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-bold">
            Ready to decide with confidence?
          </h2>
          <p className="text-muted-foreground text-lg">
            Explore the sample engagement, then run your own decision — free to
            start.
          </p>
          <Button size="lg" className="gap-2 text-base px-8" asChild>
            <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
              Start free trial <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t px-4 py-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-sm text-muted-foreground">
          <span>© 2026 INSEAD Alumni AI Lab</span>
          <Wordmark />
        </div>
      </footer>
    </div>
  );
}
