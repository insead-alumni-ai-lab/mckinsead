import { useAction, useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BarChart3,
  Building2,
  Columns,
  Copy,
  Globe,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Rocket,
  Tag,
  Trophy,
  UserPlus,
  Wallet,
  Wrench,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppIcon, ICON } from "@/components/AppIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { type TranslationKey, useLanguage } from "@/i18n";
import {
  byRecentActivity,
  checkInDue,
  committeeInfo,
  decisionReasons,
  lastActivityAt,
} from "@/lib/cockpit";
import { notify } from "@/lib/toast";
import { api } from "../../convex/_generated/api";
import {
  DECISION_TEMPLATES,
  getDecisionTemplate,
} from "../../convex/decisionTemplates";
import {
  nextMilestone,
  parseActionPlanData,
  planProgress,
} from "../../convex/actionPlan";

// Sprint 21: decision templates (shared pure module). Icons are
// presentation-only; content lives in convex/decisionTemplates.ts.
const TEMPLATE_ICONS: Record<string, typeof Globe> = {
  "market-entry": Globe,
  pricing: Tag,
  pivot: Columns,
  fundraising: Wallet,
  "key-hire": UserPlus,
  "competitor-response": AlertTriangle,
  "cost-margin": Wrench,
  "product-launch": Rocket,
};
const FRAMEWORK_LABELS: Record<string, string> = {
  swot: "SWOT",
  pestel: "PESTEL",
  porter5: "Porter 5",
  bcg: "BCG",
  ansoff: "Ansoff",
  sipoc: "SIPOC",
  value_chain: "Value Chain",
  root_cause: "Root Cause",
};

const WORKFLOW_STEPS = [
  {
    icon: ICON.scope,
    stageKey: "dashboard.workflow.scope",
    descKey: "dashboard.workflow.scopeDesc",
  },
  {
    icon: ICON.diagnose,
    stageKey: "dashboard.workflow.diagnose",
    descKey: "dashboard.workflow.diagnoseDesc",
  },
  {
    icon: ICON.hypothesize,
    stageKey: "dashboard.workflow.hypothesize",
    descKey: "dashboard.workflow.hypothesizeDesc",
  },
  {
    icon: ICON.analyze,
    stageKey: "dashboard.workflow.analyze",
    descKey: "dashboard.workflow.analyzeDesc",
  },
  {
    icon: ICON.synthesize,
    stageKey: "dashboard.workflow.synthesize",
    descKey: "dashboard.workflow.synthesizeDesc",
  },
  {
    icon: ICON.communicate,
    stageKey: "dashboard.workflow.communicate",
    descKey: "dashboard.workflow.communicateDesc",
  },
  {
    icon: ICON.export,
    stageKey: "dashboard.workflow.export",
    descKey: "dashboard.workflow.exportDesc",
  },
] as const;

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const checkoutResult = searchParams.get("checkout");
  const { t, lang, formatDate, formatNumber } = useLanguage();
  const stageLabels: Record<string, string> = {
    scoping: t("dashboard.stage.scoping"),
    frameworks: t("dashboard.stage.frameworks"),
    hypothesis: t("dashboard.stage.hypothesis"),
    analysis: t("dashboard.stage.analysis"),
    synthesis: t("dashboard.stage.synthesis"),
    communication: t("dashboard.stage.communication"),
    export: t("dashboard.stage.export"),
  };
  const roleLabels: Record<string, string> = {
    owner: t("common.owner"),
    editor: t("common.editor"),
    commenter: t("common.commenter"),
    viewer: t("common.viewer"),
  };
  const pct = (value: number) =>
    formatNumber(value / 100, { style: "percent", maximumFractionDigits: 0 });

  // ─── Convex data ─────────────────────────────────────────
  const engagements = useQuery(api.engagements.list) ?? [];
  const sharedEngagements = useQuery(api.collaboration.sharedWithMe) ?? [];
  const subscription = useQuery(api.subscriptions.current);
  const userAiConfigs = useQuery(api.userAiConfig.list) ?? [];
  const createEngagement = useMutation(api.engagements.create);
  const createSample = useMutation(api.engagements.createSample);
  const setAutopilotState = useMutation(api.autopilot.setState);
  const removeEngagement = useMutation(api.engagements.remove);
  const cloneEngagement = useMutation(api.engagements.clone);
  const toggleArchive = useMutation(api.engagements.toggleArchive);
  const createCheckout = useAction(api.stripe.createCheckout);
  const gamificationProfile = useQuery(api.gamification.getProfile);
  const [showCompare, setShowCompare] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Cloud AI is included in the free trial and Founder plan, so there
  // is no API-key wall. Bringing your own key stays optional in Settings.
  const isFree = !subscription || subscription.plan === "free";
  void userAiConfigs;

  // ─── Local state ─────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [showAutopilot, setShowAutopilot] = useState(false);
  const [autopilotProblem, setAutopilotProblem] = useState("");
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitMessage, setLimitMessage] = useState("");
  const [company, setCompany] = useState("");
  const [industry, setIndustry] = useState("");
  const [question, setQuestion] = useState("");
  const [geos, setGeos] = useState("");
  const [competitors, setCompetitors] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [creating, setCreating] = useState(false);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);

  // Show onboarding for first-time users
  useEffect(() => {
    const seen = localStorage.getItem("mckinsead_onboarding_complete");
    if (!seen && engagements.length === 0) {
      setShowOnboarding(true);
    }
  }, [engagements.length]);

  const handleCreate = async () => {
    if (!company.trim() || creating) return;
    setCreating(true);

    try {
      const result = await createEngagement({
        company,
        industry,
        question: question || undefined,
        geographies: geos || undefined,
        competitors: competitors || undefined,
        template: selectedTemplate || undefined,
      });

      if (result.success && result.engagementId) {
        setShowCreate(false);
        resetForm();
        navigate(`/engagement/${result.engagementId}`);
      } else {
        // Session limit reached
        setShowCreate(false);
        setLimitMessage(result.reason ?? t("dashboard.sessionLimitReached"));
        setShowLimitModal(true);
      }
    } catch (err) {
      notify.error(t("common.toast.error"));
    } finally {
      setCreating(false);
    }
  };

  const handleAutopilot = async () => {
    if (!autopilotProblem.trim() || !company.trim() || creating) return;
    setCreating(true);
    try {
      const result = await createEngagement({
        company,
        industry: industry.trim() || t("dashboard.notSpecified"),
        question: autopilotProblem.trim(),
        geographies: geos || undefined,
        competitors: competitors || undefined,
        template: selectedTemplate || undefined,
      });
      if (result.success && result.engagementId) {
        await setAutopilotState({
          engagementId: result.engagementId,
          enabled: true,
          problem: autopilotProblem.trim(),
          status: "running",
          step: "scoping",
        });
        setShowAutopilot(false);
        setAutopilotProblem("");
        resetForm();
        navigate(`/engagement/${result.engagementId}`);
      } else {
        setShowAutopilot(false);
        setLimitMessage(result.reason ?? t("dashboard.sessionLimitReached"));
        setShowLimitModal(true);
      }
    } catch (err) {
      notify.error(t("common.toast.error"));
    } finally {
      setCreating(false);
    }
  };

  const handleUpgrade = async (plan: "starter" = "starter") => {
    setUpgrading(plan);
    try {
      const result = await createCheckout({ plan });
      if (result?.url) {
        window.location.href = result.url;
      }
    } catch (err) {
      notify.error(t("common.toast.error"));
    } finally {
      setUpgrading(null);
    }
  };

  const [openingSample, setOpeningSample] = useState(false);
  const handleOpenSample = async () => {
    if (openingSample) return;
    setOpeningSample(true);
    try {
      const result = await createSample({});
      if (result.engagementId) navigate(`/engagement/${result.engagementId}`);
    } catch (err) {
      notify.error(t("common.toast.error"));
    } finally {
      setOpeningSample(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeEngagement({ id: id as never });
      notify.success(t("common.toast.deleted"));
    } catch {
      notify.error(t("common.toast.error"));
    }
    setDeleteConfirm(null);
  };

  const handleClone = async (id: string) => {
    try {
      const result = await cloneEngagement({ id: id as never });
      if (result.success && result.engagementId) {
        navigate(`/engagement/${result.engagementId}`);
      } else if (!result.success) {
        setLimitMessage(result.reason ?? t("dashboard.couldNotClone"));
        setShowLimitModal(true);
      }
    } catch (err) {
      notify.error(t("common.toast.error"));
    }
  };

  const handleArchive = async (id: string) => {
    const wasArchived = engagements.find(e => e._id === id)?.archived;
    try {
      await toggleArchive({ id: id as never });
      notify.success(
        t(wasArchived ? "common.toast.unarchived" : "common.toast.archived"),
      );
    } catch {
      notify.error(t("common.toast.error"));
    }
  };

  const resetForm = () => {
    setCompany("");
    setIndustry("");
    setQuestion("");
    setGeos("");
    setCompetitors("");
    setSelectedTemplate("");
  };

  const stageColor = (stage: string) => {
    const colors: Record<string, string> = {
      scoping: "bg-info/10 text-info",
      frameworks: "bg-indigo-500/10 text-indigo-600",
      hypothesis: "bg-violet-500/10 text-violet-600",
      analysis: "bg-purple-500/10 text-purple-600",
      synthesis: "bg-fuchsia-500/10 text-fuchsia-600",
      communication: "bg-pink-500/10 text-pink-600",
      export: "bg-success/10 text-success",
    };
    return colors[stage] || "bg-muted text-muted-foreground";
  };

  // Sprint 21: decision-template picker shared by create + autopilot.
  const chosenTemplate = getDecisionTemplate(selectedTemplate);
  const templatePicker = (
    <div className="space-y-2">
      <Label htmlFor="decision-template">{t("dashboard.templateLabel")}</Label>
      <select
        id="decision-template"
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={selectedTemplate}
        onChange={e => setSelectedTemplate(e.target.value)}
      >
        <option value="">{t("dashboard.templateNone")}</option>
        {DECISION_TEMPLATES.map(tpl => (
          <option key={tpl.id} value={tpl.id}>
            {t(tpl.titleKey as TranslationKey)}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">
        {t("dashboard.templateHint")}
      </p>
      {chosenTemplate && (
        <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-sm">
          <p className="text-muted-foreground">
            {t(chosenTemplate.descKey as TranslationKey)}
          </p>
          <div className="flex flex-wrap gap-1">
            {chosenTemplate.frameworks.map(f => (
              <Badge key={f} variant="secondary" className="text-xs">
                {FRAMEWORK_LABELS[f] ?? f}
              </Badge>
            ))}
          </div>
          <p className="font-medium text-xs">
            {t("dashboard.templateStarterQuestions")}
          </p>
          <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
            {chosenTemplate.starterQuestions[lang].map(q => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="font-medium text-xs">
            {t("dashboard.templateEvidence")}
          </p>
          <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
            {chosenTemplate.evidenceChecklist[lang].map(e => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p className="text-xs italic text-muted-foreground">
            {t("dashboard.templateExample")}:{" "}
            {chosenTemplate.exampleProblem[lang]}
          </p>
        </div>
      )}
    </div>
  );

  const sessionsUsed = subscription?.sessionsUsed ?? 0;
  const sessionsLimit = subscription?.sessionsLimit ?? 0;
  const sessionsRemaining = Math.max(0, sessionsLimit - sessionsUsed);
  const isAtLimit = sessionsUsed >= sessionsLimit;

  return (
    <div className="space-y-8">
      {checkoutResult === "success" && (
        <div className="rounded-lg border border-success/30 bg-success/10 p-4 text-sm">
          {t("settings.checkoutSuccess")}
        </div>
      )}
      {checkoutResult === "canceled" && (
        <div className="rounded-lg border p-4 text-sm text-muted-foreground">
          {t("settings.checkoutCanceled")}
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            {t("dashboard.title")}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("dashboard.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Session counter badge */}
          {subscription && (
            <div
              className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border ${
                isAtLimit
                  ? "border border-destructive/40 bg-destructive/10 text-destructive border border-destructive/40 bg-destructive text-destructive"
                  : sessionsRemaining <= 2
                    ? "border border-warning/40 bg-warning/10 text-warning border border-warning/40 bg-warning text-warning"
                    : "border border-border bg-muted/50 text-muted-foreground"
              }`}
            >
              <Zap className="size-3.5" />
              <span className="font-medium">
                {formatNumber(sessionsRemaining)}
              </span>
              <span className="text-xs">
                {t(
                  isFree
                    ? "dashboard.engagementsLeftTrial"
                    : "dashboard.engagementsLeft",
                  { limit: formatNumber(sessionsLimit) },
                )}
              </span>
            </div>
          )}
          <Dialog open={showAutopilot} onOpenChange={setShowAutopilot}>
            <DialogTrigger asChild>
              <Button className="gap-2" disabled={isAtLimit}>
                <Sparkles className="size-4" /> {t("common.autopilot")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{t("dashboard.autopilotTitle")}</DialogTitle>
                <DialogDescription>
                  {t("dashboard.autopilotDesc")}
                  {sessionsRemaining > 0 && (
                    <span className="block mt-1 text-xs">
                      {t(
                        isFree
                          ? sessionsRemaining === 1
                            ? "dashboard.willUseSingularTrial"
                            : "dashboard.willUsePluralTrial"
                          : sessionsRemaining === 1
                            ? "dashboard.willUseSingular"
                            : "dashboard.willUsePlural",
                        { count: formatNumber(sessionsRemaining) },
                      )}
                    </span>
                  )}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="autopilot-problem">
                    {t("dashboard.problemLabel")}
                  </Label>
                  <TextareaWithMic
                    id="autopilot-problem"
                    placeholder={t("dashboard.autopilotProblemPlaceholder")}
                    value={autopilotProblem}
                    onChange={e => setAutopilotProblem(e.target.value)}
                    onTranscription={text => setAutopilotProblem(text)}
                    captureOptions={{ language: lang }}
                    rows={3}
                  />
                </div>
                {templatePicker}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="autopilot-company">
                      {t("dashboard.companyLabel")}
                    </Label>
                    <Input
                      id="autopilot-company"
                      placeholder={t("dashboard.companyPlaceholder")}
                      value={company}
                      onChange={e => setCompany(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="autopilot-industry">
                      {t("common.industry")}
                    </Label>
                    <Input
                      id="autopilot-industry"
                      placeholder={t("dashboard.industryPlaceholderAutopilot")}
                      value={industry}
                      onChange={e => setIndustry(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setShowAutopilot(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  onClick={handleAutopilot}
                  disabled={
                    !autopilotProblem.trim() || !company.trim() || creating
                  }
                >
                  {creating && <Loader2 className="size-4 mr-2 animate-spin" />}
                  {t("dashboard.startAutopilot")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2" disabled={isAtLimit}>
                <Plus className="size-4" /> {t("common.newEngagement")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {t("dashboard.newStrategyEngagement")}
                </DialogTitle>
                <DialogDescription>
                  {t("dashboard.createDesc")}
                  {sessionsRemaining > 0 && (
                    <span className="block mt-1 text-xs">
                      {t(
                        isFree
                          ? sessionsRemaining === 1
                            ? "dashboard.willUseSingularTrial"
                            : "dashboard.willUsePluralTrial"
                          : sessionsRemaining === 1
                            ? "dashboard.willUseSingular"
                            : "dashboard.willUsePlural",
                        { count: formatNumber(sessionsRemaining) },
                      )}
                    </span>
                  )}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="create-company">
                    {t("dashboard.companyNameLabel")}
                  </Label>
                  <Input
                    id="create-company"
                    placeholder={t("dashboard.companyPlaceholder")}
                    value={company}
                    onChange={e => setCompany(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="create-industry">
                    {t("dashboard.industryLabelRequired")}
                  </Label>
                  <Input
                    id="create-industry"
                    placeholder={t("dashboard.industryPlaceholderCreate")}
                    value={industry}
                    onChange={e => setIndustry(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="create-question">
                    {t("dashboard.situationLabel")}
                  </Label>
                  <TextareaWithMic
                    id="create-question"
                    placeholder={t("dashboard.situationPlaceholder")}
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    onTranscription={text => setQuestion(text)}
                    captureOptions={{ language: lang }}
                  />
                </div>
                {templatePicker}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="create-geographies">
                      {t("dashboard.geographiesLabel")}
                    </Label>
                    <Input
                      id="create-geographies"
                      placeholder={t("dashboard.geographiesPlaceholder")}
                      value={geos}
                      onChange={e => setGeos(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="create-competitors">
                      {t("dashboard.competitorsLabel")}
                    </Label>
                    <Input
                      id="create-competitors"
                      placeholder={t("dashboard.competitorsPlaceholder")}
                      value={competitors}
                      onChange={e => setCompetitors(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreate(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={!company.trim() || creating}
                >
                  {creating && <Loader2 className="size-4 mr-2 animate-spin" />}
                  {t("dashboard.createEngagement")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Session limit banner */}
      {isAtLimit && subscription && (
        <Card className="border border-destructive/40 bg-destructive/10">
          <CardContent className="flex items-center gap-4 py-4">
            <div className="rounded-full bg-destructive/10 p-2.5">
              <AlertTriangle className="size-5 text-destructive" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-destructive">
                {t("dashboard.limitReached")}
              </p>
              <p className="text-sm text-destructive">
                {t(
                  subscription.plan === "free"
                    ? sessionsLimit === 1
                      ? "dashboard.limitUsedTrialSingular"
                      : "dashboard.limitUsedTrial"
                    : sessionsLimit === 1
                      ? "dashboard.limitUsedFounderSingular"
                      : "dashboard.limitUsedFounder",
                  { count: formatNumber(sessionsLimit) },
                )}
              </p>
            </div>
            {subscription.plan === "free" && (
              <Button
                size="sm"
                className="shrink-0"
                onClick={() => handleUpgrade()}
                disabled={upgrading !== null}
              >
                {upgrading && <Loader2 className="size-4 mr-2 animate-spin" />}
                {t("dashboard.upgradeFounder")}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Limit Reached Modal (shown after failed creation attempt) */}
      <Dialog open={showLimitModal} onOpenChange={setShowLimitModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" />
              {t("dashboard.limitReached")}
            </DialogTitle>
            <DialogDescription>{limitMessage}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {subscription?.plan === "free" && (
              <Button
                className="w-full gap-2"
                onClick={() => {
                  setShowLimitModal(false);
                  handleUpgrade();
                }}
                disabled={upgrading !== null}
              >
                {upgrading === "starter" && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <Zap className="size-4" />
                {t("dashboard.upgradeFounder")}
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowLimitModal(false)}>
              {t("dashboard.maybeLater")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog
        open={deleteConfirm !== null}
        onOpenChange={() => setDeleteConfirm(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("dashboard.deleteEngagementTitle")}</DialogTitle>
            <DialogDescription>
              {t("dashboard.deleteEngagementDesc")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
            >
              {t("common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Onboarding Tutorial */}
      <Dialog
        open={showOnboarding}
        onOpenChange={open => {
          if (!open) {
            setShowOnboarding(false);
            localStorage.setItem("mckinsead_onboarding_complete", "1");
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-center text-xl">
              {onboardingStep === 0 && t("dashboard.onboarding.welcomeTitle")}
              {onboardingStep === 1 &&
                t("dashboard.onboarding.methodologyTitle")}
              {onboardingStep === 2 && t("dashboard.onboarding.aiTitle")}
              {onboardingStep === 3 && t("dashboard.onboarding.readyTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {onboardingStep === 0 && (
              <div className="text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  {t("dashboard.onboarding.welcomeDesc")}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                  {[
                    {
                      icon: ICON.scope,
                      label: t("dashboard.onboarding.frameProblems"),
                      desc: t("dashboard.onboarding.frameProblemsDesc"),
                    },
                    {
                      icon: ICON.analyze,
                      label: t("dashboard.onboarding.runFrameworks"),
                      desc: t("dashboard.onboarding.runFrameworksDesc"),
                    },
                    {
                      icon: ICON.export,
                      label: t("dashboard.onboarding.exportReports"),
                      desc: t("dashboard.onboarding.exportReportsDesc"),
                    },
                  ].map(f => (
                    <div
                      key={f.label}
                      className="bg-muted/50 rounded-lg p-3 text-center"
                    >
                      <div className="mb-1.5 flex justify-center text-primary">
                        <AppIcon icon={f.icon} className="size-6" />
                      </div>
                      <div className="text-xs font-semibold">{f.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {f.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {onboardingStep === 1 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground mb-3 text-center">
                  {t("dashboard.onboarding.methodologyIntro")}
                </p>
                {WORKFLOW_STEPS.map((step, i) => (
                  <div
                    key={step.stageKey}
                    className="flex items-center gap-3 py-1.5"
                  >
                    <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-sm">
                        <AppIcon icon={step.icon} />
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold">
                        {formatNumber(i + 1)}. {t(step.stageKey)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(step.descKey)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {onboardingStep === 2 && (
              <div className="text-center space-y-4">
                <p className="text-sm text-muted-foreground">
                  {t("dashboard.onboarding.aiDesc")}
                </p>
                <div className="space-y-2 text-left">
                  {[
                    {
                      icon: ICON.sparkles,
                      text: t("dashboard.onboarding.aiBullet1"),
                    },
                    {
                      icon: ICON.comments,
                      text: t("dashboard.onboarding.aiBullet2"),
                    },
                    {
                      icon: ICON.diagnose,
                      text: t("dashboard.onboarding.aiBullet3"),
                    },
                    {
                      icon: ICON.analyze,
                      text: t("dashboard.onboarding.aiBullet4"),
                    },
                  ].map(item => (
                    <div
                      key={item.text}
                      className="flex items-start gap-2 text-sm"
                    >
                      <span className="mt-0.5 text-primary">
                        <AppIcon icon={item.icon} />
                      </span>
                      <span className="text-muted-foreground">{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {onboardingStep === 3 && (
              <div className="text-center space-y-4">
                <div className="mb-2 flex justify-center text-primary">
                  <AppIcon icon={ICON.compass} className="size-10" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {t("dashboard.onboarding.readyDesc")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("dashboard.onboarding.readyTip")}
                </p>
              </div>
            )}
          </div>
          <DialogFooter className="flex items-center justify-between">
            <div className="flex gap-1">
              {[0, 1, 2, 3].map(i => (
                <div
                  key={i}
                  className={`size-2 rounded-full transition-colors ${i === onboardingStep ? "bg-primary" : "bg-muted"}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {onboardingStep > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOnboardingStep(onboardingStep - 1)}
                >
                  {t("common.back")}
                </Button>
              )}
              {onboardingStep < 3 ? (
                <Button
                  size="sm"
                  onClick={() => setOnboardingStep(onboardingStep + 1)}
                >
                  {t("common.next")}
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setShowOnboarding(false);
                    localStorage.setItem("mckinsead_onboarding_complete", "1");
                  }}
                >
                  {t("common.signUp")}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cockpit (sprint 19): decisions + plans due first */}
      {engagements.some(e => !e.archived) && (
        <section aria-label={t("dashboard.cockpitTitle")} className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">
              {t("dashboard.cockpitTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("dashboard.cockpitDesc")}
            </p>
          </div>
          {(() => {
            const decisions = engagements
              .filter(e => !e.archived)
              .map(eng => ({ eng, reasons: decisionReasons(eng) }))
              .filter(item => item.reasons.length > 0);
            const plans = engagements
              .filter(e => !e.archived)
              .map(eng => ({ eng, data: parseActionPlanData(eng.planData) }))
              .filter(
                (
                  item,
                ): item is typeof item & {
                  data: NonNullable<typeof item.data>;
                } =>
                  item.data !== null &&
                  item.data.plan.initiatives.some(i => i.status !== "done"),
              );
            const now = Date.now();
            return (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      {t("dashboard.needsDecision")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {decisions.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t("dashboard.noDecisions")}
                      </p>
                    )}
                    {decisions.slice(0, 5).map(({ eng, reasons }) => (
                      <button
                        key={eng._id}
                        onClick={() => navigate(`/engagement/${eng._id}`)}
                        className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted/50 transition-colors"
                      >
                        <AlertTriangle className="size-4 shrink-0 text-warning" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {eng.company}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {reasons
                              .map(r => t(`dashboard.reason.${r}`))
                              .join(" · ")}
                          </span>
                        </span>
                        <ArrowRight className="size-4 text-muted-foreground" />
                      </button>
                    ))}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      {t("dashboard.activePlans")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {plans.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t("dashboard.noDecisions")}
                      </p>
                    )}
                    {plans.map(({ eng, data }) => {
                      const next = nextMilestone(data.plan);
                      const progress = planProgress(data.plan);
                      const due = checkInDue(data, now);
                      const committee = committeeInfo(eng, now);
                      return (
                        <button
                          key={eng._id}
                          onClick={() => navigate(`/engagement/${eng._id}`)}
                          className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted/50 transition-colors"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {eng.company}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {next
                                ? t("dashboard.nextMilestone", {
                                    days: formatNumber(next.milestone.horizon),
                                    text: next.milestone.text,
                                    title: next.initiative.title,
                                  })
                                : data.plan.objective}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              <Badge variant="secondary">
                                {t("dashboard.milestones", {
                                  done: formatNumber(progress.milestonesDone),
                                  total: formatNumber(progress.milestonesTotal),
                                })}
                              </Badge>
                              {due.dueCount > 0 ? (
                                <Badge
                                  variant="outline"
                                  className="border-warning/40 text-warning"
                                >
                                  {t("dashboard.checkInDue", {
                                    count: formatNumber(due.dueCount),
                                  })}
                                  {" · "}
                                  {t("dashboard.checkInDueDays", {
                                    days: formatNumber(due.oldestDays),
                                  })}
                                </Badge>
                              ) : due.nextDueAt ? (
                                <Badge variant="outline">
                                  {t("dashboard.checkInNext", {
                                    date: formatDate(due.nextDueAt, {
                                      month: "short",
                                      day: "numeric",
                                    }),
                                  })}
                                </Badge>
                              ) : null}
                              {committee.overdue ? (
                                <Badge
                                  variant="outline"
                                  className="border-destructive/40 text-destructive"
                                >
                                  {t("dashboard.committeeOverdue")}
                                </Badge>
                              ) : committee.nextAt ? (
                                <Badge variant="outline">
                                  {t("dashboard.committeeNext", {
                                    date: formatDate(committee.nextAt, {
                                      month: "short",
                                      day: "numeric",
                                    }),
                                  })}
                                </Badge>
                              ) : null}
                              {committee.openCount > 0 && (
                                <Badge variant="outline">
                                  {t("dashboard.openDecisions", {
                                    count: formatNumber(committee.openCount),
                                  })}
                                </Badge>
                              )}
                            </span>
                          </span>
                          {due.dueCount > 0 && (
                            <span className="shrink-0 text-xs font-medium text-primary">
                              {t("dashboard.checkInNow")}
                            </span>
                          )}
                          <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                        </button>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>
            );
          })()}
        </section>
      )}

      {/* Engagements */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">
            {t("dashboard.yourEngagements")}
          </h2>
          <div className="flex items-center gap-2">
            {!engagements.some(e => e.template === "sample") && (
              <button
                onClick={handleOpenSample}
                disabled={openingSample}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
              >
                {t("dashboard.viewSample")}
              </button>
            )}
            {engagements.filter(e => !e.archived).length >= 2 && (
              <button
                onClick={() => {
                  setShowCompare(!showCompare);
                  setCompareIds([]);
                }}
                className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full transition-colors ${
                  showCompare
                    ? "bg-violet-500/10 text-violet-600 border border-violet-300 dark:border-violet-800"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                <Columns className="size-3" />
                {t("dashboard.compare")}
              </button>
            )}
            {engagements.some(e => e.archived) && (
              <button
                onClick={() => setShowArchived(!showArchived)}
                className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full transition-colors ${
                  showArchived
                    ? "bg-primary/10 text-primary border border-primary/30"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                <Archive className="size-3" />
                {showArchived
                  ? t("dashboard.hideArchived")
                  : t("dashboard.showArchived", {
                      count: formatNumber(
                        engagements.filter(e => e.archived).length,
                      ),
                    })}
              </button>
            )}
          </div>
        </div>
        {engagements.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <div className="text-5xl mb-4">
                <AppIcon icon={ICON.compass} />
              </div>
              <p className="text-lg mb-2 font-medium">
                {t("dashboard.noEngagements")}
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                {t("dashboard.noEngagementsDesc")}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  variant="outline"
                  onClick={handleOpenSample}
                  disabled={openingSample}
                >
                  {openingSample && (
                    <Loader2 className="size-4 mr-2 animate-spin" />
                  )}
                  {t("dashboard.viewSample")}
                </Button>
                <Button
                  onClick={() =>
                    isAtLimit ? setShowLimitModal(true) : setShowCreate(true)
                  }
                >
                  {t("dashboard.createEngagement")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {engagements
              .filter(e => (showArchived ? e.archived : !e.archived))
              .map(eng => (
                <Card
                  key={eng._id}
                  className={`group cursor-pointer hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-shadow ${eng.archived ? "opacity-60" : ""}`}
                  role="button"
                  tabIndex={0}
                  aria-label={t("dashboard.openEngagement", {
                    company: eng.company,
                  })}
                  onClick={() => navigate(`/engagement/${eng._id}`)}
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/engagement/${eng._id}`);
                    }
                  }}
                >
                  <CardContent className="flex items-center gap-6 py-4">
                    <div className="rounded-lg bg-primary/10 p-3">
                      <Building2 className="size-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold truncate">
                          {eng.company}
                        </h3>
                        <Badge
                          variant="secondary"
                          className={stageColor(eng.stage)}
                        >
                          {stageLabels[eng.stage] ?? eng.stage}
                        </Badge>
                        {eng.template === "sample" && (
                          <Badge variant="outline" className="text-xs">
                            {t("common.sample")}
                          </Badge>
                        )}
                        {eng.archived && (
                          <Badge
                            variant="outline"
                            className="text-xs opacity-70"
                          >
                            <Archive className="size-2.5 mr-1" />{" "}
                            {t("dashboard.archived")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {eng.question || eng.industry}
                      </p>
                    </div>
                    <div className="hidden md:flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="text-right text-xs">
                        <div className="text-muted-foreground">
                          {formatDate(eng._creationTime, {
                            month: "short",
                            day: "numeric",
                          })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium text-foreground">
                          {pct(eng.progress)}
                        </div>
                        <div className="text-xs">{t("dashboard.progress")}</div>
                      </div>
                      <div className="w-24 bg-muted rounded-full h-2">
                        <div
                          className="bg-primary rounded-full h-2 transition-all"
                          style={{ width: `${eng.progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity">
                      <button
                        className="p-2 rounded-md hover:bg-info/10 text-muted-foreground hover:text-info transition-all"
                        onClick={e => {
                          e.stopPropagation();
                          handleClone(eng._id);
                        }}
                        title={t("dashboard.cloneEngagement")}
                        aria-label={t("dashboard.cloneEngagement")}
                      >
                        <Copy className="size-4" />
                      </button>
                      <button
                        className="p-2 rounded-md hover:bg-warning/10 text-muted-foreground hover:text-warning transition-all"
                        onClick={e => {
                          e.stopPropagation();
                          handleArchive(eng._id);
                        }}
                        title={
                          eng.archived
                            ? t("dashboard.unarchive")
                            : t("common.archive")
                        }
                        aria-label={
                          eng.archived
                            ? t("dashboard.unarchiveEngagement")
                            : t("dashboard.archiveEngagement")
                        }
                      >
                        <Archive className="size-4" />
                      </button>
                      <button
                        className="p-2 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                        onClick={e => {
                          e.stopPropagation();
                          setDeleteConfirm(eng._id);
                        }}
                        title={t("dashboard.deleteEngagement")}
                        aria-label={t("dashboard.deleteEngagement")}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              ))}
            {engagements.filter(e => (showArchived ? e.archived : !e.archived))
              .length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Archive className="size-8 mx-auto mb-2 text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    {showArchived
                      ? t("dashboard.noArchived")
                      : t("dashboard.allArchived")}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Shared with you (sprint 7) */}
      {sharedEngagements.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">
            {t("common.sharedWithYou")}
          </h2>
          <div className="grid gap-4">
            {sharedEngagements.map(({ engagement: eng, role }) => (
              <Card
                key={eng._id}
                className="group cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => navigate(`/engagement/${eng._id}`)}
              >
                <CardContent className="flex items-center gap-6 py-4">
                  <div className="rounded-lg bg-primary/10 p-3">
                    <Building2 className="size-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-semibold truncate">{eng.company}</h3>
                      <Badge
                        variant="secondary"
                        className={stageColor(eng.stage)}
                      >
                        {stageLabels[eng.stage] ?? eng.stage}
                      </Badge>
                      <Badge variant="outline">
                        {roleLabels[role] ?? role}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">
                      {eng.question || eng.industry}
                    </p>
                  </div>
                  <div className="hidden md:block text-right">
                    <div className="font-medium">{pct(eng.progress)}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("dashboard.progress")}
                    </div>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Secondary insights, collapsed (sprint 19) */}
      <details className="group rounded-xl border border-border">
        <summary className="cursor-pointer list-none px-5 py-4">
          <span className="font-semibold">{t("dashboard.moreInsights")}</span>
          <span className="block text-sm text-muted-foreground">
            {t("dashboard.moreInsightsDesc")}
          </span>
        </summary>
        <div className="space-y-8 px-5 pb-5">
          {/* Gamification Widget (#16) */}
          {gamificationProfile && (
            <Card className="border border-l-4 border border-l-amber-500">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-warning/10 bg-warning flex items-center justify-center">
                      <Trophy className="size-5 text-warning" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">
                        {t("dashboard.levelStrategist", {
                          level: formatNumber(gamificationProfile.level),
                        })}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t("dashboard.xpEarned", {
                          xp: formatNumber(gamificationProfile.xp),
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {gamificationProfile.allBadges.slice(0, 6).map(badge => (
                      <span
                        key={badge.id}
                        className={`text-lg cursor-default transition-opacity ${gamificationProfile.badges.includes(badge.id) ? "opacity-100" : "opacity-20 grayscale"}`}
                        title={`${badge.name}: ${badge.description}`}
                      >
                        {badge.icon}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-3 bg-muted rounded-full h-2">
                  <div
                    className="bg-warning rounded-full h-2 transition-all"
                    style={{
                      width: `${Math.min(100, gamificationProfile.xp % 100)}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {t("dashboard.xpToNext", {
                    xp: formatNumber(100 - (gamificationProfile.xp % 100)),
                    level: formatNumber(gamificationProfile.level + 1),
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Engagement Comparison (#5) */}
          {showCompare && engagements.filter(e => !e.archived).length >= 2 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Columns className="size-4" />
                  {t("dashboard.compareEngagements")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-4">
                  {engagements
                    .filter(e => !e.archived)
                    .map(eng => (
                      <label
                        key={eng._id}
                        className="flex items-center gap-2 text-sm cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={compareIds.includes(eng._id)}
                          onChange={e => {
                            if (e.target.checked && compareIds.length < 3) {
                              setCompareIds([...compareIds, eng._id]);
                            } else {
                              setCompareIds(
                                compareIds.filter(id => id !== eng._id),
                              );
                            }
                          }}
                          className="rounded"
                        />
                        {eng.company} ({eng.industry})
                      </label>
                    ))}
                </div>
                {compareIds.length >= 2 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border border-collapse">
                      <thead>
                        <tr>
                          <th className="text-left p-2 border-b font-medium text-muted-foreground">
                            {t("dashboard.metric")}
                          </th>
                          {compareIds.map(id => {
                            const eng = engagements.find(e => e._id === id);
                            return (
                              <th
                                key={id}
                                className="text-left p-2 border-b font-medium"
                              >
                                {eng?.company ?? id}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {(
                          [
                            { id: "stage", label: t("dashboard.metricStage") },
                            { id: "progress", label: t("dashboard.progress") },
                            { id: "industry", label: t("common.industry") },
                          ] as const
                        ).map(metric => (
                          <tr key={metric.id}>
                            <td className="p-2 border-b text-muted-foreground">
                              {metric.label}
                            </td>
                            {compareIds.map(id => {
                              const eng = engagements.find(e => e._id === id);
                              const val =
                                metric.id === "stage"
                                  ? eng
                                    ? (stageLabels[eng.stage] ?? eng.stage)
                                    : undefined
                                  : metric.id === "progress"
                                    ? eng
                                      ? pct(eng.progress)
                                      : undefined
                                    : eng?.industry;
                              return (
                                <td key={id} className="p-2 border-b">
                                  {val ?? "—"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Workflow Overview */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {t("dashboard.workflowTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                {WORKFLOW_STEPS.map((step, i) => (
                  <div key={step.stageKey} className="flex items-center">
                    {i > 0 && (
                      <span className="text-muted-foreground mx-1 text-xs">
                        →
                      </span>
                    )}
                    <div className="flex-shrink-0 bg-muted/60 rounded-lg px-3 py-2 text-center min-w-[90px]">
                      <div className="text-xl mb-0.5">
                        <AppIcon icon={step.icon} />
                      </div>
                      <div className="text-xs font-semibold">
                        {t(step.stageKey)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(step.descKey)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Analytics Summary */}
          {engagements.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: t("dashboard.totalEngagements"),
                  value: engagements.filter(e => !e.archived).length,
                  icon: Building2,
                  color: "text-primary",
                },
                {
                  label: t("dashboard.inProgress"),
                  value: engagements.filter(
                    e => e.progress < 100 && !e.archived,
                  ).length,
                  icon: Loader2,
                  color: "text-info",
                },
                {
                  label: t("dashboard.avgProgress"),
                  value: pct(
                    Math.round(
                      engagements
                        .filter(e => !e.archived)
                        .reduce((sum, e) => sum + (e.progress || 0), 0) /
                        Math.max(
                          1,
                          engagements.filter(e => !e.archived).length,
                        ),
                    ),
                  ),
                  icon: BarChart3,
                  color: "text-violet-500",
                },
                {
                  label: t("dashboard.completed"),
                  value: engagements.filter(
                    e =>
                      (e.progress >= 100 || e.stage === "export") &&
                      !e.archived,
                  ).length,
                  icon: Zap,
                  color: "text-success",
                },
              ].map(stat => (
                <Card key={stat.label}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {stat.label}
                        </p>
                        <p className="text-2xl font-bold">
                          {typeof stat.value === "number"
                            ? formatNumber(stat.value)
                            : stat.value}
                        </p>
                      </div>
                      <stat.icon
                        className={`size-8 ${stat.color} opacity-20`}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Stage Distribution & Activity */}
          {engagements.filter(e => !e.archived).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Stage Distribution */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {t("dashboard.stageDistribution")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {(
                      [
                        "scoping",
                        "frameworks",
                        "hypothesis",
                        "analysis",
                        "synthesis",
                        "communication",
                        "export",
                      ] as const
                    ).map(stage => {
                      const count = engagements.filter(
                        e => !e.archived && e.stage === stage,
                      ).length;
                      const total = engagements.filter(e => !e.archived).length;
                      const pct =
                        total > 0 ? Math.round((count / total) * 100) : 0;
                      const colors: Record<string, string> = {
                        scoping: "bg-info",
                        frameworks: "bg-indigo-500",
                        hypothesis: "bg-violet-500",
                        analysis: "bg-purple-500",
                        synthesis: "bg-fuchsia-500",
                        communication: "bg-pink-500",
                        export: "bg-success",
                      };
                      return (
                        <div key={stage} className="flex items-center gap-3">
                          <span className="text-xs w-24 text-muted-foreground">
                            {stageLabels[stage] ?? stage}
                          </span>
                          <div className="flex-1 bg-muted rounded-full h-2.5">
                            <div
                              className={`${colors[stage] ?? "bg-muted"} rounded-full h-2.5 transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium w-6 text-right">
                            {formatNumber(count)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Recent Activity Feed */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {t("dashboard.recentActivity")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-[200px] overflow-y-auto">
                    {byRecentActivity(engagements.filter(e => !e.archived))
                      .slice(0, 5)
                      .map(eng => (
                        <div
                          key={eng._id}
                          className="flex items-center gap-3 cursor-pointer hover:bg-muted/50 rounded-lg p-1.5 -mx-1.5 transition-colors"
                          onClick={() => navigate(`/engagement/${eng._id}`)}
                        >
                          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Building2 className="size-3.5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">
                              {eng.company}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {stageLabels[eng.stage] ?? eng.stage} ·{" "}
                              {pct(eng.progress)} ·{" "}
                              {formatDate(lastActivityAt(eng), {
                                month: "short",
                                day: "numeric",
                              })}
                            </div>
                          </div>
                          <div className="w-12 bg-muted rounded-full h-1.5 shrink-0">
                            <div
                              className="bg-primary rounded-full h-1.5 transition-all"
                              style={{ width: `${eng.progress}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    {engagements.filter(e => !e.archived).length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-4">
                        {t("dashboard.noRecentActivity")}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Quick Start Templates */}
          <div>
            <h2 className="text-lg font-semibold mb-4">
              {t("dashboard.quickStartTemplates")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {DECISION_TEMPLATES.map(tpl => {
                const Icon = TEMPLATE_ICONS[tpl.id] ?? Globe;
                return (
                  <Card
                    key={tpl.id}
                    className="cursor-pointer hover:shadow-md transition-shadow border border-l-4 border border-l-primary"
                    onClick={() => {
                      if (isAtLimit) {
                        setShowLimitModal(true);
                        setLimitMessage(
                          t(
                            isFree
                              ? "dashboard.templateLimitTrial"
                              : "dashboard.templateLimitMonth",
                            { count: formatNumber(sessionsLimit) },
                          ),
                        );
                      } else {
                        setCompany("");
                        setSelectedTemplate(tpl.id);
                        setQuestion(
                          t(tpl.questionKey as TranslationKey) ||
                            t(tpl.descKey as TranslationKey),
                        );
                        setShowCreate(true);
                      }
                    }}
                  >
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className="size-5 text-primary" />
                        <h3 className="font-semibold text-sm">
                          {t(tpl.titleKey as TranslationKey)}
                        </h3>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {t(tpl.descKey as TranslationKey)}
                      </p>
                      <div className="flex flex-wrap gap-1 mb-3">
                        {tpl.frameworks.map(f => (
                          <Badge
                            key={f}
                            variant="secondary"
                            className="text-xs"
                          >
                            {FRAMEWORK_LABELS[f] ?? f}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs italic text-muted-foreground">
                        {t("dashboard.templateExample")}:{" "}
                        {tpl.exampleProblem[lang]}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
