import { useAction, useMutation } from "convex/react";
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Printer,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/i18n";
import { notify } from "@/lib/toast";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  type DecisionMemo,
  MEMO_LABELS,
  parseDecisionMemo,
  parseMemoData,
  renderMemoMarkdown,
} from "../../../convex/memo";
import { parseProblemData } from "../../../convex/problem";
import type { EngagementData } from "./types";

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const lines = (items: string[]) => items.join("\n");
const unlines = (text: string) =>
  text
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);

/**
 * One-page decision memo (sprint 12): generate from the engagement's
 * work, edit, then copy as markdown/email or print to PDF.
 * Lives in the Export stage; viewer/commenter fieldset disabling
 * in EngagementPage makes it read-only for them, export still works.
 */
export function MemoPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
}) {
  // Interface chrome follows the UI language; memo field/section labels
  // (L.*) and the exported document keep the engagement content language.
  const { t } = useLanguage();
  const generateMemo = useAction(api.memoAi.generateMemo);
  const saveStageData = useMutation(api.engagements.saveStageData);
  const stored = parseMemoData(engagement.memoData);
  const problemLanguage =
    parseProblemData(engagement.problemData)?.reformulation.language ?? "en";
  const [memo, setMemo] = useState<DecisionMemo | null>(stored?.memo ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  // Adopt a freshly generated memo when it lands in the engagement.
  const generatedAt = stored?.generatedAt ?? 0;
  useEffect(() => {
    if (stored?.memo) setMemo(stored.memo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatedAt]);

  const language = memo?.language ?? problemLanguage;
  const L = MEMO_LABELS[language];
  const hasWork = Boolean(
    engagement.synthesisData ||
      engagement.analysisData ||
      engagement.communicationData,
  );

  const generate = async () => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await generateMemo({ engagementId });
      if (!result.success || !result.memo) {
        setError(result.error ?? t("panels.memoFailed"));
        notify.error(t("common.toast.generateFailed"));
      } else {
        setMemo(result.memo as DecisionMemo);
        notify.success(t("common.toast.generated"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!memo) return;
    setError("");
    try {
      const validated = parseDecisionMemo(memo, language);
      await saveStageData({
        id: engagementId,
        memoData: JSON.stringify({
          memo: validated,
          generatedAt: stored?.generatedAt ?? Date.now(),
          editedAt: Date.now(),
        }),
      });
      setMemo(validated);
      setSaved(true);
      notify.success(t("common.toast.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      notify.error(t("common.toast.saveFailed"));
    }
  };

  const markdown = memo
    ? renderMemoMarkdown(memo, {
        company: engagement.company,
        date: new Date().toLocaleDateString(
          language === "fr" ? "fr-FR" : "en-GB",
        ),
      })
    : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      notify.success(t("common.toast.copied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error(t("common.toast.copyFailed"));
    }
  };

  const print = () => {
    if (!memo) return;
    const section = (heading: string, body: string) =>
      body ? `<h2>${escapeHtml(heading)}</h2>${body}` : "";
    const list = (items: string[]) =>
      items.length
        ? `<ul>${items.map(i => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`
        : "";
    const html = `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><title>${escapeHtml(memo.title || L.title)}</title>
<style>@page{margin:18mm}body{font-family:'Helvetica Neue',Arial,sans-serif;color:#222;font-size:12px;line-height:1.45;max-width:760px;margin:0 auto}h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin:16px 0 6px;color:#0c3b3c}p{margin:0}ul{margin:0;padding-left:18px}.meta{color:#666;font-size:11px}.rec{background:#e9efec;border border-left:4px solid #0c3b3c;padding:10px 12px}</style></head><body>
<h1>${escapeHtml(memo.title || L.title)}</h1>
<p class="meta">${escapeHtml(engagement.company)} · ${escapeHtml(new Date().toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB"))}</p>
${section(L.recommendation, `<p class="rec">${escapeHtml(memo.recommendation)}</p>`)}
${section(L.situation, `<p>${escapeHtml(memo.situation)}</p>`)}
${section(L.complications, list(memo.complications))}
${section(L.keyQuestions, list(memo.keyQuestions))}
${section(L.evidence, list(memo.evidence.map(e => `${e.claim}${e.citation ? ` ${e.citation}` : ""}`)))}
${section(L.estimates, list(memo.estimates.map(e => (e.toLowerCase().includes(L.estimateTag) ? e : `${e} (${L.estimateTag})`))))}
${section(L.risks, list(memo.risks))}
${section(L.unknowns, list(memo.unknowns))}
${section(L.decisionNeeded, `<p>${escapeHtml(memo.decisionNeeded)}</p>`)}
${section(L.nextSteps, list(memo.nextSteps.map(s => `${s.action} (${L.owner}: ${s.owner || "___"} · ${L.date}: ${s.date || "___"})`)))}
</body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 400);
    }
  };

  const patch = (partial: Partial<DecisionMemo>) => {
    setMemo(prev => (prev ? { ...prev, ...partial } : prev));
    setSaved(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="size-5 text-primary" /> {t("panels.memoTitle")}
        </CardTitle>
        <CardDescription>{t("panels.memoIntro")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasWork && !memo && (
          <p className="text-sm text-warning">{t("panels.memoNeedWork")}</p>
        )}
        <Button
          className="gap-2"
          disabled={busy || !hasWork}
          onClick={() => void generate()}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {busy
            ? t("panels.memoGenerating")
            : memo
              ? t("common.regenerate")
              : t("panels.memoGenerate")}
        </Button>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {memo && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {t("panels.memoEditHint")}
            </p>
            <div className="space-y-2">
              <Label>{L.title}</Label>
              <Input
                value={memo.title}
                onChange={e => patch({ title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{L.recommendation}</Label>
              <Textarea
                rows={3}
                value={memo.recommendation}
                onChange={e => patch({ recommendation: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{L.situation}</Label>
              <Textarea
                rows={3}
                value={memo.situation}
                onChange={e => patch({ situation: e.target.value })}
              />
            </div>
            {(
              [
                ["complications", L.complications],
                ["keyQuestions", L.keyQuestions],
                ["estimates", L.estimates],
                ["risks", L.risks],
                ["unknowns", L.unknowns],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Textarea
                  rows={3}
                  value={lines(memo[key])}
                  onChange={e => patch({ [key]: unlines(e.target.value) })}
                />
              </div>
            ))}
            <div className="space-y-2">
              <Label>{L.evidence}</Label>
              <Textarea
                rows={4}
                value={memo.evidence
                  .map(e => `${e.claim}${e.citation ? ` ${e.citation}` : ""}`)
                  .join("\n")}
                onChange={e =>
                  patch({
                    evidence: unlines(e.target.value).map(line => {
                      const match = line.match(/^(.*?)\s*(\[S\d+\])\s*$/);
                      return match
                        ? { claim: match[1].trim(), citation: match[2] }
                        : { claim: line };
                    }),
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>{L.decisionNeeded}</Label>
              <Textarea
                rows={2}
                value={memo.decisionNeeded}
                onChange={e => patch({ decisionNeeded: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{L.nextSteps}</Label>
              {memo.nextSteps.map((step, i) => (
                <div
                  key={i}
                  className="grid md:grid-cols-[1fr_160px_140px] gap-2"
                >
                  <Input
                    value={step.action}
                    placeholder={L.nextSteps}
                    onChange={e =>
                      patch({
                        nextSteps: memo.nextSteps.map((s, j) =>
                          j === i ? { ...s, action: e.target.value } : s,
                        ),
                      })
                    }
                  />
                  <Input
                    value={step.owner}
                    placeholder={L.owner}
                    onChange={e =>
                      patch({
                        nextSteps: memo.nextSteps.map((s, j) =>
                          j === i ? { ...s, owner: e.target.value } : s,
                        ),
                      })
                    }
                  />
                  <Input
                    value={step.date}
                    placeholder={L.date}
                    onChange={e =>
                      patch({
                        nextSteps: memo.nextSteps.map((s, j) =>
                          j === i ? { ...s, date: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => void save()}
              >
                {saved ? <Check className="size-4" /> : null}
                {saved ? t("panels.savedCheck") : t("panels.saveChanges")}
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => void copy()}
              >
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
                {copied ? t("panels.copiedCheck") : t("panels.memoCopy")}
              </Button>
              <Button variant="outline" className="gap-2" onClick={print}>
                <Printer className="size-4" /> {t("common.print")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
