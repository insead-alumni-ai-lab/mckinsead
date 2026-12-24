import {
  AlertTriangle,
  Check,
  Database,
  Gauge,
  ListChecks,
  Loader2,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/i18n";
import { type AnalysisTest, parseAnalysisReport } from "./analysisReport";

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return <em key={index}>{part.slice(1, -1)}</em>;
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={index}
              className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return part;
      })}
    </>
  );
}

function MarkdownFallback({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-2 text-sm leading-7">
      {markdown.split(/\r?\n/).map((line, index) => {
        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
          return (
            <h3
              key={index}
              className="pt-3 text-base font-semibold tracking-tight first:pt-0"
            >
              <InlineText text={heading[2]} />
            </h3>
          );
        }
        const bullet = line.match(/^\s*[-*•]\s+(.+)$/);
        if (bullet) {
          return (
            <div key={index} className="flex gap-2 pl-2">
              <span className="text-primary">•</span>
              <span>
                <InlineText text={bullet[1]} />
              </span>
            </div>
          );
        }
        const numbered = line.match(/^\s*(\d+)[.)]\s+(.+)$/);
        if (numbered) {
          return (
            <div key={index} className="flex gap-2 pl-2">
              <span className="font-semibold tabular-nums text-muted-foreground">
                {numbered[1]}.
              </span>
              <span>
                <InlineText text={numbered[2]} />
              </span>
            </div>
          );
        }
        if (!line.trim()) return <div key={index} className="h-1" />;
        return (
          <p key={index}>
            <InlineText text={line} />
          </p>
        );
      })}
    </div>
  );
}

function InfoBlock({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Database;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-background/70 p-3.5">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="text-sm leading-6">{children}</div>
    </div>
  );
}

function TestCard({
  test,
  index,
  gapResponse,
  savedGapResponse,
  saving,
  savingAny,
  onGapResponseChange,
  onSaveGapResponse,
}: {
  test: AnalysisTest;
  index: number;
  gapResponse: string;
  savedGapResponse?: string;
  saving: boolean;
  savingAny: boolean;
  onGapResponseChange: (value: string) => void;
  onSaveGapResponse: () => void;
}) {
  const { t } = useLanguage();
  const isResponseSaved =
    savedGapResponse !== undefined && gapResponse.trim() === savedGapResponse;

  return (
    <article className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <header className="flex flex-col gap-3 border-b bg-muted/35 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-sm font-bold text-white dark:bg-slate-100 dark:text-slate-900">
            {String(index + 1).padStart(2, "0")}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <span>{test.id}</span>
              {test.group && <span className="truncate">· {test.group}</span>}
            </div>
            <h3 className="mt-0.5 text-base font-semibold leading-snug tracking-tight sm:text-lg">
              {test.title}
            </h3>
          </div>
        </div>
        {test.method && (
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground">
            {test.support && test.reject ? (
              <Check className="size-3 text-emerald-700 dark:text-emerald-300" />
            ) : (
              <AlertTriangle className="size-3 text-amber-700 dark:text-amber-300" />
            )}
            {test.support && test.reject
              ? t("engagement.report.criteriaDefined")
              : t("engagement.report.criteriaNeeded")}
          </span>
        )}
      </header>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2">
          {test.method && (
            <InfoBlock icon={Gauge} label={t("engagement.report.method")}>
              <InlineText text={test.method} />
            </InfoBlock>
          )}
          {test.metrics && (
            <InfoBlock icon={ListChecks} label={t("engagement.report.metrics")}>
              <InlineText text={test.metrics} />
            </InfoBlock>
          )}
          {test.dataSources && (
            <InfoBlock
              icon={Database}
              label={t("engagement.report.dataToGather")}
            >
              <InlineText text={test.dataSources} />
            </InfoBlock>
          )}
        </div>

        {test.steps.length > 0 && (
          <section className="rounded-lg border p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <ListChecks className="size-4 text-primary" />
              {t("engagement.report.executionSteps")}
            </h4>
            <ol className="space-y-2.5">
              {test.steps.map((step, stepIndex) => (
                <li key={`${test.id}-${stepIndex}`} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-xs font-semibold text-muted-foreground">
                    {stepIndex + 1}
                  </span>
                  <span className="pt-0.5 text-sm leading-6">
                    <InlineText text={step} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {(test.support || test.reject) && (
          <div className="grid gap-3 md:grid-cols-2">
            {test.support && (
              <div className="rounded-lg border border-emerald-700/20 bg-emerald-50/70 p-3.5 dark:bg-emerald-950/20">
                <h4 className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-800 dark:text-emerald-300">
                  <Check className="size-3.5" />
                  {t("engagement.report.supports")}
                </h4>
                <p className="text-sm leading-6">
                  <InlineText text={test.support} />
                </p>
              </div>
            )}
            {test.reject && (
              <div className="rounded-lg border border-rose-700/20 bg-rose-50/70 p-3.5 dark:bg-rose-950/20">
                <h4 className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-rose-800 dark:text-rose-300">
                  <X className="size-3.5" />
                  {t("engagement.report.rejects")}
                </h4>
                <p className="text-sm leading-6">
                  <InlineText text={test.reject} />
                </p>
              </div>
            )}
          </div>
        )}

        <div
          className={`flex gap-3 rounded-lg border p-3.5 ${
            test.dataGaps
              ? "border border-amber-700/20 bg-amber-50/70 dark:bg-amber-950/20"
              : "bg-muted/30"
          }`}
        >
          {test.dataGaps ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
          ) : (
            <Database className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4
                className={`text-xs font-bold uppercase tracking-[0.12em] ${
                  test.dataGaps
                    ? "text-amber-800 dark:text-amber-300"
                    : "text-foreground"
                }`}
              >
                {test.dataGaps
                  ? t("engagement.report.closeGap")
                  : t("engagement.report.addEvidence")}
              </h4>
              {savedGapResponse !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    isResponseSaved
                      ? "text-emerald-800 dark:text-emerald-300"
                      : "text-amber-800 dark:text-amber-300"
                  }`}
                >
                  {isResponseSaved ? (
                    <Check className="size-3.5" />
                  ) : (
                    <AlertTriangle className="size-3.5" />
                  )}
                  {isResponseSaved
                    ? t("engagement.report.savedToEngagement")
                    : t("engagement.report.unsavedChanges")}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm leading-6">
              {test.dataGaps ? (
                <InlineText text={test.dataGaps} />
              ) : (
                t("engagement.report.noGapFlagged")
              )}
            </p>
            <label
              htmlFor={`gap-response-${test.id}`}
              className="mt-3 block text-xs font-semibold text-foreground"
            >
              {t("engagement.report.whatCanYouProvide")}
            </label>
            <Textarea
              id={`gap-response-${test.id}`}
              value={gapResponse}
              onChange={event => onGapResponseChange(event.target.value)}
              placeholder={t("engagement.report.gapPlaceholder")}
              className="mt-1.5 min-h-20 resize-y bg-background text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {t("engagement.report.savedNote")}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onSaveGapResponse}
                disabled={savingAny || !gapResponse.trim() || isResponseSaved}
                className="gap-1.5"
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {saving
                  ? t("common.saving")
                  : savedGapResponse
                    ? t("engagement.report.updateResponse")
                    : t("engagement.report.saveResponse")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function AnalysisReportView({
  markdown,
  gapResponses,
  savedGapResponses,
  savingGapId,
  onGapResponseChange,
  onSaveGapResponse,
}: {
  markdown: string;
  gapResponses: Record<string, string>;
  savedGapResponses: Record<string, string>;
  savingGapId: string | null;
  onGapResponseChange: (testId: string, value: string) => void;
  onSaveGapResponse: (testId: string) => void;
}) {
  const { t, formatNumber } = useLanguage();
  const report = parseAnalysisReport(markdown);
  const decisionReadyCount = report.tests.filter(
    test => test.support && test.reject,
  ).length;

  if (report.tests.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-5 shadow-sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <h3 className="font-semibold">
            {t("engagement.report.strategicAnalysis")}
          </h3>
        </div>
        <MarkdownFallback markdown={markdown} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="relative isolate overflow-hidden rounded-xl border border-slate-800 bg-slate-950 px-5 py-6 text-white shadow-sm:px-7">
        <div className="absolute -right-16 -top-24 -z-10 size-64 rounded-full border border-white/10" />
        <div className="absolute -right-5 -top-12 -z-10 size-40 rounded-full border border-amber-300/20" />
        <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
              <Sparkles className="size-3.5" />
              {t("engagement.report.checkpointReady")}
            </div>
            <h3 className="max-w-2xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {report.title || t("engagement.report.testPlan")}
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              {t("engagement.report.desc")}
            </p>
          </div>
          <div className="flex gap-2 sm:justify-end">
            <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2">
              <div className="font-mono text-xl font-semibold tabular-nums">
                {String(report.tests.length).padStart(2, "0")}
              </div>
              <div className="text-xs uppercase tracking-[0.14em] text-slate-300">
                {t("engagement.report.tests")}
              </div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2">
              <div className="font-mono text-xl font-semibold tabular-nums">
                {formatNumber(decisionReadyCount)}/
                {formatNumber(report.tests.length)}
              </div>
              <div className="text-xs uppercase tracking-[0.14em] text-slate-300">
                {t("engagement.report.decisionReady")}
              </div>
            </div>
          </div>
        </div>
      </header>

      {(report.prioritizationLogic || report.dataGapFlag) && (
        <div className="flex gap-3 rounded-lg border border-amber-800/15 bg-amber-50/70 p-4 dark:bg-amber-950/20">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-200/70 text-amber-900 dark:bg-amber-300/10 dark:text-amber-300">
            <Gauge className="size-4" />
          </div>
          <div>
            {report.prioritizationLogic && (
              <>
                <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-amber-900 dark:text-amber-300">
                  {t("engagement.report.recommendedSequence")}
                </h4>
                <p className="mt-1 text-sm leading-6 text-foreground/90">
                  <InlineText text={report.prioritizationLogic} />
                </p>
              </>
            )}
            {report.dataGapFlag && (
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                <AlertTriangle className="mr-1 inline size-3.5 align-[-2px] text-amber-700 dark:text-amber-300" />
                <InlineText text={report.dataGapFlag} />
              </p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {report.tests.map((test, index) => (
          <TestCard
            key={`${test.id}-${index}`}
            test={test}
            index={index}
            gapResponse={gapResponses[test.id] ?? ""}
            savedGapResponse={savedGapResponses[test.id]}
            saving={savingGapId === test.id}
            savingAny={savingGapId !== null}
            onGapResponseChange={value => onGapResponseChange(test.id, value)}
            onSaveGapResponse={() => onSaveGapResponse(test.id)}
          />
        ))}
      </div>

      <details className="group rounded-lg border bg-card px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground marker:text-primary">
          {t("engagement.report.viewComplete")}
        </summary>
        <div className="mt-4 border-t pt-4">
          <MarkdownFallback markdown={markdown} />
        </div>
      </details>
    </div>
  );
}
