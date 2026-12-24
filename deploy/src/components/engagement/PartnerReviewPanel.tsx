import { useAction, useMutation } from "convex/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  XCircle,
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
  fingerprintUpstream,
  isReviewStale,
  type PartnerReview,
  parsePartnerReview,
  parsePartnerReviewData,
  REVIEW_LABELS,
  type ReviewFix,
} from "../../../convex/partnerReview";
import { parseProblemData } from "../../../convex/problem";
import type { EngagementData } from "./types";

const lines = (items: string[]) => items.join("\n");
const unlines = (text: string) =>
  text
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);

const VERDICT_STYLE = {
  ready: "border border-success/40 bg-success/5 text-success",
  ready_with_fixes: "border border-warning/40 bg-warning/5 text-warning",
  not_ready: "border border-destructive/40 bg-destructive/5 text-destructive",
} as const;

const IMPACT_STYLE = {
  high: "bg-destructive/10 text-destructive",
  medium: "bg-warning/10 text-warning",
  low: "bg-muted text-muted-foreground",
} as const;

/**
 * Partner review / red team (sprint 14): verdict, fragile
 * assumptions, blind spots, board questions, evidence gaps, kill
 * criteria and concrete fixes to apply or dismiss with a reason.
 * Lives above the memo in Export; viewer/commenter fieldset
 * disabling in EngagementPage makes it read-only for them.
 */
export function PartnerReviewPanel({
  engagement,
  engagementId,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
}) {
  // Interface chrome follows the UI language; review content labels
  // (L.*) keep the engagement content language.
  const { t } = useLanguage();
  const generateReview = useAction(api.partnerReviewAi.generatePartnerReview);
  const saveStageData = useMutation(api.engagements.saveStageData);
  const stored = parsePartnerReviewData(engagement.reviewData);
  const problemLanguage =
    parseProblemData(engagement.problemData)?.reformulation.language ?? "en";
  const [review, setReview] = useState<PartnerReview | null>(
    stored?.review ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [dismissDrafts, setDismissDrafts] = useState<Record<string, string>>(
    {},
  );

  const generatedAt = stored?.generatedAt ?? 0;
  useEffect(() => {
    if (stored?.review) setReview(stored.review);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generatedAt]);

  const language = review?.language ?? problemLanguage;
  const L = REVIEW_LABELS[language];
  const hasRecommendation = Boolean(
    engagement.synthesisData || engagement.communicationData,
  );
  const stale = isReviewStale(stored, fingerprintUpstream(engagement));

  const generate = async () => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await generateReview({ engagementId });
      if (!result.success || !result.review) {
        setError(result.error ?? t("panels.reviewFailed"));
        notify.error(t("common.toast.generateFailed"));
      } else {
        setReview(result.review as PartnerReview);
        notify.success(t("common.toast.generated"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const persist = async (next: PartnerReview) => {
    const validated = parsePartnerReview(next, language);
    await saveStageData({
      id: engagementId,
      reviewData: JSON.stringify({
        review: validated,
        generatedAt: stored?.generatedAt ?? Date.now(),
        editedAt: Date.now(),
        basedOn: stored?.basedOn ?? fingerprintUpstream(engagement),
      }),
    });
    setReview(validated);
    setSaved(true);
  };

  const save = async () => {
    if (!review) return;
    setError("");
    try {
      await persist(review);
      notify.success(t("common.toast.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      notify.error(t("common.toast.saveFailed"));
    }
  };

  const patch = (partial: Partial<PartnerReview>) => {
    setReview(prev => (prev ? { ...prev, ...partial } : prev));
    setSaved(false);
  };

  const updateFix = async (fix: ReviewFix, partial: Partial<ReviewFix>) => {
    if (!review) return;
    const next = {
      ...review,
      fixes: review.fixes.map(f =>
        f.id === fix.id ? { ...f, ...partial } : f,
      ),
    };
    setReview(next);
    setError("");
    try {
      await persist(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const VerdictIcon =
    review?.verdict === "ready"
      ? CheckCircle2
      : review?.verdict === "not_ready"
        ? XCircle
        : AlertTriangle;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="size-5 text-primary" />{" "}
          {t("panels.reviewTitle")}
        </CardTitle>
        <CardDescription>{t("panels.reviewIntro")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasRecommendation && !review && (
          <p className="text-sm text-warning">{t("panels.reviewNeedWork")}</p>
        )}
        {review && stale && (
          <p className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-warning">
            <AlertTriangle className="size-4 shrink-0" />{" "}
            {t("panels.reviewStale")}
          </p>
        )}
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
            ? t("panels.reviewGenerating")
            : review
              ? t("panels.reviewRegenerate")
              : t("panels.reviewGenerate")}
        </Button>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {review && (
          <div className="space-y-5">
            <div
              className={`rounded-lg border p-3 ${VERDICT_STYLE[review.verdict]}`}
            >
              <p className="flex items-center gap-2 font-semibold">
                <VerdictIcon className="size-5" />
                {L.verdict} : {L.verdicts[review.verdict]}
              </p>
              <p className="mt-1 text-sm">{review.rationale}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("panels.reviewEditHint")}
            </p>

            <div className="space-y-2">
              <Label>{L.fragileAssumptions}</Label>
              <ul className="space-y-2">
                {review.fragileAssumptions.map((item, i) => (
                  <li key={i} className="rounded-lg border p-3 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge className={IMPACT_STYLE[item.impact]}>
                        {L.impact[item.impact]}
                      </Badge>
                      <span className="font-medium">
                        {item.assumption}
                        {item.citation ? ` ${item.citation}` : ""}
                      </span>
                    </span>
                    {item.whyFragile && (
                      <span className="mt-1 block text-muted-foreground">
                        {item.whyFragile}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {(
              [
                ["blindSpots", L.blindSpots],
                ["evidenceGaps", L.evidenceGaps],
                ["killCriteria", L.killCriteria],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <Textarea
                  rows={3}
                  value={lines(review[key])}
                  onChange={e => patch({ [key]: unlines(e.target.value) })}
                />
              </div>
            ))}

            <div className="space-y-2">
              <Label>{L.boardQuestions}</Label>
              <ul className="space-y-2">
                {review.boardQuestions.map((item, i) => (
                  <li key={i} className="rounded-lg border p-3 text-sm">
                    <p className="font-medium">{item.question}</p>
                    <p className="mt-1 text-muted-foreground">
                      <span className="font-medium">{L.suggestedAnswer} :</span>{" "}
                      {item.suggestedAnswer}
                      {item.citation ? ` ${item.citation}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <Label>{L.fixes}</Label>
              <ul className="space-y-2">
                {review.fixes.map(fix => (
                  <li key={fix.id} className="rounded-lg border p-3 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">
                        {L.fixTargets[fix.target]}
                      </Badge>
                      <span
                        className={
                          fix.status !== "open"
                            ? "text-muted-foreground line-through"
                            : "font-medium"
                        }
                      >
                        {fix.text}
                      </span>
                    </span>
                    {fix.status === "applied" && (
                      <span className="mt-1 block text-success">
                        {L.applied}
                      </span>
                    )}
                    {fix.status === "dismissed" && (
                      <span className="mt-1 block text-muted-foreground">
                        {L.dismissed}
                        {fix.dismissReason ? ` — ${fix.dismissReason}` : ""}
                      </span>
                    )}
                    <span className="mt-2 flex flex-wrap items-center gap-2">
                      {fix.status === "open" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void updateFix(fix, { status: "applied" })
                            }
                          >
                            {L.markApplied}
                          </Button>
                          <Input
                            className="max-w-xs"
                            placeholder={L.dismissReasonPlaceholder}
                            value={dismissDrafts[fix.id] ?? ""}
                            onChange={e =>
                              setDismissDrafts(prev => ({
                                ...prev,
                                [fix.id]: e.target.value,
                              }))
                            }
                          />
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void updateFix(fix, {
                                status: "dismissed",
                                dismissReason:
                                  dismissDrafts[fix.id]?.trim() || undefined,
                              })
                            }
                          >
                            {L.dismiss}
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void updateFix(fix, {
                              status: "open",
                              dismissReason: undefined,
                            })
                          }
                        >
                          {L.reopen}
                        </Button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <Button
              variant="outline"
              className="gap-2"
              onClick={() => void save()}
            >
              {saved ? <Check className="size-4" /> : null}
              {saved ? t("panels.savedCheck") : t("panels.saveChanges")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
