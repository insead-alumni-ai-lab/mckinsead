import { useAction, useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { useLanguage } from "@/i18n";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { recommendedFrameworks } from "../../../convex/decisionTemplates";
import { parseInterviewData } from "../../../convex/interview";
import {
  fingerprintUpstream,
  isReviewStale,
  parsePartnerReviewData,
  REVIEW_LABELS,
} from "../../../convex/partnerReview";
import { parseProblemData } from "../../../convex/problem";
import { researchDefaultOn } from "./chartData";
import { ProblemPanel } from "./ProblemPanel";
import { type EngagementData, parseApprovedGates, type Stage } from "./types";

/**
 * Autopilot (sprint 3): one problem statement in, guided run to a deck.
 *
 * Orchestration is client-side over the existing Convex actions so the
 * run can pause at decision gates. State is derived from persisted
 * engagement data (stage data + approved gates + framework statuses),
 * plus autopilotData for the problem statement / run status, so
 * leaving and returning resumes at the right step without
 * regenerating completed work. Progress arrives via Convex
 * reactivity (framework statuses, stage data), not streaming.
 */

const FRAMEWORKS = [
  { id: "swot", label: "SWOT" },
  { id: "pestel", label: "PESTEL" },
  { id: "porter5", labelKey: "engagement.framework.porterFiveForces" },
  { id: "bcg", labelKey: "engagement.framework.bcgMatrix" },
  { id: "ansoff", labelKey: "engagement.framework.ansoffMatrix" },
  { id: "sipoc", label: "SIPOC" },
  { id: "value_chain", labelKey: "engagement.framework.valueChain" },
  { id: "root_cause", labelKey: "engagement.framework.rootCause" },
] as const;

type Step =
  | "problem"
  | "confirm-problem"
  | "confirm-scope"
  | "frameworks"
  | "hypothesis"
  | "confirm-hypothesis"
  | "analysis"
  | "review-gaps"
  | "confirm-synthesis"
  | "slides"
  | "partner-review"
  | "confirm-deck"
  | "complete";

const STEP_LABELS = [
  { id: "confirm-problem", labelKey: "engagement.autopilot.stepClarify" },
  { id: "confirm-scope", labelKey: "engagement.autopilot.stepFrame" },
  { id: "frameworks", labelKey: "engagement.autopilot.stepDiagnose" },
  {
    id: "confirm-hypothesis",
    labelKey: "engagement.autopilot.stepAgreeTest",
  },
  { id: "review-gaps", labelKey: "engagement.autopilot.stepTestPlan" },
  {
    id: "confirm-synthesis",
    labelKey: "engagement.autopilot.stepAgreeAnswer",
  },
  { id: "partner-review", labelKey: "engagement.autopilot.stepPartnerReview" },
  { id: "confirm-deck", labelKey: "engagement.autopilot.stepApproveDeck" },
  { id: "complete", labelKey: "engagement.autopilot.stepDownload" },
] as const satisfies ReadonlyArray<{ id: Step; labelKey: string }>;

interface AutopilotState {
  enabled?: boolean;
  problem?: string;
  status?: string;
  step?: string;
  error?: string;
  researchFirst?: boolean;
  researchDone?: boolean;
  researchNotice?: string;
  partnerReviewAck?: boolean;
}

function parseJson<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function extractDataGaps(analysisData?: string | null): string[] {
  if (!analysisData) return [];
  return analysisData
    .split("\n")
    .map(line => line.trim())
    .filter(line => line.includes("Data Gap:"))
    .map(line =>
      line
        .replace(/^[-*]\s*/, "")
        .replace(/🟡\s*/g, "")
        .replace(/\*\*/g, "")
        .replace(/^Data Gap:\s*/i, "")
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 8);
}

export function AutopilotPanel({
  engagement,
  engagementId,
  frameworkDataList,
  onNavigate,
  onClose,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{
    framework: string;
    data: string;
    status: string;
    error?: string;
  }>;
  onNavigate: (stage: Stage) => void;
  onClose: () => void;
}) {
  const { t, formatNumber } = useLanguage();
  const frameworkLabel = (fw: (typeof FRAMEWORKS)[number]) =>
    "labelKey" in fw && fw.labelKey ? t(fw.labelKey) : fw.label;
  const saved = parseJson<AutopilotState>(engagement.autopilotData);
  const [problem, setProblem] = useState(
    saved?.problem ?? engagement.question ?? "",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [acceptPartial, setAcceptPartial] = useState(false);
  // Sprint 9: research opt-in. Null = no explicit choice yet, so the
  // default applies (on only when Tavily is configured).
  const [researchChoice, setResearchChoice] = useState<boolean | null>(null);
  const [researchDone, setResearchDone] = useState<boolean>(
    saved?.researchDone ?? false,
  );
  const [researchNotice, setResearchNotice] = useState<string>(
    saved?.researchNotice ?? "",
  );
  const researchStatus = useQuery(api.sources.researchStatus, {});
  const researchConfigured = researchStatus?.configured === true;
  const researchFirst =
    researchChoice ??
    saved?.researchFirst ??
    researchDefaultOn(researchConfigured);
  const attemptedRef = useRef<Set<string>>(new Set());

  const setState = useMutation(api.autopilot.setState);
  const updateStage = useMutation(api.engagements.updateStage);
  const setGateApproval = useMutation(api.engagements.setGateApproval);
  const inferSCQA = useAction(api.frameworkAi.inferSCQA);
  const generateAll = useAction(api.frameworkAi.generateAll);
  const generateFramework = useAction(api.frameworkAi.generateFramework);
  const generateHypothesisTree = useAction(
    api.frameworkAi.generateHypothesisTree,
  );
  const generateAnalysis = useAction(api.autopilot.generateAnalysis);
  const generateSynthesis = useAction(api.autopilot.generateSynthesis);
  const generateSlides = useAction(api.autopilot.generateSlides);
  const runWebResearch = useAction(api.sources.runWebResearch);
  const reformulateProblem = useAction(api.problemAi.reformulateProblem);
  const generateInterviewQuestions = useAction(
    api.problemAi.generateInterviewQuestions,
  );
  const generatePartnerReview = useAction(
    api.partnerReviewAi.generatePartnerReview,
  );
  const [partnerReviewAck, setPartnerReviewAck] = useState<boolean>(
    saved?.partnerReviewAck ?? false,
  );
  const reviewData = parsePartnerReviewData(engagement.reviewData);
  const reviewStale = isReviewStale(
    reviewData,
    fingerprintUpstream(engagement),
  );

  const gates = useMemo(
    () => new Set(parseApprovedGates(engagement.gatesApproved)),
    [engagement.gatesApproved],
  );
  const scoping = parseJson<{
    situation?: string;
    complication?: string;
    question?: string;
    answer?: string;
  }>(engagement.scopingData);
  const scopingComplete = Boolean(
    scoping?.situation &&
      scoping?.complication &&
      scoping?.question &&
      scoping?.answer,
  );
  const hypotheses = parseJson<
    Array<{ id: string; text: string; children?: unknown[] }>
  >(engagement.hypothesisData);
  const synthesis = parseJson<{
    governingThought?: string;
    keyLines?: string[];
  }>(engagement.synthesisData);
  const slides = parseJson<{ slides?: Array<{ title: string }> }>(
    engagement.communicationData,
  )?.slides;
  const dataGaps = extractDataGaps(engagement.analysisData);

  const frameworkStatus = useCallback(
    (id: string) =>
      frameworkDataList.find(item => item.framework === id)?.status ?? "empty",
    [frameworkDataList],
  );
  // Sprint 21: a decision template pre-selects its recommended
  // frameworks; autopilot runs those (others stay available manually).
  const activeFrameworks = FRAMEWORKS.filter(fw =>
    recommendedFrameworks(engagement.template).includes(fw.id),
  );
  const doneCount = activeFrameworks.filter(
    fw => frameworkStatus(fw.id) === "done",
  ).length;
  const generatingCount = activeFrameworks.filter(
    fw => frameworkStatus(fw.id) === "generating",
  ).length;
  const failedFrameworks = activeFrameworks.filter(
    fw => frameworkStatus(fw.id) === "error",
  );

  const problemData = parseProblemData(engagement.problemData);
  const problemConfirmed = problemData?.confirmed === true;
  const step: Step = (() => {
    if (!scopingComplete && !problemConfirmed) {
      // Sprint 11: interview (or reformulation) pauses in ProblemPanel.
      return problemData?.reformulation ||
        parseInterviewData(engagement.interviewData)
        ? "confirm-problem"
        : "problem";
    }
    if (!scopingComplete) return "problem";
    if (!gates.has("G1")) return "confirm-scope";
    if (doneCount < activeFrameworks.length && !acceptPartial)
      return "frameworks";
    if (!hypotheses || hypotheses.length === 0) return "hypothesis";
    if (!gates.has("G3")) return "confirm-hypothesis";
    if (!engagement.analysisData) return "analysis";
    if (!synthesis?.governingThought) return "review-gaps";
    if (!gates.has("G4")) return "confirm-synthesis";
    if (!slides || slides.length < 3) return "slides";
    // Sprint 14: partner red-team checkpoint before deck approval.
    if (!gates.has("G5") && !partnerReviewAck) return "partner-review";
    if (!gates.has("G5")) return "confirm-deck";
    return "complete";
  })();

  const persist = useCallback(
    async (
      status: "running" | "paused" | "error" | "complete",
      stepName: string,
      errorMessage?: string,
    ) => {
      try {
        await setState({
          engagementId,
          enabled: true,
          problem:
            problem || saved?.problem || engagement.question || undefined,
          status,
          step: stepName,
          error: errorMessage,
          researchFirst,
          researchDone,
          researchNotice: researchNotice || undefined,
        });
      } catch {
        // Persisting run state is best-effort; derived state still resumes.
      }
    },
    [
      setState,
      engagementId,
      problem,
      saved?.problem,
      engagement.question,
      researchFirst,
      researchDone,
      researchNotice,
      partnerReviewAck,
    ],
  );

  const runStep = useCallback(
    async (name: string, fn: () => Promise<void>) => {
      setBusy(name);
      setError("");
      await persist("running", name);
      try {
        await fn();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : t("engagement.autopilot.somethingWrong");
        setError(message);
        await persist("error", name, message);
      } finally {
        setBusy(null);
      }
    },
    [persist, t],
  );

  // ─── Automatic steps (each guarded so re-entry doesn't duplicate) ──
  useEffect(() => {
    if (busy) return;
    const auto = async () => {
      if (step === "problem") {
        const text = (saved?.problem ?? "").trim();
        if (
          saved?.enabled &&
          text &&
          !problemConfirmed &&
          !attemptedRef.current.has("reformulate")
        ) {
          // Sprint 10: reformulate first, pause for confirmation.
          attemptedRef.current.add("reformulate");
          await runStep("reformulate", async () => {
            // Sprint 11: guided interview first, then reformulation
            // confirmation — both pause in ProblemPanel.
            const result = await generateInterviewQuestions({
              engagementId,
              rawInput: text,
            });
            if (!result.success) {
              throw new Error(
                result.error ??
                  t("engagement.autopilot.couldNotPrepareInterview"),
              );
            }
          });
        } else if (problemConfirmed && !attemptedRef.current.has("scoping")) {
          attemptedRef.current.add("scoping");
          await runStep("scoping", async () => {
            const result = await inferSCQA({
              engagementId,
              problemDescription:
                problemData?.reformulation.clearProblem ?? text,
            });
            if (!result.success) {
              throw new Error(
                result.error ?? t("engagement.autopilot.couldNotFrame"),
              );
            }
          });
        }
        return;
      }
      if (step === "frameworks") {
        // Don't duplicate a run already in flight (e.g. after reload);
        // statuses stream in and the user can resume explicitly.
        if (generatingCount > 0) return;
        if (attemptedRef.current.has("frameworks")) return;
        attemptedRef.current.add("frameworks");
        await runStep("frameworks", async () => {
          // Sprint 9: opt-in web research before diagnosis, so web
          // sources are citable in framework generation. Failure
          // degrades gracefully with a notice; diagnosis proceeds.
          if (researchFirst && researchConfigured && !researchDone) {
            setBusy("research");
            try {
              const research = await runWebResearch({
                engagementId,
                query:
                  (saved?.problem ?? problem ?? engagement.question ?? "")
                    .trim()
                    .slice(0, 400) || undefined,
              });
              const notice = research.success
                ? research.message
                : t("engagement.autopilot.researchFailedNotice", {
                    message: research.message,
                  });
              setResearchNotice(notice);
              setResearchDone(true);
              await setState({
                engagementId,
                enabled: true,
                problem:
                  problem || saved?.problem || engagement.question || undefined,
                status: "running",
                step: "frameworks",
                researchFirst,
                researchDone: true,
                researchNotice: notice,
              }).catch(() => undefined);
            } catch (err) {
              const notice = t("engagement.autopilot.researchFailedNotice", {
                message:
                  err instanceof Error
                    ? err.message
                    : t("engagement.autopilot.unknownError"),
              });
              setResearchNotice(notice);
              setResearchDone(true);
            }
            setBusy("frameworks");
          }
          const result = await generateAll({
            engagementId,
            skipCompleted: true,
            frameworks: activeFrameworks.map(fw => fw.id),
          });
          if (!result.success) {
            const failed = result.results.filter(
              (r: { success: boolean }) => !r.success,
            );
            throw new Error(
              t("engagement.autopilot.analysesFailed", {
                failed: formatNumber(failed.length),
                succeeded: formatNumber(result.results.length - failed.length),
              }),
            );
          }
        });
        return;
      }
      if (step === "hypothesis" && !attemptedRef.current.has("hypothesis")) {
        attemptedRef.current.add("hypothesis");
        await runStep("hypothesis", async () => {
          const result = await generateHypothesisTree({ engagementId });
          if (!result.success) {
            throw new Error(
              result.error ?? t("engagement.autopilot.couldNotHypothesisTree"),
            );
          }
        });
        return;
      }
      if (step === "analysis" && !attemptedRef.current.has("analysis")) {
        attemptedRef.current.add("analysis");
        await runStep("analysis", async () => {
          const result = await generateAnalysis({ engagementId });
          if (!result.success) {
            throw new Error(
              result.error ?? t("engagement.autopilot.couldNotTestPlan"),
            );
          }
        });
        return;
      }
      if (
        step === "partner-review" &&
        (!reviewData || reviewStale) &&
        !attemptedRef.current.has("partner-review")
      ) {
        attemptedRef.current.add("partner-review");
        await runStep("partner-review", async () => {
          const result = await generatePartnerReview({ engagementId });
          if (!result.success) {
            throw new Error(
              result.error ?? t("engagement.autopilot.couldNotPartnerReview"),
            );
          }
        });
        return;
      }
      if (step === "slides" && !attemptedRef.current.has("slides")) {
        attemptedRef.current.add("slides");
        await runStep("slides", async () => {
          const result = await generateSlides({ engagementId });
          if (!result.success) {
            throw new Error(
              result.error ?? t("engagement.autopilot.couldNotDeck"),
            );
          }
        });
      }
    };
    void auto();
  }, [
    step,
    busy,
    generatingCount,
    saved?.enabled,
    saved?.problem,
    engagementId,
    inferSCQA,
    generateAll,
    generateHypothesisTree,
    generateAnalysis,
    generateSlides,
    generatePartnerReview,
    reviewData,
    reviewStale,
    runStep,
    researchFirst,
    researchConfigured,
    researchDone,
    runWebResearch,
    reformulateProblem,
    problemConfirmed,
    problemData,
    setState,
    problem,
    engagement.question,
    t,
    formatNumber,
  ]);

  // ─── Gate approvals ───────────────────────────────────────────
  const approveGate = async (
    gate: "G1" | "G3" | "G4" | "G5",
    gateStage: Stage,
  ) => {
    await runStep(`approve-${gate}`, async () => {
      if (engagement.stage !== gateStage) {
        await updateStage({ id: engagementId, stage: gateStage });
      }
      await setGateApproval({ id: engagementId, gate, approved: true });
      attemptedRef.current.clear();
      await persist("paused", gate);
    });
  };

  const startFromProblem = async () => {
    const text = problem.trim();
    if (!text) return;
    attemptedRef.current.add("reformulate");
    await runStep("reformulate", async () => {
      await setState({
        engagementId,
        enabled: true,
        problem: text,
        status: "running",
        step: "reformulate",
        researchFirst,
        researchDone,
        researchNotice: researchNotice || undefined,
        partnerReviewAck,
      });
      const result = await reformulateProblem({
        engagementId,
        rawInput: text,
      });
      if (!result.success) {
        throw new Error(
          result.error ?? t("engagement.autopilot.couldNotReformulate"),
        );
      }
    });
  };

  const retryStep = () => {
    attemptedRef.current.delete(step === "problem" ? "reformulate" : step);
    setError("");
    // Force the effect to re-run by toggling busy.
    setBusy("retry");
    setTimeout(() => setBusy(null), 50);
  };

  const currentLabelIndex = STEP_LABELS.findIndex(item => {
    if (step === "problem") return item.id === "confirm-problem";
    if (step === "hypothesis") return item.id === "confirm-hypothesis";
    if (step === "analysis") return item.id === "review-gaps";
    if (step === "slides") return item.id === "partner-review";
    return item.id === step;
  });

  const researchToggle = (
    <label className="flex items-start gap-2.5 rounded-lg border p-3 text-sm cursor-pointer">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-primary"
        checked={researchFirst && researchConfigured}
        disabled={!researchConfigured || researchDone || busy !== null}
        onChange={e => setResearchChoice(e.target.checked)}
      />
      <span>
        <span className="font-medium inline-flex items-center gap-1.5">
          <Search className="size-4" />{" "}
          {t("engagement.autopilot.researchFirst")}
        </span>
        <span className="block text-muted-foreground">
          {researchDone
            ? t("engagement.autopilot.researchDone")
            : researchConfigured
              ? t("engagement.autopilot.researchDesc")
              : t("engagement.autopilot.researchNotConfigured")}
        </span>
      </span>
    </label>
  );

  const researchNoticeBanner = researchNotice ? (
    <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
      {researchNotice}
    </p>
  ) : null;

  const pauseCard = (
    title: string,
    children: React.ReactNode,
    editStage: Stage,
    continueLabel: string,
    onContinue: () => void,
  ) => (
    <div className="space-y-3">
      <p className="font-semibold">{title}</p>
      {children}
      <div className="flex flex-wrap gap-2">
        <Button onClick={onContinue} disabled={busy !== null} className="gap-2">
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ArrowRight className="size-4" />
          )}
          {continueLabel}
        </Button>
        <Button
          variant="outline"
          onClick={() => onNavigate(editStage)}
          className="gap-2"
        >
          <Pencil className="size-4" /> {t("engagement.autopilot.editFirst")}
        </Button>
      </div>
    </div>
  );

  return (
    <Card className="border border-primary/40">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-5 text-primary" />{" "}
              {t("engagement.autopilot")}
            </CardTitle>
            <CardDescription>{t("engagement.autopilot.desc")}</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("engagement.autopilot.close")}
            onClick={() => {
              void setState({
                engagementId,
                enabled: false,
                problem:
                  problem || saved?.problem || engagement.question || undefined,
                status: step === "complete" ? "complete" : "paused",
                step,
              }).catch(() => undefined);
              onClose();
            }}
            title={t("engagement.autopilot.turnOff")}
          >
            <X className="size-4" />
          </Button>
        </div>
        <ol className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs">
          {STEP_LABELS.map((item, index) => (
            <li
              key={item.id}
              className={
                index < currentLabelIndex
                  ? "text-primary font-medium"
                  : index === currentLabelIndex
                    ? "font-semibold"
                    : "text-muted-foreground"
              }
            >
              {index < currentLabelIndex ? "✓ " : `${index + 1}. `}
              {t(item.labelKey)}
            </li>
          ))}
        </ol>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <AlertTriangle className="size-4 text-destructive" />
            <span className="flex-1">{error}</span>
            <Button size="sm" variant="outline" onClick={retryStep}>
              <RotateCcw className="size-3.5 mr-1.5" />{" "}
              {t("engagement.autopilot.retry")}
            </Button>
          </div>
        )}

        {step === "problem" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>{t("engagement.autopilot.describeDecision")}</Label>
              <TextareaWithMic
                value={problem}
                onChange={e => setProblem(e.target.value)}
                onTranscription={t => setProblem(t)}
                placeholder={t("engagement.autopilot.problemPlaceholder")}
                rows={3}
              />
            </div>
            {researchToggle}
            {researchNoticeBanner}
            <Button
              onClick={startFromProblem}
              disabled={!problem.trim() || busy !== null}
              className="gap-2"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Play className="size-4" />
              )}
              {busy
                ? t("engagement.autopilot.reformulating")
                : t("engagement.autopilot.start")}
            </Button>
          </div>
        )}

        {step === "confirm-problem" && (
          <ProblemPanel
            engagementId={engagementId}
            problemData={engagement.problemData}
            interviewData={engagement.interviewData}
            template={engagement.template}
            initialInput={problem}
            onConfirmed={() => {
              attemptedRef.current.delete("scoping");
              setBusy("retry");
              setTimeout(() => setBusy(null), 50);
            }}
          />
        )}

        {step === "confirm-scope" &&
          scoping &&
          pauseCard(
            t("engagement.autopilot.framedTitle"),
            <div className="space-y-3">
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="font-medium">
                    {t("engagement.autopilot.whereYouAre")}
                  </dt>
                  <dd className="text-muted-foreground">{scoping.situation}</dd>
                </div>
                <div>
                  <dt className="font-medium">
                    {t("engagement.autopilot.whatChanged")}
                  </dt>
                  <dd className="text-muted-foreground">
                    {scoping.complication}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium">
                    {t("engagement.autopilot.theDecision")}
                  </dt>
                  <dd className="text-muted-foreground">{scoping.question}</dd>
                </div>
                <div>
                  <dt className="font-medium">
                    {t("engagement.autopilot.firstHypothesis")}
                  </dt>
                  <dd className="text-muted-foreground">{scoping.answer}</dd>
                </div>
              </dl>
              {researchToggle}
              {researchNoticeBanner}
            </div>,
            "scoping",
            t("engagement.autopilot.looksRight"),
            () => void approveGate("G1", "scoping"),
          )}

        {step === "frameworks" && (
          <div className="space-y-3">
            <p className="font-semibold">
              {busy === "research"
                ? t("engagement.autopilot.researching")
                : t("engagement.autopilot.diagnosing", {
                    done: formatNumber(doneCount),
                    running:
                      generatingCount > 0
                        ? t("engagement.autopilot.diagnosingRunning", {
                            count: formatNumber(generatingCount),
                          })
                        : "",
                  })}
            </p>
            {researchNoticeBanner}
            <ul className="grid sm:grid-cols-2 gap-2 text-sm">
              {activeFrameworks.map(fw => {
                const status = frameworkStatus(fw.id);
                const fwError = frameworkDataList.find(
                  item => item.framework === fw.id,
                )?.error;
                return (
                  <li
                    key={fw.id}
                    className="flex items-center gap-2 rounded-lg border p-2.5"
                  >
                    {status === "done" ? (
                      <CheckCircle2 className="size-4 text-success shrink-0" />
                    ) : status === "generating" ? (
                      <Loader2 className="size-4 animate-spin shrink-0" />
                    ) : status === "error" ? (
                      <AlertTriangle className="size-4 text-destructive shrink-0" />
                    ) : (
                      <span className="size-4 rounded-full border shrink-0" />
                    )}
                    <span className="flex-1">
                      {frameworkLabel(fw)}
                      {status === "error" && fwError && (
                        <span className="block text-xs text-destructive">
                          {fwError}
                        </span>
                      )}
                    </span>
                    {status === "error" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy !== null}
                        onClick={() =>
                          void runStep(`retry-${fw.id}`, async () => {
                            const result = await generateFramework({
                              engagementId,
                              framework: fw.id,
                            });
                            if (!result.success) {
                              throw new Error(
                                result.error ??
                                  t(
                                    "engagement.autopilot.frameworkFailedAgain",
                                    {
                                      name: frameworkLabel(fw),
                                    },
                                  ),
                              );
                            }
                          })
                        }
                      >
                        {t("engagement.autopilot.retry")}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
            {generatingCount > 0 && !busy && (
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>{t("engagement.autopilot.generationInProgress")}</span>
                <Button size="sm" variant="outline" onClick={retryStep}>
                  {t("engagement.autopilot.resumeIncomplete")}
                </Button>
              </div>
            )}
            {failedFrameworks.length > 0 &&
              doneCount >= Math.min(4, activeFrameworks.length - 1) &&
              doneCount > 0 &&
              !busy && (
                <Button
                  variant="outline"
                  onClick={() => setAcceptPartial(true)}
                  className="gap-2"
                >
                  <ArrowRight className="size-4" />{" "}
                  {t("engagement.autopilot.continueWithAnalyses", {
                    count: formatNumber(doneCount),
                  })}
                </Button>
              )}
          </div>
        )}

        {(step === "hypothesis" || step === "analysis" || step === "slides") &&
          !error && (
            <p className="flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" />
              {step === "hypothesis" &&
                t("engagement.autopilot.buildingHypotheses")}
              {step === "analysis" &&
                t("engagement.autopilot.buildingTestPlan")}
              {step === "slides" && t("engagement.autopilot.buildingDeck")}
            </p>
          )}

        {step === "confirm-hypothesis" &&
          hypotheses &&
          pauseCard(
            t("engagement.autopilot.hypothesesTitle"),
            <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
              {hypotheses.map(hypothesis => (
                <li key={hypothesis.id}>{hypothesis.text}</li>
              ))}
            </ul>,
            "hypothesis",
            t("engagement.autopilot.agreeTestPlan"),
            () => void approveGate("G3", "hypothesis"),
          )}

        {step === "review-gaps" &&
          pauseCard(
            t("engagement.autopilot.testPlanReady"),
            dataGaps.length > 0 ? (
              <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
                {dataGaps.map((gap, index) => (
                  <li key={index}>{gap}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("engagement.autopilot.noDataGaps")}
              </p>
            ),
            "analysis",
            t("engagement.autopilot.continueWriteAnswer"),
            () =>
              void runStep("synthesis", async () => {
                const result = await generateSynthesis({ engagementId });
                if (!result.success) {
                  throw new Error(
                    result.error ?? t("engagement.autopilot.couldNotAnswer"),
                  );
                }
              }),
          )}

        {step === "confirm-synthesis" &&
          synthesis &&
          pauseCard(
            t("engagement.autopilot.answerTitle"),
            <div className="space-y-2 text-sm">
              <p className="font-medium">{synthesis.governingThought}</p>
              <ul className="space-y-1.5 text-muted-foreground list-disc pl-5">
                {(synthesis.keyLines ?? []).map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </div>,
            "synthesis",
            t("engagement.autopilot.yesBuildDeck"),
            () => void approveGate("G4", "synthesis"),
          )}

        {step === "partner-review" &&
          (() => {
            const review = reviewData?.review;
            const L = REVIEW_LABELS[review?.language ?? "en"] ?? REVIEW_LABELS.en;
            const ack = () => {
              setPartnerReviewAck(true);
              void setState({
                engagementId,
                enabled: true,
                problem:
                  problem || saved?.problem || engagement.question || undefined,
                status: "paused",
                step: "confirm-deck",
                partnerReviewAck: true,
              }).catch(() => undefined);
            };
            if (busy === "partner-review") {
              return (
                <p className="flex items-center gap-2 text-sm">
                  <Loader2 className="size-4 animate-spin" />
                  {L.generating}
                </p>
              );
            }
            if (!review) {
              return pauseCard(
                L.title,
                <p className="text-sm text-muted-foreground">
                  {error
                    ? t("engagement.autopilot.reviewCouldNotRun")
                    : L.intro}
                </p>,
                "export",
                t("engagement.autopilot.continueAnyway"),
                ack,
              );
            }
            return pauseCard(
              `${L.title} \u2014 ${L.verdict} : ${L.verdicts[review.verdict]}`,
              <div className="space-y-3 text-sm">
                <p>{review.rationale}</p>
                {reviewStale && <p className="text-warning">{L.stale}</p>}
                <div>
                  <p className="font-medium">{L.fragileAssumptions}</p>
                  <ul className="mt-1 space-y-1 text-muted-foreground list-disc pl-5">
                    {review.fragileAssumptions.slice(0, 3).map((item, i) => (
                      <li key={i}>
                        [{L.impact[item.impact]}] {item.assumption}
                      </li>
                    ))}
                  </ul>
                </div>
                {review.evidenceGaps.length > 0 && (
                  <div>
                    <p className="font-medium">{L.evidenceGaps}</p>
                    <ul className="mt-1 space-y-1 text-muted-foreground list-disc pl-5">
                      {review.evidenceGaps.slice(0, 3).map((gap, i) => (
                        <li key={i}>{gap}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-muted-foreground">
                  {review.fixes.filter(f => f.status === "open").length}{" "}
                  {L.fixes.toLowerCase()} \u2014 {L.editHint}
                </p>
              </div>,
              "export",
              t("engagement.autopilot.continueAnyway"),
              ack,
            );
          })()}

        {step === "confirm-deck" &&
          slides &&
          pauseCard(
            t("engagement.autopilot.deckReadyApprove", {
              count: formatNumber(slides.length),
            }),
            <ol className="space-y-1.5 text-sm text-muted-foreground list-decimal pl-5">
              {slides.map((slide, index) => (
                <li key={index}>{slide.title}</li>
              ))}
            </ol>,
            "communication",
            t("engagement.autopilot.approveDeck"),
            () => void approveGate("G5", "communication"),
          )}

        {step === "complete" && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-5 text-success" />{" "}
              {t("engagement.autopilot.deckReady")}
            </p>
            {synthesis?.governingThought && (
              <p className="text-sm">
                <span className="font-medium">
                  {t("engagement.autopilot.theAnswer")}
                </span>
                {synthesis.governingThought}
              </p>
            )}
            {dataGaps.length > 0 && (
              <div className="text-sm">
                <p className="font-medium">
                  {t("engagement.autopilot.topDataGaps")}
                </p>
                <ul className="mt-1 space-y-1 text-muted-foreground list-disc pl-5">
                  {dataGaps.slice(0, 3).map((gap, index) => (
                    <li key={index}>{gap}</li>
                  ))}
                </ul>
              </div>
            )}
            <Button onClick={() => onNavigate("export")} className="gap-2">
              <Download className="size-4" />{" "}
              {t("engagement.autopilot.goToDownload")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
