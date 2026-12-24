import { useAction, useMutation } from "convex/react";
import {
  Brain,
  CheckCircle2,
  FileBarChart,
  LineChart,
  Loader2,
  Shield,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppIcon, ICON } from "@/components/AppIcon";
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
import { AnalysisReportView } from "./AnalysisReport";
import { parseAnalysisInputs } from "./analysisReport";
import { type EngagementData, parseApprovedGates } from "./types";

export function AnalysisPanel({
  engagement,
}: {
  engagement: EngagementData;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
  const { t } = useLanguage();
  const [analysis, setAnalysis] = useState(engagement.analysisData ?? "");
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [savingGapId, setSavingGapId] = useState<string | null>(null);
  const [savedGapResponses, setSavedGapResponses] = useState(() =>
    parseAnalysisInputs(engagement.analysisInputs),
  );
  const [gapDrafts, setGapDrafts] = useState(() =>
    parseAnalysisInputs(engagement.analysisInputs),
  );
  const generateAnalysisAction = useAction(api.autopilot.generateAnalysis);
  const saveStageData = useMutation(api.engagements.saveStageData);

  useEffect(() => {
    setAnalysis(engagement.analysisData ?? "");
  }, [engagement.analysisData]);

  useEffect(() => {
    const saved = parseAnalysisInputs(engagement.analysisInputs);
    setSavedGapResponses(saved);
  }, [engagement.analysisInputs]);

  const saveGapResponse = async (testId: string) => {
    const response = gapDrafts[testId]?.trim();
    if (!response) return;

    const updatedResponses = {
      ...savedGapResponses,
      [testId]: response,
    };
    setSavingGapId(testId);
    setError("");
    try {
      await saveStageData({
        id: engagement._id,
        analysisInputs: JSON.stringify(updatedResponses),
      });
      setSavedGapResponses(updatedResponses);
      setGapDrafts(current => ({ ...current, [testId]: response }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.analysis.couldNotSaveGap"),
      );
    } finally {
      setSavingGapId(null);
    }
  };

  const hasUnsavedGapResponses = Object.entries(gapDrafts).some(
    ([testId, response]) =>
      response.trim() !== (savedGapResponses[testId] ?? ""),
  );

  const generateAnalysis = async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await generateAnalysisAction({
        engagementId: engagement._id,
      });
      if (!result.success) {
        throw new Error(
          result.error ?? t("engagement.analysis.couldNotGenerate"),
        );
      }
      // Server saved analysisData; the engagement query refreshes it.
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.analysis.couldNotGenerate"),
      );
    } finally {
      setGenerating(false);
    }
  };
  const methods = [
    {
      name: t("engagement.analysis.methodDescriptive"),
      desc: t("engagement.analysis.methodDescriptiveDesc"),
      icon: ICON.descriptive,
    },
    {
      name: t("engagement.analysis.methodComparative"),
      desc: t("engagement.analysis.methodComparativeDesc"),
      icon: ICON.comparative,
    },
    {
      name: t("engagement.analysis.methodCausal"),
      desc: t("engagement.analysis.methodCausalDesc"),
      icon: ICON.causal,
    },
    {
      name: t("engagement.analysis.methodForecasting"),
      desc: t("engagement.analysis.methodForecastingDesc"),
      icon: "sparkles",
    },
    {
      name: t("engagement.analysis.methodQualitative"),
      desc: t("engagement.analysis.methodQualitativeDesc"),
      icon: "comments",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LineChart className="size-5 text-primary" />{" "}
          {t("engagement.analysis.title")}
        </CardTitle>
        <CardDescription>{t("engagement.analysis.desc")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {methods.map(m => (
            <div key={m.name} className="text-center border rounded-lg p-3">
              <div className="text-xl mb-1">
                <AppIcon icon={m.icon} />
              </div>
              <div className="text-xs font-semibold">{m.name}</div>
              <div className="text-xs text-muted-foreground">{m.desc}</div>
            </div>
          ))}
        </div>
        <Button
          onClick={generateAnalysis}
          disabled={
            generating || savingGapId !== null || hasUnsavedGapResponses
          }
          className="gap-2"
        >
          {generating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {generating
            ? t("engagement.analysis.generating")
            : Object.keys(savedGapResponses).length > 0
              ? t("engagement.analysis.updateWithInputs")
              : t("engagement.analysis.generate")}
        </Button>
        {hasUnsavedGapResponses && (
          <p className="text-xs text-muted-foreground">
            {t("engagement.analysis.saveEachFirst")}
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {analysis && (
          <AnalysisReportView
            markdown={analysis}
            gapResponses={gapDrafts}
            savedGapResponses={savedGapResponses}
            savingGapId={savingGapId}
            onGapResponseChange={(testId, value) =>
              setGapDrafts(current => ({ ...current, [testId]: value }))
            }
            onSaveGapResponse={saveGapResponse}
          />
        )}
      </CardContent>
    </Card>
  );
}

// ─── Synthesis Panel ──────────────────────────────────────────────────────────

export function SynthesisPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
  const { t, formatNumber } = useLanguage();
  const saved = engagement.synthesisData
    ? (() => {
        try {
          return JSON.parse(engagement.synthesisData!);
        } catch {
          return null;
        }
      })()
    : null;

  const [governingThought, setGoverningThought] = useState(
    saved?.governingThought ?? "",
  );
  const [keyLines, setKeyLines] = useState<string[]>(
    saved?.keyLines ?? ["", "", ""],
  );
  const [generating, setGenerating] = useState(false);
  const [approvingGate, setApprovingGate] = useState(false);
  const [error, setError] = useState("");
  const saveStageData = useMutation(api.engagements.saveStageData);
  const setGateApproval = useMutation(api.engagements.setGateApproval);
  const generateSynthesisAction = useAction(api.autopilot.generateSynthesis);
  const gateApproved = parseApprovedGates(engagement.gatesApproved).includes(
    "G4",
  );

  useEffect(() => {
    const current = engagement.synthesisData
      ? (() => {
          try {
            return JSON.parse(engagement.synthesisData);
          } catch {
            return null;
          }
        })()
      : null;
    setGoverningThought(current?.governingThought ?? "");
    setKeyLines(current?.keyLines ?? ["", "", ""]);
  }, [engagement.synthesisData]);

  const generateSynthesis = async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await generateSynthesisAction({ engagementId });
      if (
        !result.success ||
        !("governingThought" in result) ||
        !result.governingThought ||
        !("keyLines" in result) ||
        !result.keyLines
      ) {
        throw new Error(
          ("error" in result && result.error) ||
            t("engagement.synthesis.couldNotGenerate"),
        );
      }
      setGoverningThought(result.governingThought);
      setKeyLines(result.keyLines);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.synthesis.couldNotGenerate"),
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = useCallback(() => {
    saveStageData({
      id: engagementId,
      synthesisData: JSON.stringify({ governingThought, keyLines }),
    });
  }, [saveStageData, engagementId, governingThought, keyLines]);

  const approveSynthesis = async () => {
    setApprovingGate(true);
    setError("");
    try {
      await setGateApproval({
        id: engagementId,
        gate: "G4",
        approved: true,
        stageData: JSON.stringify({ governingThought, keyLines }),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.checkpoint.couldNotApprove"),
      );
    } finally {
      setApprovingGate(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Brain className="size-5 text-primary" />{" "}
          {t("engagement.synthesis.title")}
        </CardTitle>
        <CardDescription>{t("engagement.synthesis.desc")}</CardDescription>
        <Button
          onClick={generateSynthesis}
          disabled={generating}
          className="mt-3 gap-2"
        >
          {generating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {generating
            ? t("engagement.synthesis.generating")
            : t("engagement.synthesis.generate")}
        </Button>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border-2 border-primary rounded-lg p-4 bg-primary/5 text-center">
          <Label className="text-xs text-primary font-semibold">
            {t("engagement.synthesis.governingThought")}
          </Label>
          <TextareaWithMic
            value={governingThought}
            onChange={e => setGoverningThought(e.target.value)}
            onBlur={handleSave}
            onTranscription={t => setGoverningThought(t)}
            placeholder={t("engagement.synthesis.governingPlaceholder")}
            className="mt-2 text-center"
            rows={2}
          />
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {keyLines.map((line, i) => (
            <div key={i} className="border rounded-lg p-4">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                  {i + 1}
                </span>
                {t("engagement.synthesis.keyLine", {
                  number: formatNumber(i + 1),
                })}
              </h4>
              <TextareaWithMic
                value={line}
                onChange={e => {
                  const next = [...keyLines];
                  next[i] = e.target.value;
                  setKeyLines(next);
                }}
                onBlur={handleSave}
                onTranscription={text => {
                  const next = [...keyLines];
                  next[i] = text;
                  setKeyLines(next);
                }}
                placeholder={t("engagement.synthesis.supportingPlaceholder")}
                rows={2}
                className="text-sm mb-2"
              />
              <div className="text-xs text-muted-foreground">
                {t("engagement.synthesis.evidenceLinked")}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0 text-primary" />
            {t("engagement.synthesis.checkpoint")}
          </div>
          <Button
            size="sm"
            className="gap-2"
            onClick={approveSynthesis}
            disabled={approvingGate || gateApproved || generating}
          >
            {approvingGate ? (
              <Loader2 className="size-4 animate-spin" />
            ) : gateApproved ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <Shield className="size-4" />
            )}
            {approvingGate
              ? t("engagement.checkpoint.approving")
              : gateApproved
                ? t("engagement.checkpoint.approved")
                : t("engagement.checkpoint.approveAndContinue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Communication Panel ──────────────────────────────────────────────────────

type CommunicationSlide = {
  title: string;
  body: string;
  sources: string[];
};

function parseCommunicationSlides(data?: string | null): CommunicationSlide[] {
  if (!data) return [];
  try {
    const parsed: { slides?: unknown } = JSON.parse(data);
    if (!Array.isArray(parsed.slides)) return [];
    return parsed.slides.flatMap((slide): CommunicationSlide[] => {
      if (
        typeof slide !== "object" ||
        slide === null ||
        !("title" in slide) ||
        !("body" in slide)
      ) {
        return [];
      }
      const item = slide as {
        title: unknown;
        body: unknown;
        sources?: unknown;
      };
      if (typeof item.title !== "string" || typeof item.body !== "string") {
        return [];
      }
      return [
        {
          title: item.title,
          body: item.body,
          sources: Array.isArray(item.sources)
            ? item.sources.filter(
                (source): source is string => typeof source === "string",
              )
            : [],
        },
      ];
    });
  } catch {
    return [];
  }
}

export function CommunicationPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
  const { t, formatNumber } = useLanguage();
  const [slides, setSlides] = useState(() =>
    parseCommunicationSlides(engagement.communicationData),
  );
  const [generating, setGenerating] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">(
    "saved",
  );
  const [approvingGate, setApprovingGate] = useState(false);
  const [error, setError] = useState("");
  const saveStageData = useMutation(api.engagements.saveStageData);
  const setGateApproval = useMutation(api.engagements.setGateApproval);
  const generateSlidesAction = useAction(api.autopilot.generateSlides);
  const gateApproved = parseApprovedGates(engagement.gatesApproved).includes(
    "G5",
  );

  useEffect(() => {
    setSlides(parseCommunicationSlides(engagement.communicationData));
  }, [engagement.communicationData]);

  const persistSlides = async (updated: CommunicationSlide[]) => {
    setSaveStatus("saving");
    try {
      await saveStageData({
        id: engagementId,
        communicationData: JSON.stringify({ slides: updated }),
      });
      setError("");
      setSaveStatus("saved");
    } catch (err) {
      setSaveStatus("unsaved");
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.communication.couldNotSaveSlides"),
      );
    }
  };

  const generateSlides = async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await generateSlidesAction({ engagementId });
      if (!result.success) {
        throw new Error(
          result.error ?? t("engagement.communication.couldNotGenerateSlides"),
        );
      }
      // Server saved communicationData; the engagement query refreshes it.
      setSaveStatus("saved");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.communication.couldNotGenerateSlides"),
      );
    } finally {
      setGenerating(false);
    }
  };

  const updateSlide = (index: number, update: Partial<CommunicationSlide>) => {
    setSaveStatus("unsaved");
    const next = slides.map((slide, i) =>
      i === index ? { ...slide, ...update } : slide,
    );
    setSlides(next);
    return next;
  };

  const approveSlideDeck = async () => {
    setApprovingGate(true);
    setError("");
    try {
      await setGateApproval({
        id: engagementId,
        gate: "G5",
        approved: true,
        stageData: JSON.stringify({ slides }),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.checkpoint.couldNotApprove"),
      );
    } finally {
      setApprovingGate(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileBarChart className="size-5 text-primary" />{" "}
          {t("engagement.communication.title")}
        </CardTitle>
        <CardDescription>{t("engagement.communication.desc")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          onClick={generateSlides}
          disabled={generating}
          className="gap-2"
        >
          {generating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {generating
            ? t("engagement.communication.generatingSlides")
            : slides.length > 0
              ? t("engagement.communication.regenerateDeck")
              : t("engagement.communication.generateDeck")}
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {slides.length > 0 && (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {saveStatus === "saving"
              ? t("engagement.communication.savingSlides")
              : saveStatus === "saved"
                ? t("engagement.communication.slidesSaved")
                : t("engagement.communication.slidesUnsaved")}
          </p>
        )}
        {slides.map((slide, index) => (
          <div key={index} className="space-y-3 rounded-lg border p-4">
            <div className="text-xs font-semibold text-muted-foreground">
              {t("engagement.communication.slideNumber", {
                number: formatNumber(index + 1),
              })}
            </div>
            <TextareaWithMic
              value={slide.title}
              onChange={event =>
                updateSlide(index, { title: event.target.value })
              }
              onTranscription={text => updateSlide(index, { title: text })}
              onBlur={() => void persistSlides(slides)}
              placeholder={t("engagement.communication.actionTitlePlaceholder")}
              rows={2}
              className="font-semibold"
            />
            <TextareaWithMic
              value={slide.body}
              onChange={event =>
                updateSlide(index, { body: event.target.value })
              }
              onTranscription={text => updateSlide(index, { body: text })}
              onBlur={() => void persistSlides(slides)}
              placeholder={t("engagement.communication.bodyPlaceholder")}
              rows={4}
            />
            <TextareaWithMic
              value={slide.sources.join("\n")}
              onChange={event =>
                updateSlide(index, {
                  sources: event.target.value
                    .split("\n")
                    .map(source => source.trim())
                    .filter(Boolean),
                })
              }
              onTranscription={text =>
                updateSlide(index, {
                  sources: text
                    .split("\n")
                    .map(source => source.trim())
                    .filter(Boolean),
                })
              }
              onBlur={() => void persistSlides(slides)}
              placeholder={t("engagement.communication.sourcesPlaceholder")}
              rows={2}
              className="text-xs"
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0 text-primary" />
            {t("engagement.communication.checkpoint")}
          </div>
          <Button
            size="sm"
            className="gap-2"
            onClick={approveSlideDeck}
            disabled={
              approvingGate ||
              gateApproved ||
              generating ||
              saveStatus !== "saved"
            }
          >
            {approvingGate ? (
              <Loader2 className="size-4 animate-spin" />
            ) : gateApproved ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <Shield className="size-4" />
            )}
            {approvingGate
              ? t("engagement.checkpoint.approving")
              : gateApproved
                ? t("engagement.checkpoint.approved")
                : t("engagement.checkpoint.approveAndContinue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Export Panel ─────────────────────────────────────────────────────────────
