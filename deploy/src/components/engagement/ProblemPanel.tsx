import { useAction, useMutation } from "convex/react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  detectProblemLanguage,
  PROBLEM_LABELS,
  parseProblemData,
  type ProblemReformulation,
} from "../../../convex/problem";

/**
 * Sprint 10: first step of every engagement — reformulate the user's
 * free text into Situation / Complications / Key Questions, editable,
 * confirmed before SCQA/autopilot proceeds. Guided with plain
 * prompts because most people don't know how to describe a problem.
 */
export function ProblemPanel({
  engagementId,
  problemData,
  initialInput,
  onConfirmed,
}: {
  engagementId: Id<"engagements">;
  problemData?: string | null;
  initialInput?: string;
  onConfirmed?: (clearProblem: string) => void;
}) {
  const saved = useMemo(() => parseProblemData(problemData), [problemData]);
  const [rawInput, setRawInput] = useState(
    saved?.rawInput ?? initialInput ?? "",
  );
  const [draft, setDraft] = useState<ProblemReformulation | null>(
    saved?.reformulation ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reformulate = useAction(api.problemAi.reformulateProblem);
  const confirmProblem = useMutation(api.engagements.confirmProblem);

  const language = draft?.language ?? detectProblemLanguage(rawInput || "the");
  const labels = PROBLEM_LABELS[language];
  const confirmed = saved?.confirmed && draft === saved.reformulation;

  const runReformulate = async () => {
    if (!rawInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await reformulate({
        engagementId,
        rawInput: rawInput.trim(),
      });
      if (!result.success || !result.reformulation) {
        throw new Error(result.error ?? "Reformulation failed.");
      }
      setDraft(result.reformulation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reformulation failed.");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      await confirmProblem({
        id: engagementId,
        rawInput: rawInput.trim(),
        reformulation: JSON.stringify(draft),
      });
      onConfirmed?.(draft.clearProblem);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm.");
    } finally {
      setBusy(false);
    }
  };

  const listField = (
    label: string,
    values: string[],
    set: (values: string[]) => void,
  ) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <TextareaWithMic
        value={values.join("\n")}
        onChange={e => set(e.target.value.split("\n"))}
        onTranscription={t => set([...values, t])}
        rows={Math.max(2, values.length)}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold">{labels.title}</p>
        <p className="text-sm text-muted-foreground">{labels.intro}</p>
      </div>

      {!draft && (
        <div className="space-y-3">
          <ul className="flex flex-wrap gap-2 text-xs">
            {labels.prompts.map(prompt => (
              <li key={prompt}>
                <button
                  type="button"
                  className="rounded-full border px-2.5 py-1 text-muted-foreground hover:text-foreground"
                  onClick={() =>
                    setRawInput(
                      prev =>
                        (prev.trim() ? `${prev.trim()}\n` : "") + `${prompt} `,
                    )
                  }
                >
                  {prompt}
                </button>
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            <Label>{labels.describe}</Label>
            <TextareaWithMic
              value={rawInput}
              onChange={e => setRawInput(e.target.value)}
              onTranscription={t => setRawInput(t)}
              placeholder={labels.placeholder}
              rows={4}
            />
          </div>
          <Button
            onClick={runReformulate}
            disabled={!rawInput.trim() || busy}
            className="gap-2"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            {busy ? labels.reformulating : labels.reformulate}
          </Button>
        </div>
      )}

      {draft && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{labels.clearProblem}</Label>
            <TextareaWithMic
              value={draft.clearProblem}
              onChange={e =>
                setDraft({ ...draft, clearProblem: e.target.value })
              }
              onTranscription={t => setDraft({ ...draft, clearProblem: t })}
              rows={2}
              className="font-medium"
            />
          </div>
          <div className="space-y-2">
            <Label>{labels.situation}</Label>
            <TextareaWithMic
              value={draft.situation}
              onChange={e => setDraft({ ...draft, situation: e.target.value })}
              onTranscription={t => setDraft({ ...draft, situation: t })}
              rows={3}
            />
          </div>
          {listField(labels.complications, draft.complications, values =>
            setDraft({ ...draft, complications: values }),
          )}
          {listField(labels.keyQuestions, draft.keyQuestions, values =>
            setDraft({ ...draft, keyQuestions: values }),
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{labels.decision}</Label>
              <TextareaWithMic
                value={draft.decision}
                onChange={e => setDraft({ ...draft, decision: e.target.value })}
                onTranscription={t => setDraft({ ...draft, decision: t })}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>{labels.success}</Label>
              <TextareaWithMic
                value={draft.successCriteria}
                onChange={e =>
                  setDraft({ ...draft, successCriteria: e.target.value })
                }
                onTranscription={t =>
                  setDraft({ ...draft, successCriteria: t })
                }
                rows={2}
              />
            </div>
          </div>
          {listField(labels.constraints, draft.constraints, values =>
            setDraft({ ...draft, constraints: values }),
          )}
          {listField(labels.unknowns, draft.unknowns, values =>
            setDraft({ ...draft, unknowns: values }),
          )}
          {confirmed ? (
            <p className="flex items-center gap-2 text-sm font-medium">
              <CheckCircle2 className="size-4 text-green-500" />{" "}
              {labels.confirmed}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button onClick={confirm} disabled={busy} className="gap-2">
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                {labels.confirm}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setDraft(null)}
              >
                {labels.editAgain}
              </Button>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
