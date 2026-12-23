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
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

const PLANS = [
  {
    id: "free" as const,
    name: "Free trial",
    subtitle: "Cloud AI included — no API key needed",
    price: "€0",
    period: "to start",
    icon: Sparkles,
    color: "text-emerald-500",
    borderColor: "border-emerald-500/50",
    bgColor: "bg-emerald-500/5",
    features: [
      "3 strategy engagements included",
      "Enough to take one decision all the way to a board-ready deck",
      "All 8 frameworks, guided step by step",
      "PPTX, PDF and HTML export",
      "Sample engagement to explore first",
    ],
    cta: "Start free trial",
    popular: true,
  },
  {
    id: "starter" as const,
    name: "Founder",
    subtitle: "For founders and executives deciding often",
    price: "€49",
    period: "/month",
    icon: Cloud,
    color: "text-blue-500",
    borderColor: "border-blue-500/30",
    bgColor: "bg-blue-500/5",
    features: [
      "Effectively unlimited engagements",
      "Cloud AI included — or use your own API key if you prefer",
      "All 8 frameworks, guided step by step",
      "PPTX, PDF and HTML export",
      "Cancel anytime",
    ],
    cta: "Subscribe — €49/mo",
    popular: false,
  },
] as const;

export function OnboardingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState<string | null>(null);

  const profile = useQuery(api.subscriptions.profile);
  const startFreeTrial = useMutation(api.subscriptions.startFreeTrial);
  const createCheckout = useAction(api.stripe.createCheckout);

  // If checkout was successful, redirect to dashboard
  const checkoutStatus = searchParams.get("checkout");
  if (checkoutStatus === "success") {
    // The webhook will have set up the subscription
    navigate("/dashboard", { replace: true });
    return null;
  }

  // If already onboarded, go to dashboard
  if (profile?.onboardingComplete) {
    navigate("/dashboard", { replace: true });
    return null;
  }

  const handleSelect = async (planId: "free" | "starter") => {
    setLoading(planId);
    try {
      if (planId === "free") {
        await startFreeTrial();
        navigate("/dashboard", { replace: true });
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
          <div className="flex items-center justify-center size-9 rounded-lg bg-primary text-primary-foreground font-bold text-sm">
            M
          </div>
          <span className="font-semibold text-lg">McKinsead</span>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center mb-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            <Sparkles className="size-4" />
            Welcome to McKinsead
          </div>
          <h1 className="text-3xl font-bold tracking-tight mb-3">
            Start with a free trial
          </h1>
          <p className="text-muted-foreground text-lg">
            A consultant's discipline without the consultant: answer a few
            questions, work through the evidence, and finish with a deck you can
            take to your board. No API key needed to start.
          </p>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl w-full">
          {PLANS.map(plan => (
            <Card
              key={plan.id}
              className={cn(
                "relative flex flex-col transition-all hover:shadow-lg",
                plan.popular && "ring-2 ring-blue-500 shadow-lg scale-[1.02]",
                plan.borderColor,
              )}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-blue-500 text-white hover:bg-blue-600 gap-1">
                    <Zap className="size-3" />
                    Most Popular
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
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                </div>
                <CardDescription>{plan.subtitle}</CardDescription>
                <div className="pt-2">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground text-sm">
                    {plan.period}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className={cn("size-4 mt-0.5 shrink-0", plan.color)}
                      />
                      <span>{f}</span>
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
                        ? "Setting up…"
                        : "Redirecting to Stripe…"}
                    </>
                  ) : (
                    <>
                      {plan.cta}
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
            <span>Your engagements stay private to your account</span>
          </div>
          <div className="flex items-center gap-2">
            <Key className="size-4" />
            <span>
              BYOK keys are stored securely on our servers, never shown again
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Headphones className="size-4" />
            <span>Prefer your own API key? Add it later in Settings</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="size-4" />
            <span>Cancel the Founder plan anytime</span>
          </div>
        </div>
      </main>
    </div>
  );
}
