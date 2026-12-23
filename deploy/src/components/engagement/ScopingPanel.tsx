import { useAction, useMutation } from "convex/react";
import {
  AlertCircle,
  Check,
  Loader2,
  PenLine,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { parseProblemData } from "../../../convex/problem";
import { ProblemPanel } from "./ProblemPanel";
import { type EngagementData, parseApprovedGates } from "./types";

// ─── Types ──────────────────────────────────────────────────────────
interface ScopingData {
  problemDescription?: string;
  situation?: string;
  complication?: string;
  question?: string;
  answer?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────
function parseScopingData(raw: string | null | undefined): ScopingData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as ScopingData;
    return null;
  } catch {
    return null;
  }
}

export function ScopingPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
}) {
  const saved = parseScopingData(engagement.scopingData);
  const savedGates = parseApprovedGates(engagement.gatesApproved);
  const gateOneApproved = savedGates.includes("G1");

  // ── Mode: "input" = user describes problem | "review" = SCQA shown ──
  const hasScqa = Boolean(
    saved?.situation || saved?.complication || saved?.question || saved?.answer,
  );
  const [mode, setMode] = useState<"input" | "review">(
    hasScqa ? "review" : "input",
  );
  // Sprint 10: clarify the problem (Situation / Complications / Key
  // Questions) before SCQA. Existing engagements with SCQA are
  // unaffected; new ones confirm the reformulation first.
  const problemConfirmed =
    parseProblemData(engagement.problemData)?.confirmed === true;
  const [problemDone, setProblemDone] = useState(problemConfirmed);
  const [showManualEntry, setShowManualEntry] = useState(false);

  // ── Problem description ──
  const [problemDescription, setProblemDescription] = useState(
    saved?.problemDescription ?? "",
  );

  // ── SCQA fields ──
  const [situation, setSituation] = useState(saved?.situation ?? "");
  const [complication, setComplication] = useState(saved?.complication ?? "");
  const [question, setQuestion] = useState(
    saved?.question ?? engagement.question ?? "",
  );
  const [answer, setAnswer] = useState(saved?.answer ?? "");

  // ── UI state ──
  const [inferring, setInferring] = useState(false);
  const [savingApproval, setSavingApproval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState(gateOneApproved);

  // ── Convex hooks ──
  const saveStageData = useMutation(api.engagements.saveStageData);
  const setGateApproval = useMutation(api.engagements.setGateApproval);
  const inferSCQA = useAction(api.frameworkAi.inferSCQA);

  useEffect(() => {
    setApproved(gateOneApproved);
  }, [gateOneApproved]);

  // ── Save helper ──
  const persistScopingData = useCallback(
    (overrides?: Partial<ScopingData>) => {
      const data: ScopingData = {
        problemDescription,
        situation,
        complication,
        question,
        answer,
        ...overrides,
      };
      saveStageData({ id: engagementId, scopingData: JSON.stringify(data) });
    },
    [
      saveStageData,
      engagementId,
      problemDescription,
      situation,
      complication,
      question,
      answer,
    ],
  );

  // ── Auto-save on blur ──
  const handleBlur = useCallback(() => {
    persistScopingData();
  }, [persistScopingData]);

  // ── Infer SCQA with AI ──
  const handleInferSCQA = useCallback(async () => {
    if (!problemDescription.trim()) return;
    setInferring(true);
    setError(null);
    try {
      const result = await inferSCQA({
        engagementId,
        problemDescription: problemDescription.trim(),
      });
      if (result.success && result.situation) {
        setSituation(result.situation);
        setComplication(result.complication ?? "");
        setQuestion(result.question ?? "");
        setAnswer(result.answer ?? "");
        setMode("review");
      } else {
        setError(
          result.error ??
            "Failed to infer SCQA. Please try again or enter manually.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred.",
      );
    } finally {
      setInferring(false);
    }
  }, [problemDescription, inferSCQA, engagementId]);

  // ── Reset to problem input ──
  const handleReset = useCallback(() => {
    setMode("input");
    setShowManualEntry(false);
    setError(null);
  }, []);

  const handleApprove = async () => {
    const newApproved = !approved;
    const scopingData = JSON.stringify({
      problemDescription,
      situation,
      complication,
      question,
      answer,
    });
    setSavingApproval(true);
    setError(null);
    try {
      await setGateApproval({
        id: engagementId,
        gate: "G1",
        approved: newApproved,
        stageData: scopingData,
      });
      setApproved(newApproved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update Gate G1.",
      );
    } finally {
      setSavingApproval(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="size-5 text-primary" />
          Problem Scoping - SCQA Framework
        </CardTitle>
        <CardDescription>
          {mode === "input"
            ? "Describe your problem in plain words. The AI will structure it using SCQA."
            : "Review the AI-inferred SCQA below. Edit any field before approving."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Error banner */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* INPUT MODE */}
        {mode === "input" && !problemDone && !hasScqa && (
          <ProblemPanel
            engagementId={engagementId}
            problemData={engagement.problemData}
            interviewData={engagement.interviewData}
            initialInput={problemDescription || engagement.question || ""}
            onConfirmed={clearProblem => {
              setProblemDescription(clearProblem);
              setProblemDone(true);
            }}
          />
        )}
        {mode === "input" && (problemDone || hasScqa) && !showManualEntry && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <PenLine className="size-4 text-muted-foreground" />
                Describe your problem or idea
              </Label>
              <TextareaWithMic
                value={problemDescription}
                onChange={e => setProblemDescription(e.target.value)}
                placeholder={
                  'e.g. "Our B2B SaaS CRM company grew 20% YoY but a competitor launched AI at half our price. We are losing enterprise deals."'
                }
                rows={5}
                className="text-sm"
                captureOptions={{ language: "en" }}
                onTranscription={text => {
                  setProblemDescription(prev => {
                    const trimmed = prev.trim();
                    return trimmed ? `${trimmed} ${text}` : text;
                  });
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={handleInferSCQA}
                disabled={!problemDescription.trim() || inferring}
                className="gap-2"
              >
                {inferring ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Analyzing with
                    AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" /> Infer SCQA with AI
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowManualEntry(true)}
                className="text-muted-foreground"
              >
                Enter manually
              </Button>
            </div>
          </div>
        )}

        {/* MANUAL ENTRY */}
        {mode === "input" && showManualEntry && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Fill in the SCQA fields directly.{" "}
              <button
                onClick={() => setShowManualEntry(false)}
                className="underline text-primary hover:text-primary/80"
              >
                Or use AI inference
              </button>
            </p>
            <ScqaFields
              {...{ situation, complication, question, answer }}
              onSituationChange={setSituation}
              onComplicationChange={setComplication}
              onQuestionChange={setQuestion}
              onAnswerChange={setAnswer}
              onBlur={handleBlur}
            />
          </div>
        )}

        {/* REVIEW MODE */}
        {mode === "review" && (
          <div className="space-y-4">
            {problemDescription && (
              <div className="bg-muted/40 rounded-lg p-3 border">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Your original problem:
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                      {problemDescription}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="shrink-0 gap-1.5 text-xs"
                  >
                    <RotateCcw className="size-3" /> Edit
                  </Button>
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              AI inferred SCQA structure. Edit any field as needed.
            </p>
            <ScqaFields
              {...{ situation, complication, question, answer }}
              onSituationChange={setSituation}
              onComplicationChange={setComplication}
              onQuestionChange={setQuestion}
              onAnswerChange={setAnswer}
              onBlur={handleBlur}
            />
          </div>
        )}

        {/* GATE G1 */}
        {(mode === "review" || showManualEntry) && (
          <>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Gate G1: Approve problem framing before proceeding
                </span>
              </div>
              <Button
                variant={approved ? "outline" : "default"}
                className="gap-2"
                onClick={handleApprove}
                disabled={savingApproval}
              >
                {savingApproval ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : approved ? (
                  <Check className="size-4" />
                ) : (
                  <Shield className="size-4" />
                )}
                {savingApproval
                  ? "Saving..."
                  : approved
                    ? "G1 Approved"
                    : "Approve G1"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
// ─── Sub-component: SCQA Fields ─────────────────────────────────────
function ScqaFields({
  situation,
  complication,
  question,
  answer,
  onSituationChange,
  onComplicationChange,
  onQuestionChange,
  onAnswerChange,
  onBlur,
}: {
  situation: string;
  complication: string;
  question: string;
  answer: string;
  onSituationChange: (v: string) => void;
  onComplicationChange: (v: string) => void;
  onQuestionChange: (v: string) => void;
  onAnswerChange: (v: string) => void;
  onBlur: () => void;
}) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="space-y-2">
        <Label className="text-sm font-semibold flex items-center gap-2">
          <span className="size-5 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center text-[10px] font-bold">
            S
          </span>
          Situation
        </Label>
        <TextareaWithMic
          value={situation}
          onChange={e => onSituationChange(e.target.value)}
          onBlur={onBlur}
          rows={3}
          onTranscription={t => onSituationChange(t)}
        />
      </div>
      <div className="space-y-2">
        <Label className="text-sm font-semibold flex items-center gap-2">
          <span className="size-5 rounded-full bg-orange-500/10 text-orange-600 flex items-center justify-center text-[10px] font-bold">
            C
          </span>
          Complication
        </Label>
        <TextareaWithMic
          value={complication}
          onChange={e => onComplicationChange(e.target.value)}
          onBlur={onBlur}
          rows={3}
          onTranscription={t => onComplicationChange(t)}
        />
      </div>
      <div className="space-y-2">
        <Label className="text-sm font-semibold flex items-center gap-2">
          <span className="size-5 rounded-full bg-violet-500/10 text-violet-600 flex items-center justify-center text-[10px] font-bold">
            Q
          </span>
          Question
        </Label>
        <TextareaWithMic
          value={question}
          onChange={e => onQuestionChange(e.target.value)}
          onBlur={onBlur}
          rows={3}
          onTranscription={t => onQuestionChange(t)}
        />
      </div>
      <div className="space-y-2">
        <Label className="text-sm font-semibold flex items-center gap-2">
          <span className="size-5 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center text-[10px] font-bold">
            A
          </span>
          Answer (Hypothesis)
        </Label>
        <TextareaWithMic
          value={answer}
          onChange={e => onAnswerChange(e.target.value)}
          onBlur={onBlur}
          rows={3}
          onTranscription={t => onAnswerChange(t)}
        />
      </div>
    </div>
  );
}
