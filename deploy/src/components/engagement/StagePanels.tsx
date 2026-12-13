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
import { FA, FaIcon } from "@/components/FaIcon";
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
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { AnalysisReportView } from "./AnalysisReport";
import { formatHypothesesForAnalysis } from "./analysisPrompt";
import {
  parseAnalysisInputs,
  validateAnalysisRevision,
} from "./analysisReport";
import { type EngagementData, parseApprovedGates } from "./types";

export function AnalysisPanel({
  engagement,
  frameworkDataList,
}: {
  engagement: EngagementData;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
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
  const strategyAnalysis = useAction(api.ai.strategyAnalysis);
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
          : "Could not save the information for this data gap.",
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
      const hypotheses = formatHypothesesForAnalysis(engagement.hypothesisData);
      const frameworks = frameworkDataList
        .filter(item => item.status === "done" && item.data !== "{}")
        .map(item => `${item.framework}: ${item.data}`)
        .join("\n");
      const providedGapInformation = Object.entries(savedGapResponses)
        .map(([testId, response]) => `${testId}: ${response}`)
        .join("\n");
      const result = await strategyAnalysis({
        framework: "hypothesis-driven strategic analysis",
        context: [
          `Company: ${engagement.company}`,
          `Industry: ${engagement.industry}`,
          engagement.question
            ? `Strategic question: ${engagement.question}`
            : "",
          `Hypotheses and current statuses:\n${hypotheses}`,
          frameworks ? `Completed framework analyses:\n${frameworks}` : "",
          analysis
            ? `Existing analysis to preserve and revise:\n${analysis}`
            : "",
          providedGapInformation
            ? `Analyst-provided information for data gaps:\n${providedGapInformation}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        prompt:
          "Create a decision-ready plan that accounts for each hypothesis and sub-hypothesis status. " +
          "Prioritize tests that quickly resolve feasibility gates and the strategic " +
          "question. Use the supplied frameworks as evidence, state assumptions, " +
          "identify missing data, and do not invent facts. Format the response as " +
          "Markdown using this structure consistently:\n\n" +
          "## Practical Test Plan\n" +
          "**Prioritization Logic:** Explain the order and why early tests matter.\n" +
          "**Data Gap Flag:** Explain how missing information is marked.\n\n" +
          "### [Hypothesis area] (priority rationale)\n" +
          "#### Test H1.1: [Short test name]\n" +
          "* **Analysis Method:** [method]\n" +
          "* **Steps:**\n  1. [specific action]\n  2. [specific action]\n" +
          "* **Required Data Sources:** [named sources]\n" +
          "* **Metrics:** [measurable indicators]\n" +
          "* **Support H1.1:** [observable result that supports the hypothesis]\n" +
          "* **Reject H1.1:** [observable result that rejects the hypothesis]\n" +
          "* 🟡 **Data Gap:** [specific missing information, when applicable]\n\n" +
          "Use the matching hypothesis IDs in test headings and criteria. Keep " +
          "steps concrete enough to assign to an analyst; make support/reject " +
          "thresholds measurable and mutually distinct. Treat hypothesis " +
          "statuses as binding: confirmed hypotheses are supported findings " +
          "and should not be retested without material residual uncertainty; " +
          "rejected hypotheses must not be presented as open or retested as " +
          "though undecided. If an existing test for a rejected hypothesis must " +
          "be retained, reframe it as an evidence or reversal-monitoring trigger. " +
          "Open/testing hypotheses need prioritized tests. Use saved evidence. Treat " +
          "the existing analysis as the full baseline: preserve every existing " +
          "test ID, method, step, data source, metric, and decision threshold " +
          "unless the new evidence requires a clear revision. Return the complete " +
          "revised report, not a summary or a list of changes. Incorporate analyst-" +
          "provided information, revise tests where it closes a gap, and call " +
          "out only the remaining unknowns.",
      });
      const revisedAnalysis = validateAnalysisRevision(analysis, result);
      await saveStageData({
        id: engagement._id,
        analysisData: revisedAnalysis,
      });
      setAnalysis(revisedAnalysis);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate the analysis.",
      );
    } finally {
      setGenerating(false);
    }
  };
  const methods = [
    {
      name: "Descriptive",
      desc: "Summarize what the data shows",
      icon: FA.descriptive,
    },
    {
      name: "Comparative",
      desc: "Benchmark against peers/history",
      icon: FA.comparative,
    },
    {
      name: "Causal",
      desc: "Test cause-effect relationships",
      icon: FA.causal,
    },
    {
      name: "Forecasting",
      desc: "Project future outcomes",
      icon: "fa-solid fa-wand-magic-sparkles",
    },
    {
      name: "Qualitative",
      desc: "Expert interviews & surveys",
      icon: "fa-solid fa-comments",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LineChart className="size-5 text-primary" /> Analysis
        </CardTitle>
        <CardDescription>
          Generate practical tests for your hypotheses using the available
          framework evidence
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-5 gap-2">
          {methods.map(m => (
            <div key={m.name} className="text-center border rounded-lg p-3">
              <div className="text-xl mb-1">
                <FaIcon icon={m.icon} />
              </div>
              <div className="text-xs font-semibold">{m.name}</div>
              <div className="text-[10px] text-muted-foreground">{m.desc}</div>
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
            ? "Generating analysis..."
            : Object.keys(savedGapResponses).length > 0
              ? "Update analysis with saved inputs"
              : "Generate Analysis"}
        </Button>
        {hasUnsavedGapResponses && (
          <p className="text-xs text-muted-foreground">
            Save each response before updating the analysis.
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
  frameworkDataList,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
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
  const strategyAnalysis = useAction(api.ai.strategyAnalysis);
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
      const frameworks = frameworkDataList
        .filter(item => item.status === "done" && item.data !== "{}")
        .map(item => `${item.framework}: ${item.data}`)
        .join("\n");
      const response = await strategyAnalysis({
        framework: "Pyramid Principle strategic synthesis",
        context: [
          `Company: ${engagement.company}`,
          `Industry: ${engagement.industry}`,
          engagement.question
            ? `Strategic question: ${engagement.question}`
            : "",
          `Hypothesis tree: ${engagement.hypothesisData || "[]"}`,
          engagement.analysisData
            ? `Hypothesis testing analysis:\n${engagement.analysisData}`
            : "",
          frameworks ? `Completed frameworks:\n${frameworks}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        prompt:
          "Create a concise, evidence-led Pyramid Principle synthesis that directly answers the strategic question. " +
          "The governing thought must be one decisive sentence. Provide exactly three mutually supporting key lines, " +
          "each with a short supporting evidence note grounded in the supplied hypotheses, analysis, or frameworks. " +
          "Identify uncertainty rather than inventing evidence. " +
          'Respond ONLY as JSON in this shape: {"governingThought":"...","keyLines":["...","...","..."]}.',
      });
      const cleanResponse = response
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      const result = JSON.parse(cleanResponse) as {
        governingThought?: unknown;
        keyLines?: unknown;
      };
      if (
        typeof result.governingThought !== "string" ||
        !Array.isArray(result.keyLines) ||
        result.keyLines.length !== 3 ||
        !result.keyLines.every(line => typeof line === "string")
      ) {
        throw new Error("AI returned an invalid synthesis structure.");
      }

      const next = {
        governingThought: result.governingThought,
        keyLines: result.keyLines,
      };
      await saveStageData({
        id: engagementId,
        synthesisData: JSON.stringify(next),
      });
      setGoverningThought(next.governingThought);
      setKeyLines(next.keyLines);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not generate the synthesis.",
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
        err instanceof Error ? err.message : "Could not approve Gate G4.",
      );
    } finally {
      setApprovingGate(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Brain className="size-5 text-primary" /> Synthesis — Pyramid
          Principle
        </CardTitle>
        <CardDescription>
          Structure the narrative: Governing Thought → Key Lines → Supporting
          Evidence
        </CardDescription>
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
          {generating ? "Generating synthesis..." : "Generate Synthesis"}
        </Button>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border-2 border-primary rounded-lg p-4 bg-primary/5 text-center">
          <Label className="text-xs text-primary font-semibold">
            Governing Thought
          </Label>
          <TextareaWithMic
            value={governingThought}
            onChange={e => setGoverningThought(e.target.value)}
            onBlur={handleSave}
            onTranscription={t => setGoverningThought(t)}
            placeholder="Enter your governing thought — the one-sentence answer to the strategic question..."
            className="mt-2 text-center"
            rows={2}
          />
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {keyLines.map((line, i) => (
            <div key={i} className="border rounded-lg p-4">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
                  {i + 1}
                </span>
                Key Line {i + 1}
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
                placeholder="Supporting argument..."
                rows={2}
                className="text-sm mb-2"
              />
              <div className="text-xs text-muted-foreground">
                Evidence will be linked from your analyses
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0 text-primary" />
            Gate G4: Approve the pyramid structure before building slides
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
              ? "Approving..."
              : gateApproved
                ? "G4 Approved"
                : "Approve G4 and continue"}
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
  frameworkDataList,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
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
  const strategyAnalysis = useAction(api.ai.strategyAnalysis);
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
        err instanceof Error ? err.message : "Could not save slide changes.",
      );
    }
  };

  const generateSlides = async () => {
    setGenerating(true);
    setError("");
    try {
      const frameworks = frameworkDataList
        .filter(item => item.status === "done" && item.data !== "{}")
        .map(item => `${item.framework}: ${item.data}`)
        .join("\n");
      const response = await strategyAnalysis({
        framework: "consulting communication and slide structure",
        context: [
          `Company: ${engagement.company}`,
          `Industry: ${engagement.industry}`,
          engagement.question
            ? `Strategic question: ${engagement.question}`
            : "",
          engagement.synthesisData
            ? `Pyramid synthesis: ${engagement.synthesisData}`
            : "",
          engagement.analysisData
            ? `Hypothesis analysis: ${engagement.analysisData}`
            : "",
          frameworks ? `Completed frameworks:\n${frameworks}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        prompt:
          "Build a concise consulting-style strategy slide deck of 5 to 8 slides. " +
          "Every slide title must be an action title of 14 words or fewer that states the so-what. " +
          "Give each slide concise body content with specific supporting points, and list only source names " +
          "that appear in the supplied context. Do not invent data or citations; clearly identify evidence gaps. " +
          'Respond ONLY as JSON in this shape: {"slides":[{"title":"Action title","body":"Supporting points","sources":["Source name"]}]}.',
      });
      const cleanResponse = response
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      const result = JSON.parse(cleanResponse) as {
        slides?: unknown;
      };
      if (!Array.isArray(result.slides) || result.slides.length < 3) {
        throw new Error("AI returned an invalid slide deck.");
      }
      const generatedSlides = result.slides.map(slide => {
        if (
          typeof slide !== "object" ||
          slide === null ||
          !("title" in slide) ||
          !("body" in slide) ||
          typeof slide.title !== "string" ||
          typeof slide.body !== "string"
        ) {
          throw new Error("AI returned a slide without a title or body.");
        }
        return {
          title: slide.title,
          body: slide.body,
          sources:
            "sources" in slide && Array.isArray(slide.sources)
              ? slide.sources.filter(
                  (source): source is string => typeof source === "string",
                )
              : [],
        };
      });
      await saveStageData({
        id: engagementId,
        communicationData: JSON.stringify({ slides: generatedSlides }),
      });
      setSlides(generatedSlides);
      setSaveStatus("saved");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate the slides.",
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
        err instanceof Error ? err.message : "Could not approve Gate G5.",
      );
    } finally {
      setApprovingGate(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileBarChart className="size-5 text-primary" /> Communication — Slide
          Builder
        </CardTitle>
        <CardDescription>
          Build the deck with consulting slide grammar: action title ≤14 words +
          body + sources
        </CardDescription>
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
            ? "Generating slides..."
            : slides.length > 0
              ? "Regenerate Slide Deck"
              : "Generate Slide Deck"}
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {slides.length > 0 && (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {saveStatus === "saving"
              ? "Saving slide changes..."
              : saveStatus === "saved"
                ? "Slide changes saved"
                : "Unsaved slide changes"}
          </p>
        )}
        {slides.map((slide, index) => (
          <div key={index} className="space-y-3 rounded-lg border p-4">
            <div className="text-xs font-semibold text-muted-foreground">
              Slide {index + 1}
            </div>
            <TextareaWithMic
              value={slide.title}
              onChange={event =>
                updateSlide(index, { title: event.target.value })
              }
              onTranscription={text => updateSlide(index, { title: text })}
              onBlur={() => void persistSlides(slides)}
              placeholder="Action title (14 words or fewer)"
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
              placeholder="Evidence and supporting points"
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
              placeholder="Sources (one per line)"
              rows={2}
              className="text-xs"
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0 text-primary" />
            Gate G5: Approve the final deck before export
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
              ? "Approving..."
              : gateApproved
                ? "G5 Approved"
                : "Approve G5 and continue"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Export Panel ─────────────────────────────────────────────────────────────
