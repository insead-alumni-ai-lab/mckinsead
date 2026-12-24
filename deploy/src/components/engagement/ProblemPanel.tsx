import { useAction, useMutation } from "convex/react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { useLanguage } from "@/i18n";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { getDecisionTemplate } from "../../../convex/decisionTemplates";
import {
  INTERVIEW_LABELS,
  type InterviewAnswer,
  type InterviewQuestion,
  parseInterviewData,
} from "../../../convex/interview";
import {
  detectProblemLanguage,
  PROBLEM_LABELS,
  type ProblemReformulation,
  parseProblemData,
} from "../../../convex/problem";

/**
 * Sprints 10-11: first step of every engagement. The user describes
 * the situation in free text, answers a short guided interview
 * (3-4 targeted questions, like a consultant's first meeting, all
 * skippable), then confirms the reformulation into Situation /
 * Complications / Key Questions before SCQA/autopilot proceeds.
 */
export function ProblemPanel({
  engagementId,
  problemData,
  interviewData,
  initialInput,
  template,
  onConfirmed,
}: {
  engagementId: Id<"engagements">;
  problemData?: string | null;
  interviewData?: string | null;
  initialInput?: string;
  /** Sprint 21 decision template id, if chosen at creation. */
  template?: string | null;
  onConfirmed?: (clearProblem: string) => void;
}) {
  const { t, lang } = useLanguage();
  const saved = useMemo(() => parseProblemData(problemData), [problemData]);
  const savedInterviewMemo = useMemo(
    () => parseInterviewData(interviewData),
    [interviewData],
  );
  const [rawInput, setRawInput] = useState(
    saved?.rawInput ?? savedInterviewMemo?.rawInput ?? initialInput ?? "",
  );
  const [draft, setDraft] = useState<ProblemReformulation | null>(
    saved?.reformulation ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reformulate = useAction(api.problemAi.reformulateProblem);
  const generateQuestions = useAction(api.problemAi.generateInterviewQuestions);
  const confirmProblem = useMutation(api.engagements.confirmProblem);
  const saveStageData = useMutation(api.engagements.saveStageData);

  // Sprint 11 guided interview state (resume-safe via interviewData).
  const savedInterview = savedInterviewMemo;
  const [questions, setQuestions] = useState<InterviewQuestion[]>(
    savedInterview?.questions ?? [],
  );
  const [answers, setAnswers] = useState<InterviewAnswer[]>(
    savedInterview?.answers ?? [],
  );
  const [interviewDone, setInterviewDone] = useState(
    savedInterview?.completed ?? false,
  );
  const [answerText, setAnswerText] = useState("");

  const language =
    draft?.language ??
    savedInterview?.language ??
    detectProblemLanguage(rawInput || (lang === "fr" ? "le" : "the"));
  const labels = PROBLEM_LABELS[language];
  const interviewLabels = INTERVIEW_LABELS[language];
  const currentQuestion =
    !draft && !interviewDone && questions.length > 0
      ? questions[Math.min(answers.length, questions.length - 1)]
      : null;
  const inInterview = Boolean(currentQuestion);
  const confirmed = saved?.confirmed && draft === saved.reformulation;

  const runReformulate = async (withAnswers?: InterviewAnswer[]) => {
    if (!rawInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await reformulate({
        engagementId,
        rawInput: rawInput.trim(),
        interviewAnswers: withAnswers ? JSON.stringify(withAnswers) : undefined,
      });
      if (!result.success || !result.reformulation) {
        throw new Error(
          result.error ?? t("engagement.problem.reformulationFailed"),
        );
      }
      setDraft(result.reformulation);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.problem.reformulationFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const persistInterview = async (
    nextAnswers: InterviewAnswer[],
    completed: boolean,
    nextQuestions: InterviewQuestion[] = questions,
  ) => {
    try {
      await saveStageData({
        id: engagementId,
        interviewData: JSON.stringify({
          rawInput: rawInput.trim(),
          language,
          questions: nextQuestions,
          answers: nextAnswers,
          completed,
          completedAt: completed ? Date.now() : undefined,
        }),
      });
    } catch {
      // Best-effort persistence; local state still carries the flow.
    }
  };

  const startInterview = async () => {
    if (!rawInput.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await generateQuestions({
        engagementId,
        rawInput: rawInput.trim(),
      });
      if (!result.success || !result.questions) {
        throw new Error(
          result.error ?? t("engagement.problem.couldNotPrepareQuestions"),
        );
      }
      setQuestions(result.questions);
      setAnswers([]);
      setInterviewDone(false);
      setAnswerText("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.problem.couldNotPrepareQuestions"),
      );
    } finally {
      setBusy(false);
    }
  };

  const answerCurrent = async (skipped: boolean) => {
    if (!currentQuestion) return;
    const answer: InterviewAnswer = {
      questionId: currentQuestion.id,
      topic: currentQuestion.topic,
      question: currentQuestion.question,
      answer: skipped ? "" : answerText.trim(),
      skipped: skipped || !answerText.trim(),
    };
    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);
    setAnswerText("");
    const done = nextAnswers.length >= questions.length;
    if (done) setInterviewDone(true);
    await persistInterview(nextAnswers, done);
    if (done) await runReformulate(nextAnswers);
  };

  const skipAllInterview = async () => {
    const nextAnswers: InterviewAnswer[] = questions.map((q, i) =>
      answers[i]
        ? answers[i]
        : {
            questionId: q.id,
            topic: q.topic,
            question: q.question,
            answer: "",
            skipped: true,
          },
    );
    setAnswers(nextAnswers);
    setInterviewDone(true);
    await persistInterview(nextAnswers, true);
    await runReformulate(nextAnswers);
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
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.problem.couldNotConfirm"),
      );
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

      {getDecisionTemplate(template) && (
        <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-sm">
          <p className="font-medium text-xs">
            {t("dashboard.templateStarterQuestions")}
          </p>
          <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
            {getDecisionTemplate(template)?.starterQuestions[lang].map(q => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="font-medium text-xs">
            {t("dashboard.templateEvidence")}
          </p>
          <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
            {getDecisionTemplate(template)?.evidenceChecklist[lang].map(e => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p className="text-xs italic text-muted-foreground">
            {t("dashboard.templateExample")}:{" "}
            {getDecisionTemplate(template)?.exampleProblem[lang]}
          </p>
        </div>
      )}

      {!draft && !inInterview && (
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
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={startInterview}
              disabled={!rawInput.trim() || busy}
              className="gap-2"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {busy ? interviewLabels.starting : interviewLabels.start}
            </Button>
            <Button
              variant="outline"
              onClick={() => runReformulate()}
              disabled={!rawInput.trim() || busy}
            >
              {interviewLabels.skipAll}
            </Button>
          </div>
        </div>
      )}

      {inInterview && currentQuestion && (
        <div className="space-y-3">
          <div>
            <p className="font-medium">{interviewLabels.title}</p>
            <p className="text-sm text-muted-foreground">
              {interviewLabels.intro}
            </p>
          </div>
          <div
            className="h-1.5 rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={answers.length + 1}
            aria-valuemax={questions.length}
          >
            <div
              className="h-1.5 rounded-full bg-primary transition-all"
              style={{
                width: `${((answers.length + 1) / questions.length) * 100}%`,
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {interviewLabels.progress(answers.length + 1, questions.length)}
          </p>
          <div className="space-y-2">
            <Label className="text-base">{currentQuestion.question}</Label>
            <p className="text-xs text-muted-foreground">
              {interviewLabels.why} : {currentQuestion.why}
            </p>
            {currentQuestion.chips.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-xs">
                {currentQuestion.chips.map(chip => (
                  <li key={chip}>
                    <button
                      type="button"
                      className="rounded-full border px-2.5 py-1 text-muted-foreground hover:text-foreground"
                      onClick={() => setAnswerText(chip)}
                    >
                      {chip}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <TextareaWithMic
              value={answerText}
              onChange={e => setAnswerText(e.target.value)}
              onTranscription={text => setAnswerText(text)}
              placeholder={interviewLabels.answerPlaceholder}
              rows={3}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => answerCurrent(false)}
              disabled={busy}
              className="gap-2"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {answers.length + 1 >= questions.length
                ? interviewLabels.finish
                : interviewLabels.next}
            </Button>
            <Button
              variant="outline"
              onClick={() => answerCurrent(true)}
              disabled={busy}
            >
              {interviewLabels.skip}
            </Button>
            <Button variant="ghost" onClick={skipAllInterview} disabled={busy}>
              {interviewLabels.skipAll}
            </Button>
          </div>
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
              <CheckCircle2 className="size-4 text-success" />{" "}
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
                onClick={() => {
                  setDraft(null);
                  setQuestions([]);
                  setAnswers([]);
                  setInterviewDone(false);
                }}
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
