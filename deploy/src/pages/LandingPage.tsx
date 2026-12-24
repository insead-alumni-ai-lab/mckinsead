import { useConvexAuth } from "convex/react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileBarChart,
  Layers,
  MessagesSquare,
  Scale,
  SearchCheck,
  Shield,
  Workflow,
} from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/i18n";
import { DECISION_TEMPLATES } from "../../convex/decisionTemplates";

// Sprint 24: landing that converts. One promise (a clear problem,
// then a defensible decision), the real journey, decision templates,
// the labelled in-app sample as proof, honest pricing and FAQ.
// No invented proof anywhere on this page.
const JOURNEY = [
  {
    icon: MessagesSquare,
    titleKey: "public.journey1Title",
    descKey: "public.journey1Desc",
  },
  {
    icon: Compass,
    titleKey: "public.journey2Title",
    descKey: "public.journey2Desc",
  },
  {
    icon: SearchCheck,
    titleKey: "public.journey3Title",
    descKey: "public.journey3Desc",
  },
  {
    icon: Scale,
    titleKey: "public.journey4Title",
    descKey: "public.journey4Desc",
  },
  {
    icon: FileBarChart,
    titleKey: "public.journey5Title",
    descKey: "public.journey5Desc",
  },
  {
    icon: CalendarCheck,
    titleKey: "public.journey6Title",
    descKey: "public.journey6Desc",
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

const FAQ_KEYS = [1, 2, 3, 4, 5, 6] as const;

export function LandingPage() {
  const { isAuthenticated } = useConvexAuth();
  const { t, lang } = useLanguage();
  const ctaTo = isAuthenticated ? "/dashboard" : "/signup";

  // SEO/social meta follows the interface language (FR/EN).
  useEffect(() => {
    document.title = t("public.metaTitle");
    const setMeta = (selector: string, attr: string, value: string) => {
      document.querySelector(selector)?.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', "content", t("public.metaDescription"));
    setMeta('meta[property="og:title"]', "content", t("public.metaTitle"));
    setMeta(
      'meta[property="og:description"]',
      "content",
      t("public.metaDescription"),
    );
    setMeta(
      'meta[property="og:locale"]',
      "content",
      lang === "fr" ? "fr_FR" : "en_GB",
    );
    setMeta('meta[name="twitter:title"]', "content", t("public.metaTitle"));
    setMeta(
      'meta[name="twitter:description"]',
      "content",
      t("public.metaDescription"),
    );
  }, [t, lang]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Hero: clear-problem promise + labelled SCQ sample card */}
      <section className="relative px-4 py-16 md:py-24">
        <div
          className="absolute inset-0 -z-10 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-40" />
        </div>
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border bg-background text-xs font-medium">
              {t("public.heroBadge")}
            </div>
            <div
              aria-hidden="true"
              className="mx-auto lg:mx-0 h-px w-16 bg-brass"
            />
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08]">
              {t("public.heroTitleLead")}
              <span className="block text-primary">
                {t("public.heroTitleAccent")}
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto lg:mx-0">
              {t("public.heroSubtitle")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <Button size="lg" className="gap-2 text-base px-8" asChild>
                <Link to={ctaTo}>
                  {t("public.startFreeTrial")}{" "}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-base px-8"
                asChild
              >
                <a href="#how-it-works">{t("public.seeHowItWorks")}</a>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {t("public.heroMicroTrust")}
            </p>
          </div>

          <div className="rounded-2xl border bg-background shadow-sm overflow-hidden">
            <div className="bg-muted/60 px-5 py-3 flex items-center justify-between">
              <span className="text-sm font-semibold">
                {t("public.scqCardTitle")}
              </span>
              <span className="text-xs font-medium rounded-full border px-2 py-0.5">
                {t("public.scqCardSample")}
              </span>
            </div>
            <dl className="divide-y">
              {(
                [
                  ["public.scqSituation", "public.scqSituationText"],
                  ["public.scqComplications", "public.scqComplicationsText"],
                  ["public.scqQuestions", "public.scqQuestionsText"],
                ] as const
              ).map(([labelKey, textKey]) => (
                <div key={labelKey} className="px-5 py-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-primary mb-1">
                    {t(labelKey)}
                  </dt>
                  <dd className="text-sm">{t(textKey)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* How it works: the real journey */}
      <section
        id="how-it-works"
        aria-labelledby="journey-title"
        className="px-4 py-16 bg-muted/40 scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto">
          <h2
            id="journey-title"
            className="text-2xl md:text-3xl font-bold text-center mb-2"
          >
            {t("public.journeyTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            {t("public.journeyDesc")}
          </p>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {JOURNEY.map((step, i) => (
              <li key={step.titleKey}>
                <Card className="h-full border border-none shadow-sm">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="rounded-xl bg-background border p-2.5">
                        <step.icon
                          className="size-5 text-primary"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("public.stage", { n: i + 1 })}
                      </span>
                    </div>
                    <h3 className="font-semibold mb-1">{t(step.titleKey)}</h3>
                    <p className="text-sm text-muted-foreground">
                      {t(step.descKey)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Decision templates */}
      <section aria-labelledby="templates-title" className="px-4 py-16">
        <div className="max-w-6xl mx-auto">
          <h2
            id="templates-title"
            className="text-2xl md:text-3xl font-bold text-center mb-2"
          >
            {t("public.templatesTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            {t("public.templatesDesc")}
          </p>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DECISION_TEMPLATES.map(tpl => (
              <li key={tpl.id}>
                <Link
                  to={ctaTo}
                  className="block h-full rounded-xl border bg-background p-5 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                >
                  <h3 className="font-semibold mb-1">
                    {t(tpl.titleKey as never)}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {t(tpl.descKey as never)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Frameworks */}
      <section
        aria-labelledby="frameworks-title"
        className="px-4 py-16 bg-muted/40"
      >
        <div className="max-w-4xl mx-auto">
          <h2
            id="frameworks-title"
            className="text-2xl md:text-3xl font-bold text-center mb-2"
          >
            {t("public.frameworksTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10">
            {t("public.frameworksDesc")}
          </p>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {FRAMEWORKS.map(fw => (
              <li
                key={fw}
                className="flex items-center gap-2 px-4 py-3 rounded-lg border bg-background"
              >
                <CheckCircle2
                  className="size-4 text-primary shrink-0"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium">{fw}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Honest proof: labelled in-app sample, before/after */}
      <section aria-labelledby="proof-title" className="px-4 py-16">
        <div className="max-w-6xl mx-auto">
          <h2
            id="proof-title"
            className="text-2xl md:text-3xl font-bold text-center mb-2"
          >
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
                    <CheckCircle2
                      className="size-4 text-primary shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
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
                  <Link to={ctaTo}>
                    {t("public.exploreSampleFree")}{" "}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Principles */}
      <section
        aria-labelledby="principles-title"
        className="px-4 py-16 bg-muted/40"
      >
        <div className="max-w-5xl mx-auto">
          <h2
            id="principles-title"
            className="text-2xl md:text-3xl font-bold text-center mb-10"
          >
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
                  icon: SearchCheck,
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
                  <p.icon
                    className="size-8 text-primary mb-3"
                    aria-hidden="true"
                  />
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

      {/* Pricing */}
      <section
        id="pricing"
        aria-labelledby="pricing-title"
        className="px-4 py-16 scroll-mt-20"
      >
        <div className="max-w-4xl mx-auto">
          <h2
            id="pricing-title"
            className="text-2xl md:text-3xl font-bold text-center mb-2"
          >
            {t("public.pricingTitle")}
          </h2>
          <p className="text-muted-foreground text-center mb-10">
            {t("public.pricingDesc")}
          </p>
          <div className="grid md:grid-cols-2 gap-6 items-stretch">
            <Card className="shadow-sm">
              <CardContent className="pt-6 flex flex-col h-full">
                <h3 className="font-semibold">{t("public.planFreeName")}</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {t("public.planFreeSubtitle")}
                </p>
                <p className="text-4xl font-semibold mb-6">
                  {t("public.planFreePrice")}
                  <span className="text-base font-normal text-muted-foreground">
                    {" "}
                    {t("public.planFreePeriod")}
                  </span>
                </p>
                <ul className="space-y-2 text-sm flex-1">
                  {[
                    "public.planFreeFeature1",
                    "public.planFreeFeature2",
                    "public.planFeatureFrameworks",
                    "public.planFeatureExport",
                    "public.planFreeFeature5",
                  ].map(k => (
                    <li key={k} className="flex items-start gap-2">
                      <CheckCircle2
                        className="size-4 text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{t(k as never)}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="lg"
                  variant="outline"
                  className="mt-6 gap-2"
                  asChild
                >
                  <Link to={ctaTo}>
                    {t("public.startFreeTrial")}{" "}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
            <Card className="shadow-sm border-primary/50 relative">
              <span className="absolute -top-3 left-6 text-xs font-medium rounded-full bg-primary text-primary-foreground px-2.5 py-0.5">
                {t("public.mostPopular")}
              </span>
              <CardContent className="pt-6 flex flex-col h-full">
                <h3 className="font-semibold">{t("public.planFounderName")}</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {t("public.planFounderSubtitle")}
                </p>
                <p className="text-4xl font-semibold mb-6">
                  {t("public.planFounderPrice")}
                  <span className="text-base font-normal text-muted-foreground">
                    {t("public.perMonth")}
                  </span>
                </p>
                <ul className="space-y-2 text-sm flex-1">
                  {[
                    "public.planFounderFeature1",
                    "public.planFounderFeature2",
                    "public.planFounderFeature3",
                    "public.planFounderFeature4",
                    "public.planFounderFeature5",
                  ].map(k => (
                    <li key={k} className="flex items-start gap-2">
                      <CheckCircle2
                        className="size-4 text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{t(k as never)}</span>
                    </li>
                  ))}
                </ul>
                <Button size="lg" className="mt-6 gap-2" asChild>
                  <Link to={ctaTo}>
                    {t("public.planFounderCta")}{" "}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {(
              [
                "public.trustPrivate",
                "public.trustOwnKey",
                "public.trustCancel",
              ] as const
            ).map(k => (
              <li key={k} className="flex items-center gap-1.5">
                <CheckCircle2
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                {t(k)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="px-4 py-16 bg-muted/40">
        <div className="max-w-3xl mx-auto">
          <h2
            id="faq-title"
            className="text-2xl md:text-3xl font-bold text-center mb-10"
          >
            {t("public.faqTitle")}
          </h2>
          <div className="space-y-3">
            {FAQ_KEYS.map(n => (
              <details
                key={n}
                className="group rounded-xl border bg-background px-5 py-4"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-4 font-medium list-none [&::-webkit-details-marker]:hidden">
                  {t(`public.faq${n}Q` as never)}
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">
                  {t(`public.faq${n}A` as never)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA (legal footer lives in PublicLayout) */}
      <section className="px-4 py-20">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <div aria-hidden="true" className="mx-auto h-px w-16 bg-brass" />
          <h2 className="text-3xl md:text-4xl font-bold">
            {t("public.ctaTitle")}
          </h2>
          <p className="text-muted-foreground text-lg">{t("public.ctaDesc")}</p>
          <Button size="lg" className="gap-2 text-base px-8" asChild>
            <Link to={ctaTo}>
              {t("public.startFreeTrial")}{" "}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground">
            {t("public.heroMicroTrust")}
          </p>
        </div>
      </section>
    </div>
  );
}
