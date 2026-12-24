import { useAction, useMutation } from "convex/react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ClipboardCopy,
  Loader2,
  Plus,
  Printer,
  Sparkles,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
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
import { parseActionPlanData } from "../../../convex/actionPlan";
import { parseMemoData } from "../../../convex/memo";
import { parsePartnerReviewData } from "../../../convex/partnerReview";
import { parseProblemData } from "../../../convex/problem";
import {
  addDecision,
  buildPreRead,
  type DecisionStatus,
  defaultAgenda,
  emptySteeringData,
  isCommitteeOverdue,
  nextCommitteeAt,
  openDecisions,
  parseSteeringData,
  recordCommittee,
  renderSteeringMarkdown,
  STEERING_LABELS,
  type SteeringData,
  type SteeringDecision,
} from "../../../convex/steering";
import type { EngagementData } from "./types";

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const STATUS_STYLE: Record<DecisionStatus, string> = {
  open: "bg-warning/10 text-warning",
  decided: "bg-info/10 text-info",
  done: "bg-success/10 text-success",
};

/**
 * Steering committee pack (sprint 20): weekly pre-read built
 * deterministically from the 90-day plan data, editable agenda,
 * decision log and committee history with snapshots. Lives after
 * the action plan in Export; viewer/commenter fieldset disabling
 * makes it read-only for them.
 */
export function SteeringPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
}) {
  const { t, formatDate, formatNumber } = useLanguage();
  const generateSummary = useAction(api.steeringAi.generateSteeringSummary);
  const saveStageData = useMutation(api.engagements.saveStageData);

  const planData = parseActionPlanData(engagement.planData);
  const problemLanguage =
    parseProblemData(engagement.problemData)?.reformulation.language ?? "en";
  const language = planData?.plan.language ?? problemLanguage;
  const L = STEERING_LABELS[language];
  const stored = parseSteeringData(engagement.committeeData);
  const [data, setData] = useState<SteeringData>(
    stored ?? emptySteeringData(language),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newDecision, setNewDecision] = useState("");

  const storedEditedAt = stored?.editedAt ?? stored?.summaryAt ?? 0;
  useEffect(() => {
    if (stored) setData(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedEditedAt]);

  const review = parsePartnerReviewData(engagement.reviewData)?.review;
  const memo = parseMemoData(engagement.memoData)?.memo;
  const preRead = planData
    ? buildPreRead({ planData, steering: data, review, memo })
    : null;
  const markdown = preRead
    ? renderSteeringMarkdown({
        preRead,
        steering: data,
        company: engagement.company,
      })
    : "";
  const nextAt = nextCommitteeAt(data);
  const overdue = isCommitteeOverdue(data, Date.now());
  const open = openDecisions(data);

  const persist = async (next: SteeringData) => {
    const payload = { ...next, language, editedAt: Date.now() };
    await saveStageData({
      id: engagementId,
      committeeData: JSON.stringify(payload),
    });
    setData(payload);
    setSaved(true);
  };

  const patch = (partial: Partial<SteeringData>) => {
    setData(prev => ({ ...prev, ...partial }));
    setSaved(false);
  };

  const save = async () => {
    setError("");
    try {
      await persist(data);
      notify.success(t("common.toast.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      notify.error(t("common.toast.saveFailed"));
    }
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      // Persist local edits first so the summary builds on them.
      await persist(data);
      const result = await generateSummary({ engagementId });
      if (!result.success || !result.summary) {
        setError(result.error ?? t("panels.committeeSummaryFailed"));
        notify.error(t("common.toast.generateFailed"));
      } else {
        setData(prev => ({ ...prev, summary: result.summary }));
        notify.success(t("common.toast.generated"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const patchDecision = (id: string, partial: Partial<SteeringDecision>) =>
    patch({
      decisions: data.decisions.map(d =>
        d.id === id ? { ...d, ...partial } : d,
      ),
    });

  const submitDecision = async () => {
    setError("");
    try {
      const next = {
        ...data,
        decisions: addDecision(data.decisions, newDecision, Date.now()),
      };
      await persist(next);
      setNewDecision("");
      notify.success(t("common.toast.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const record = async () => {
    setError("");
    try {
      await persist(recordCommittee(data, markdown, Date.now()));
      notify.success(t("panels.committeeRecorded"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      notify.error(t("common.toast.saveFailed"));
    }
  };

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
    if (!preRead) return;
    const body = markdown
      .split("\n")
      .map(line => {
        if (line.startsWith("# "))
          return `<h1>${escapeHtml(line.slice(2))}</h1>`;
        if (line.startsWith("## "))
          return `<h2>${escapeHtml(line.slice(3))}</h2>`;
        if (line.startsWith("|") && !line.startsWith("|-")) {
          const cells = line
            .split("|")
            .map(c => c.trim())
            .filter(Boolean);
          return `<p class="row">${cells.map(escapeHtml).join(" · ")}</p>`;
        }
        if (line.startsWith("|-")) return "";
        if (line.trim()) return `<p>${escapeHtml(line)}</p>`;
        return "";
      })
      .join("");
    const html = `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><title>${escapeHtml(L.preReadTitle)}</title>
<style>@page{margin:18mm}body{font-family:'Helvetica Neue',Arial,sans-serif;color:#222;font-size:12px;line-height:1.45;max-width:760px;margin:0 auto}h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin:16px 0 6px;color:#0c3b3c}p{margin:4px 0}.row{font-size:11px;border-bottom:1px solid #eee;padding:3px 0}</style></head><body>${body}</body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 400);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="size-5 text-primary" /> {t("panels.committeeTitle")}
        </CardTitle>
        <CardDescription>{t("panels.committeeIntro")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!planData && (
          <p className="text-sm text-warning">
            {t("panels.committeeNeedPlan")}
          </p>
        )}
        {planData && preRead && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={overdue ? "destructive" : "secondary"}>
                <CalendarClock className="mr-1 size-3" />
                {t("panels.committeeNext")}:{" "}
                {nextAt ? formatDate(nextAt) : t("panels.committeeNone")}
              </Badge>
              {overdue && (
                <span className="flex items-center gap-1 text-sm text-destructive">
                  <AlertTriangle className="size-4" />
                  {t("panels.committeeOverdue")}
                </span>
              )}
              {open.length > 0 && (
                <Badge variant="outline">
                  {t("panels.committeeOpenDecisions", {
                    count: formatNumber(open.length),
                  })}
                </Badge>
              )}
              <label className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">
                  {t("panels.committeeNext")}
                </span>
                <Input
                  type="date"
                  className="h-9 w-auto"
                  value={
                    nextAt ? new Date(nextAt).toISOString().slice(0, 10) : ""
                  }
                  onChange={e => {
                    const at = e.target.value
                      ? new Date(`${e.target.value}T09:00:00`).getTime()
                      : undefined;
                    patch({ nextCommitteeAt: at });
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                className="gap-2"
                disabled={busy}
                onClick={() => void generate()}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {busy
                  ? t("panels.committeeSummaryGenerating")
                  : data.summary
                    ? t("panels.committeeSummaryRegenerate")
                    : t("panels.committeeSummary")}
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => void record()}
              >
                <Check className="size-4" /> {t("panels.committeeRecord")}
              </Button>
            </div>
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            {data.summary && (
              <div className="space-y-2">
                <Label>{L.summary}</Label>
                <Textarea
                  rows={4}
                  value={data.summary}
                  onChange={e => patch({ summary: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>{t("panels.committeePreRead")}</Label>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed">
                {markdown}
              </pre>
            </div>

            <div className="space-y-2">
              <Label>{t("panels.committeeAgenda")}</Label>
              <Textarea
                rows={5}
                value={(data.agenda.length > 0
                  ? data.agenda
                  : defaultAgenda(preRead, language)
                ).join("\n")}
                onChange={e =>
                  patch({
                    agenda: e.target.value
                      .split("\n")
                      .map(s => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>

            <div className="space-y-3">
              <Label>{t("panels.committeeDecisions")}</Label>
              {data.decisions.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("panels.committeeNoDecisions")}
                </p>
              )}
              {data.decisions.map(decision => (
                <div
                  key={decision.id}
                  className="space-y-2 rounded-lg border p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={STATUS_STYLE[decision.status]}>
                      {L.statuses[decision.status]}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(decision.createdAt)}
                    </span>
                  </div>
                  <Input
                    value={decision.text}
                    onChange={e =>
                      patchDecision(decision.id, { text: e.target.value })
                    }
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">{L.owner}</span>
                      <Input
                        value={decision.owner}
                        onChange={e =>
                          patchDecision(decision.id, {
                            owner: e.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">{L.date}</span>
                      <Input
                        type="date"
                        value={
                          /^\d{4}-\d{2}-\d{2}$/.test(decision.date)
                            ? decision.date
                            : ""
                        }
                        onChange={e =>
                          patchDecision(decision.id, {
                            date: e.target.value || "___",
                          })
                        }
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">{L.status}</span>
                      <select
                        className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                        value={decision.status}
                        onChange={e =>
                          patchDecision(decision.id, {
                            status: e.target.value as DecisionStatus,
                          })
                        }
                      >
                        {(Object.keys(L.statuses) as DecisionStatus[]).map(
                          status => (
                            <option key={status} value={status}>
                              {L.statuses[status]}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-64 flex-1"
                  placeholder={t("panels.committeeDecisionPlaceholder")}
                  value={newDecision}
                  onChange={e => setNewDecision(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") void submitDecision();
                  }}
                />
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => void submitDecision()}
                >
                  <Plus className="size-4" /> {t("panels.committeeAddDecision")}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t("panels.committeeHistory")}</Label>
              {data.history.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("panels.committeeNoHistory")}
                </p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.history.map(record => (
                    <li
                      key={record.id}
                      className="flex flex-wrap items-center gap-2 rounded-lg border p-2"
                    >
                      <span className="font-medium">
                        {formatDate(record.at)}
                      </span>
                      <Badge variant="secondary">
                        {t("panels.committeeOpenDecisions", {
                          count: formatNumber(
                            record.decisions.filter(d => d.status === "open")
                              .length,
                          ),
                        })}
                      </Badge>
                      <span className="truncate text-xs text-muted-foreground">
                        {record.agenda.join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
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
              <Button variant="outline" className="gap-2" onClick={copy}>
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <ClipboardCopy className="size-4" />
                )}
                {copied ? t("panels.copiedCheck") : t("panels.committeeCopy")}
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
