import { useAction, useMutation } from "convex/react";
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  ClipboardCopy,
  Loader2,
  Printer,
  Sparkles,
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
import {
  type ActionPlan,
  type ActionPlanData,
  addCheckIn,
  fingerprintPlan,
  type InitiativeStatus,
  isPlanStale,
  latestCheckIn,
  PLAN_LABELS,
  type PlanCheckIn,
  type PlanInitiative,
  type PlanLevel,
  parseActionPlan,
  parseActionPlanData,
  planProgress,
  renderPlanMarkdown,
} from "../../../convex/actionPlan";
import { parseProblemData } from "../../../convex/problem";
import type { EngagementData } from "./types";

const lines = (items: string[]) => items.join("\n");
const unlines = (text: string) =>
  text
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const STATUS_STYLE: Record<InitiativeStatus, string> = {
  not_started: "bg-muted text-muted-foreground",
  in_progress: "bg-info/10 text-info",
  done: "bg-success/10 text-success",
  blocked: "bg-destructive/10 text-destructive",
};

/**
 * 90-day action plan + KPI tracking (sprint 15): prioritised
 * initiatives, 30/60/90 milestones, one KPI per initiative,
 * status, and weekly check-ins. Lives after the memo in Export;
 * viewer/commenter fieldset disabling makes it read-only for them.
 */
export function ActionPlanPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
}) {
  // Interface chrome follows the UI language; plan content labels
  // (L.*) and the exported document keep the engagement content language.
  const { t, formatDate, formatNumber } = useLanguage();
  const generatePlan = useAction(api.actionPlanAi.generateActionPlan);
  const saveStageData = useMutation(api.engagements.saveStageData);
  const stored = parseActionPlanData(engagement.planData);
  const problemLanguage =
    parseProblemData(engagement.problemData)?.reformulation.language ?? "en";
  const [plan, setPlan] = useState<ActionPlan | null>(stored?.plan ?? null);
  const [checkIns, setCheckIns] = useState<PlanCheckIn[]>(
    stored?.checkIns ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<string, { value: string; note: string }>
  >({});

  const generatedAt = stored?.generatedAt ?? 0;
  useEffect(() => {
    if (stored?.plan) {
      setPlan(stored.plan);
      setCheckIns(stored.checkIns);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatedAt]);

  const language = plan?.language ?? problemLanguage;
  const L = PLAN_LABELS[language];
  const hasRecommendation = Boolean(
    engagement.synthesisData ||
      engagement.communicationData ||
      engagement.memoData,
  );
  const stale = isPlanStale(stored, fingerprintPlan(engagement));
  const progress = plan ? planProgress(plan) : null;

  const persist = async (nextPlan: ActionPlan, nextCheckIns: PlanCheckIn[]) => {
    const validated = parseActionPlan(nextPlan, language);
    const data: ActionPlanData = {
      plan: validated,
      generatedAt: stored?.generatedAt ?? Date.now(),
      editedAt: Date.now(),
      basedOn: stored?.basedOn ?? fingerprintPlan(engagement),
      checkIns: nextCheckIns,
    };
    await saveStageData({
      id: engagementId,
      planData: JSON.stringify(data),
    });
    setPlan(validated);
    setCheckIns(nextCheckIns);
    setSaved(true);
  };

  const generate = async () => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await generatePlan({ engagementId });
      if (!result.success || !result.plan) {
        setError(result.error ?? t("panels.planFailed"));
        notify.error(t("common.toast.generateFailed"));
      } else {
        setPlan(result.plan as ActionPlan);
        notify.success(t("common.toast.generated"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!plan) return;
    setError("");
    try {
      await persist(plan, checkIns);
      notify.success(t("common.toast.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      notify.error(t("common.toast.saveFailed"));
    }
  };

  const patchPlan = (partial: Partial<ActionPlan>) => {
    setPlan(prev => (prev ? { ...prev, ...partial } : prev));
    setSaved(false);
  };

  const patchInitiative = (id: string, partial: Partial<PlanInitiative>) => {
    setPlan(prev =>
      prev
        ? {
            ...prev,
            initiatives: prev.initiatives.map(i =>
              i.id === id ? { ...i, ...partial } : i,
            ),
          }
        : prev,
    );
    setSaved(false);
  };

  const submitCheckIn = async (initiative: PlanInitiative) => {
    if (!plan) return;
    const draft = drafts[initiative.id] ?? { value: "", note: "" };
    setError("");
    try {
      const nextCheckIns = addCheckIn(
        checkIns,
        {
          initiativeId: initiative.id,
          kpiValue: draft.value,
          note: draft.note,
        },
        Date.now(),
      );
      // A first check-in means the initiative has started.
      const nextPlan =
        initiative.status === "not_started"
          ? {
              ...plan,
              initiatives: plan.initiatives.map(i =>
                i.id === initiative.id
                  ? { ...i, status: "in_progress" as InitiativeStatus }
                  : i,
              ),
            }
          : plan;
      await persist(nextPlan, nextCheckIns);
      notify.success(t("common.toast.checkInSaved"));
      setDrafts(prev => ({
        ...prev,
        [initiative.id]: { value: "", note: "" },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const markdown =
    plan && stored
      ? renderPlanMarkdown({ ...stored, plan, checkIns }, engagement.company)
      : plan
        ? renderPlanMarkdown(
            {
              plan,
              generatedAt: Date.now(),
              basedOn: "",
              checkIns,
            },
            engagement.company,
          )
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
    if (!plan) return;
    const initiativeHtml = plan.initiatives
      .map(initiative => {
        const history = checkIns.filter(c => c.initiativeId === initiative.id);
        return `<h3>${escapeHtml(initiative.title)}${initiative.citation ? ` ${escapeHtml(initiative.citation)}` : ""}</h3>
<p class="meta">${escapeHtml(L.status)}: ${escapeHtml(L.statuses[initiative.status])} · ${escapeHtml(L.owner)}: ${escapeHtml(initiative.owner)} · ${escapeHtml(L.impact)}: ${escapeHtml(L.levels[initiative.impact])} · ${escapeHtml(L.effort)}: ${escapeHtml(L.levels[initiative.effort])}</p>
${initiative.why ? `<p>${escapeHtml(initiative.why)}</p>` : ""}
<ul>${initiative.milestones.map(m => `<li>${m.done ? "☑" : "☐"} ${escapeHtml(L.milestone)} ${m.horizon} ${escapeHtml(L.days)}: ${escapeHtml(m.text)}</li>`).join("")}</ul>
<p><strong>${escapeHtml(L.kpi)}:</strong> ${escapeHtml(initiative.kpi.metric)} — ${escapeHtml(L.kpiBaseline)}: ${escapeHtml(initiative.kpi.baseline)} → ${escapeHtml(L.kpiTarget)}: ${escapeHtml(initiative.kpi.target)} (${escapeHtml(initiative.kpi.cadence)})</p>
${history.length ? `<ul>${history.map(c => `<li>${escapeHtml(new Date(c.at).toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB"))}: ${escapeHtml(c.kpiValue)}${c.note ? ` — ${escapeHtml(c.note)}` : ""}</li>`).join("")}</ul>` : ""}`;
      })
      .join("");
    const html = `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><title>${escapeHtml(L.title)}</title>
<style>@page{margin:18mm}body{font-family:'Helvetica Neue',Arial,sans-serif;color:#222;font-size:12px;line-height:1.45;max-width:760px;margin:0 auto}h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin:16px 0 6px;color:#0c3b3c}h3{font-size:13px;margin:14px 0 4px}p{margin:4px 0}ul{margin:4px 0;padding-left:18px}.meta{color:#666;font-size:11px}</style></head><body>
<h1>${escapeHtml(L.title)}</h1>
<p class="meta">${escapeHtml(engagement.company)} · ${escapeHtml(new Date().toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB"))}</p>
<h2>${escapeHtml(L.objective)}</h2><p>${escapeHtml(plan.objective)}</p>
<h2>${escapeHtml(L.firstWeek)}</h2><ul>${plan.firstWeek.map(a => `<li>☐ ${escapeHtml(a)}</li>`).join("")}</ul>
<h2>${escapeHtml(L.initiatives)}</h2>${initiativeHtml}
</body></html>`;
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
          <CalendarCheck className="size-5 text-primary" />{" "}
          {t("panels.planTitle")}
        </CardTitle>
        <CardDescription>{t("panels.planIntro")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasRecommendation && !plan && (
          <p className="text-sm text-warning">{t("panels.planNeedWork")}</p>
        )}
        {plan && stale && (
          <p className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-warning">
            <AlertTriangle className="size-4 shrink-0" />{" "}
            {t("panels.planStale")}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="gap-2"
            disabled={busy || !hasRecommendation}
            onClick={() => void generate()}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            {busy
              ? t("panels.planGenerating")
              : plan
                ? t("panels.planRegenerate")
                : t("panels.planGenerate")}
          </Button>
          {progress && (
            <Badge variant="secondary">
              {t("panels.planProgress", {
                done: formatNumber(progress.milestonesDone),
                total: formatNumber(progress.milestonesTotal),
                initiativesDone: formatNumber(progress.initiativesDone),
                initiativesTotal: formatNumber(progress.initiativesTotal),
              })}
            </Badge>
          )}
        </div>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {plan && (
          <div className="space-y-5">
            <p className="text-xs text-muted-foreground">
              {t("panels.planEditHint")}
            </p>
            <div className="space-y-2">
              <Label>{L.objective}</Label>
              <Textarea
                rows={2}
                value={plan.objective}
                onChange={e => patchPlan({ objective: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{L.firstWeek}</Label>
              <Textarea
                rows={4}
                value={lines(plan.firstWeek)}
                onChange={e =>
                  patchPlan({ firstWeek: unlines(e.target.value) })
                }
              />
            </div>

            <div className="space-y-3">
              <Label>{L.initiatives}</Label>
              {plan.initiatives.map(initiative => {
                const history = checkIns.filter(
                  c => c.initiativeId === initiative.id,
                );
                const latest = latestCheckIn(checkIns, initiative.id);
                const draft = drafts[initiative.id] ?? {
                  value: "",
                  note: "",
                };
                return (
                  <div
                    key={initiative.id}
                    className="space-y-3 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={STATUS_STYLE[initiative.status]}>
                        {L.statuses[initiative.status]}
                      </Badge>
                      <Badge variant="outline">
                        {L.impact}: {L.levels[initiative.impact]} · {L.effort}:{" "}
                        {L.levels[initiative.effort]}
                      </Badge>
                      {initiative.citation && (
                        <Badge variant="outline">{initiative.citation}</Badge>
                      )}
                    </div>
                    <Input
                      className="font-medium"
                      value={initiative.title}
                      onChange={e =>
                        patchInitiative(initiative.id, {
                          title: e.target.value,
                        })
                      }
                    />
                    <Textarea
                      rows={2}
                      placeholder={L.why}
                      value={initiative.why}
                      onChange={e =>
                        patchInitiative(initiative.id, {
                          why: e.target.value,
                        })
                      }
                    />
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      <label className="space-y-1 text-xs">
                        <span className="text-muted-foreground">{L.owner}</span>
                        <Input
                          value={initiative.owner}
                          onChange={e =>
                            patchInitiative(initiative.id, {
                              owner: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-muted-foreground">
                          {L.status}
                        </span>
                        <select
                          className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                          value={initiative.status}
                          onChange={e =>
                            patchInitiative(initiative.id, {
                              status: e.target.value as InitiativeStatus,
                            })
                          }
                        >
                          {(Object.keys(L.statuses) as InitiativeStatus[]).map(
                            status => (
                              <option key={status} value={status}>
                                {L.statuses[status]}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      {(
                        [
                          ["impact", L.impact],
                          ["effort", L.effort],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="space-y-1 text-xs">
                          <span className="text-muted-foreground">{label}</span>
                          <select
                            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                            value={initiative[key]}
                            onChange={e =>
                              patchInitiative(initiative.id, {
                                [key]: e.target.value as PlanLevel,
                              })
                            }
                          >
                            {(Object.keys(L.levels) as PlanLevel[]).map(
                              level => (
                                <option key={level} value={level}>
                                  {L.levels[level]}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {initiative.milestones.map(milestone => (
                        <div
                          key={milestone.horizon}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="checkbox"
                            checked={milestone.done}
                            onChange={e =>
                              patchInitiative(initiative.id, {
                                milestones: initiative.milestones.map(m =>
                                  m.horizon === milestone.horizon
                                    ? { ...m, done: e.target.checked }
                                    : m,
                                ),
                              })
                            }
                          />
                          <Badge variant="secondary">
                            {milestone.horizon} {L.days}
                          </Badge>
                          <Input
                            value={milestone.text}
                            onChange={e =>
                              patchInitiative(initiative.id, {
                                milestones: initiative.milestones.map(m =>
                                  m.horizon === milestone.horizon
                                    ? { ...m, text: e.target.value }
                                    : m,
                                ),
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      {(
                        [
                          ["metric", L.kpiMetric],
                          ["baseline", L.kpiBaseline],
                          ["target", L.kpiTarget],
                          ["cadence", L.kpiCadence],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="space-y-1 text-xs">
                          <span className="text-muted-foreground">
                            {L.kpi} — {label}
                          </span>
                          <Input
                            value={initiative.kpi[key]}
                            onChange={e =>
                              patchInitiative(initiative.id, {
                                kpi: {
                                  ...initiative.kpi,
                                  [key]: e.target.value,
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid gap-2 md:grid-cols-2">
                      {(
                        [
                          ["dependencies", L.dependencies],
                          ["risks", L.risks],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="space-y-1 text-xs">
                          <span className="text-muted-foreground">{label}</span>
                          <Textarea
                            rows={2}
                            value={lines(initiative[key])}
                            onChange={e =>
                              patchInitiative(initiative.id, {
                                [key]: unlines(e.target.value),
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                      <p className="text-sm font-medium">
                        {L.checkIn}
                        {latest
                          ? ` · ${formatDate(latest.at)}: ${latest.kpiValue}`
                          : ""}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Input
                          className="max-w-xs"
                          placeholder={L.checkInValue}
                          value={draft.value}
                          onChange={e =>
                            setDrafts(prev => ({
                              ...prev,
                              [initiative.id]: {
                                ...draft,
                                value: e.target.value,
                              },
                            }))
                          }
                        />
                        <Input
                          className="min-w-48 flex-1"
                          placeholder={L.checkInNote}
                          value={draft.note}
                          onChange={e =>
                            setDrafts(prev => ({
                              ...prev,
                              [initiative.id]: {
                                ...draft,
                                note: e.target.value,
                              },
                            }))
                          }
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void submitCheckIn(initiative)}
                        >
                          {L.checkInAdd}
                        </Button>
                      </div>
                      {history.length > 0 ? (
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {history.map(entry => (
                            <li key={entry.id}>
                              {formatDate(entry.at)}: {entry.kpiValue}
                              {entry.note ? ` — ${entry.note}` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {L.noCheckIns}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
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
                {copied
                  ? t("panels.copiedCheck")
                  : t("panels.planCopyMarkdown")}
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
