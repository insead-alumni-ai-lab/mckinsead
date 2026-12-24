import { useAction, useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Check,
  Cloud,
  Headphones,
  Key,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Wordmark } from "@/components/Wordmark";
import { useLanguage } from "@/i18n";
import { safeNextPath } from "@/lib/returnPath";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

const PLANS = [
  {
    id: "free" as const,
    nameKey: "common.freeTrial",
    subtitleKey: "public.planFreeSubtitle",
    price: "€0",
    periodKey: "public.planFreePeriod",
    icon: Sparkles,
    color: "text-success",
    borderColor: "border border-success/40",
    bgColor: "bg-success/5",
    featureKeys: [
      "public.planFreeFeature1",
      "public.planFreeFeature2",
      "public.planFeatureFrameworks",
      "public.planFeatureExport",
      "public.planFreeFeature5",
    ],
    ctaKey: "public.startFreeTrial",
    popular: true,
  },
  {
    id: "starter" as const,
    nameKey: "public.planFounderName",
    subtitleKey: "public.planFounderSubtitle",
    price: "€49",
    periodKey: "common.perMonth",
    icon: Cloud,
    color: "text-info",
    borderColor: "border border-info/40",
    bgColor: "bg-info/5",
    featureKeys: [
      "public.planFounderFeature1",
      "public.planFounderFeature2",
      "public.planFeatureFrameworks",
      "public.planFeatureExport",
      "public.planFounderFeature5",
    ],
    ctaKey: "public.planFounderCta",
    popular: false,
  },
] as const;

export function OnboardingPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState<string | null>(null);

  const profile = useQuery(api.subscriptions.profile);
  const startFreeTrial = useMutation(api.subscriptions.startFreeTrial);
  const createCheckout = useAction(api.stripe.createCheckout);

  // If checkout was successful, redirect to dashboard
  const checkoutStatus = searchParams.get("checkout");
  const nextPath = safeNextPath(searchParams.get("next")) ?? "/dashboard";
  if (checkoutStatus === "success") {
    // The webhook will have set up the subscription
    navigate(nextPath, { replace: true });
    return null;
  }

  // If already onboarded, go to dashboard
  if (profile?.onboardingComplete) {
    navigate(nextPath, { replace: true });
    return null;
  }

  const handleSelect = async (planId: "free" | "starter") => {
    setLoading(planId);
    try {
      if (planId === "free") {
        await startFreeTrial();
        navigate(nextPath, { replace: true });
      } else {
        const result = await createCheckout({ plan: planId });
        if (result?.url) {
          window.location.href = result.url;
        }
      }
    } catch (err) {
      console.error("Plan selection error:", err);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-3">
          <Wordmark />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center mb-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            <Sparkles className="size-4" />
            {t("public.welcomeBadge")}
          </div>
          <h1 className="text-3xl font-bold tracking-tight mb-3">
            {t("public.onboardingTitle")}
          </h1>
          <p className="text-muted-foreground text-lg">
            {t("public.onboardingSubtitle")}
          </p>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl w-full">
          {PLANS.map(plan => (
            <Card
              key={plan.id}
              className={cn(
                "relative flex flex-col transition-all hover:shadow-lg",
                plan.popular && "ring-2 ring-info/40 shadow-lg scale-[1.02]",
                plan.borderColor,
              )}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-info text-white hover:bg-info gap-1">
                    <Zap className="size-3" />
                    {t("public.mostPopular")}
                  </Badge>
                </div>
              )}
              <CardHeader className="pb-4">
                <div
                  className={cn(
                    "inline-flex items-center gap-2 mb-2",
                    plan.color,
                  )}
                >
                  <plan.icon className="size-5" />
                  <CardTitle className="text-lg">{t(plan.nameKey)}</CardTitle>
                </div>
                <CardDescription>{t(plan.subtitleKey)}</CardDescription>
                <div className="pt-2">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground text-sm">
                    {t(plan.periodKey)}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {plan.featureKeys.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className={cn("size-4 mt-0.5 shrink-0", plan.color)}
                      />
                      <span>{t(f)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  size="lg"
                  onClick={() => handleSelect(plan.id)}
                  disabled={loading !== null}
                >
                  {loading === plan.id ? (
                    <>
                      <Loader2 className="size-4 mr-2 animate-spin" />
                      {plan.id === "free"
                        ? t("public.settingUp")
                        : t("public.redirectingStripe")}
                    </>
                  ) : (
                    <>
                      {t(plan.ctaKey)}
                      <ArrowRight className="size-4 ml-2" />
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap items-center justify-center gap-8 mt-12 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4" />
            <span>{t("public.trustPrivate")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Key className="size-4" />
            <span>{t("public.trustByok")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Headphones className="size-4" />
            <span>{t("public.trustOwnKey")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="size-4" />
            <span>{t("public.trustCancel")}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
