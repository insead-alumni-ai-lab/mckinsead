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
import { useLanguage } from "@/i18n";

const WORKFLOW_STEPS = [
  {
    icon: Target,
    labelKey: "public.step1Label",
    descKey: "public.step1Desc",
    color: "text-info",
  },
  {
    icon: Search,
    labelKey: "public.step2Label",
    descKey: "public.step2Desc",
    color: "text-indigo-500",
  },
  {
    icon: Network,
    labelKey: "public.step3Label",
    descKey: "public.step3Desc",
    color: "text-violet-500",
  },
  {
    icon: LineChart,
    labelKey: "public.step4Label",
    descKey: "public.step4Desc",
    color: "text-purple-500",
  },
  {
    icon: Layers,
    labelKey: "public.step5Label",
    descKey: "public.step5Desc",
    color: "text-fuchsia-500",
  },
  {
    icon: FileBarChart,
    labelKey: "public.step6Label",
    descKey: "public.step6Desc",
    color: "text-pink-500",
  },
  {
    icon: CheckCircle2,
    labelKey: "public.step7Label",
    descKey: "public.step7Desc",
    color: "text-success",
  },
] as const;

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

const SHIPPED_FEATURE_KEYS = [
  "public.feature1",
  "public.feature2",
  "public.feature3",
  "public.feature4",
  "public.feature5",
  "public.feature6",
  "public.feature7",
] as const;

const SAMPLE_SLIDE_KEYS = [
  "public.sampleSlide1",
  "public.sampleSlide2",
  "public.sampleSlide3",
  "public.sampleSlide4",
  "public.sampleSlide5",
] as const;

export function LandingPage() {
  const { isAuthenticated } = useConvexAuth();
  const { t } = useLanguage();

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
            {t("public.heroBadge")}
          </div>

          <div aria-hidden="true" className="mx-auto h-px w-16 bg-brass" />
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-semibold leading-[1.08]">
            {t("public.heroTitleLead")}
            <span className="block text-primary">
              {" "}
              {t("public.heroTitleAccent")}
            </span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            {t("public.heroSubtitle")}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button size="lg" className="gap-2 text-base px-8" asChild>
              <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
                {t("public.startFreeTrial")} <ArrowRight className="size-4" />
              </Link>
            </Button>
            {!isAuthenticated && (
              <Button
                size="lg"
                variant="outline"
                className="text-base px-8"
                asChild
              >
                <Link to="/login">{t("common.signIn")}</Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Workflow Steps */}
      <section className="px-4 py-16 bg-muted/40">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">
            {t("public.howItWorks")}
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            {t("public.howItWorksDesc")}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4">
            {WORKFLOW_STEPS.map((step, i) => (
              <Card
                key={step.labelKey}
                className="text-center border border-none shadow-sm"
              >
                <CardContent className="pt-6 pb-4">
                  <div className="flex items-center justify-center mb-3">
                    <div className={`rounded-xl bg-background border p-3`}>
                      <step.icon className={`size-6 ${step.color}`} />
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground mb-1">
                    {t("public.stage", { n: i + 1 })}
                  </div>
                  <div className="font-semibold text-sm">
                    {t(step.labelKey)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {t(step.descKey)}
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
            {t("public.frameworksTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10">
            {t("public.frameworksDesc")}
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
            {t("public.proofTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            {t("public.proofDesc")}
          </p>
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <div className="rounded-xl border p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  {t("public.before")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("public.beforeText")}
                </p>
              </div>
              <div className="rounded-xl border border-primary/40 p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">
                  {t("public.after")}
                </p>
                <p className="text-sm">{t("public.afterText")}</p>
              </div>
              <ul className="space-y-2 text-sm">
                {SHIPPED_FEATURE_KEYS.map(featureKey => (
                  <li key={featureKey} className="flex items-start gap-2">
                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>{t(featureKey)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border shadow-sm overflow-hidden">
              <div className="bg-muted/60 px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold">
                  {t("public.sampleDeckTitle")}
                </span>
                <span className="text-xs font-medium rounded-full border px-2 py-0.5">
                  {t("common.sample")}
                </span>
              </div>
              <ol className="divide-y">
                {SAMPLE_SLIDE_KEYS.map((titleKey, i) => (
                  <li key={titleKey} className="px-5 py-4 flex gap-3">
                    <span className="text-xs text-muted-foreground mt-0.5">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-medium text-sm">{t(titleKey)}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("public.sampleSlideNote")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="px-5 py-4 bg-muted/40">
                <Button className="gap-2" asChild>
                  <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
                    {t("public.exploreSampleFree")}{" "}
                    <ArrowRight className="size-4" />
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
            {t("public.principlesTitle")}
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {(
              [
                {
                  icon: Layers,
                  titleKey: "public.principle1Title",
                  descKey: "public.principle1Desc",
                },
                {
                  icon: Shield,
                  titleKey: "public.principle2Title",
                  descKey: "public.principle2Desc",
                },
                {
                  icon: Workflow,
                  titleKey: "public.principle3Title",
                  descKey: "public.principle3Desc",
                },
                {
                  icon: Compass,
                  titleKey: "public.principle4Title",
                  descKey: "public.principle4Desc",
                },
                {
                  icon: Brain,
                  titleKey: "public.principle5Title",
                  descKey: "public.principle5Desc",
                },
                {
                  icon: FileBarChart,
                  titleKey: "public.principle6Title",
                  descKey: "public.principle6Desc",
                },
              ] as const
            ).map(p => (
              <Card key={p.titleKey} className="border border-none shadow-sm">
                <CardContent className="pt-6">
                  <p.icon className="size-8 text-primary mb-3" />
                  <h3 className="font-semibold mb-1">{t(p.titleKey)}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t(p.descKey)}
                  </p>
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
            {t("public.ctaTitle")}
          </h2>
          <p className="text-muted-foreground text-lg">{t("public.ctaDesc")}</p>
          <Button size="lg" className="gap-2 text-base px-8" asChild>
            <Link to={isAuthenticated ? "/dashboard" : "/signup"}>
              {t("public.startFreeTrial")} <ArrowRight className="size-4" />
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
