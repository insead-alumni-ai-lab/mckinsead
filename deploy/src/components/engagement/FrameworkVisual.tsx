import { AlertTriangle } from "lucide-react";
import { useLanguage } from "@/i18n";
import {
  bcgPoint,
  porterBarPercent,
  type Visual,
  visualFootnotes,
} from "./chartData";

/**
 * Inline framework visuals (sprint 9): the same chartData specs that
 * feed the PPTX appendix, rendered in the web workspace with plain
 * divs/SVG. Only real structured data is charted; estimates are
 * labelled, citations footnoted — identical rules to the export.
 */
export function FrameworkVisual({ visual }: { visual: Visual | null }) {
  const { t, formatNumber } = useLanguage();
  if (!visual) return null;
  const title =
    visual.title === "Portfolio: growth vs relative share (BCG)"
      ? t("engagement.visual.titleBcg")
      : visual.title === "Competitive forces squeeze margins (Porter)"
        ? t("engagement.visual.titlePorter")
        : visual.title ===
            "Where we stand: strengths, weaknesses, opportunities, threats"
          ? t("engagement.visual.titleSwot")
          : visual.title === "Value chain: where cost and differentiation sit"
            ? t("engagement.visual.titleValueChain")
            : visual.title === "Hypotheses we are testing"
              ? t("engagement.visual.titleHypotheses")
              : visual.title;
  const quadrantLabel = (label: string) =>
    label === "Strengths"
      ? t("engagement.framework.strengths")
      : label === "Weaknesses"
        ? t("engagement.framework.weaknesses")
        : label === "Opportunities"
          ? t("engagement.framework.opportunities")
          : label === "Threats"
            ? t("engagement.framework.threats")
            : label;
  const forceLabel = (name: string) =>
    name === "Competitive Rivalry"
      ? t("engagement.framework.forceRivalry")
      : name === "Threat of New Entrants"
        ? t("engagement.framework.forceNewEntrants")
        : name === "Bargaining Power of Buyers"
          ? t("engagement.framework.forceBuyers")
          : name === "Bargaining Power of Suppliers"
            ? t("engagement.framework.forceSuppliers")
            : name === "Threat of Substitutes"
              ? t("engagement.framework.forceSubstitutes")
              : name;
  const bcgQuadrantLabel = (quadrant: string) =>
    quadrant === "star"
      ? t("engagement.framework.bcgStar")
      : quadrant === "cash-cow"
        ? t("engagement.framework.bcgCashCow")
        : quadrant === "question-mark"
          ? t("engagement.framework.bcgQuestionMark")
          : quadrant === "dog"
            ? t("engagement.framework.bcgDog")
            : quadrant;
  const footnotes = visualFootnotes(visual);
  return (
    <figure className="rounded-lg border bg-muted/30 p-4 space-y-3">
      <figcaption className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {title}
        {visual.estimated && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3" />{" "}
            {t("engagement.visual.includesEstimates")}
          </span>
        )}
      </figcaption>
      {visual.kind === "bcg" && (
        <div>
          <div className="relative h-56 rounded-md border bg-background">
            <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
            <div className="absolute left-0 top-1/2 h-px w-full bg-border" />
            <span className="absolute right-2 top-1 text-xs text-muted-foreground">
              {t("engagement.visual.stars")}
            </span>
            <span className="absolute left-2 top-1 text-xs text-muted-foreground">
              {t("engagement.visual.questionMarks")}
            </span>
            <span className="absolute right-2 bottom-1 text-xs text-muted-foreground">
              {t("engagement.visual.cashCows")}
            </span>
            <span className="absolute left-2 bottom-1 text-xs text-muted-foreground">
              {t("engagement.visual.dogs")}
            </span>
            {visual.bubbles.map(bubble => {
              const point = bcgPoint(bubble, visual.bubbles);
              const size = Math.max(
                14,
                Math.min(44, 14 + Math.sqrt(Math.max(0, bubble.revenue)) * 6),
              );
              return (
                <div
                  key={bubble.name}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  title={t("engagement.visual.bubbleTitle", {
                    name: bubble.name,
                    growth: formatNumber(bubble.growth),
                    share: formatNumber(bubble.share),
                    quadrant: bubble.quadrant
                      ? ` (${bcgQuadrantLabel(bubble.quadrant)})`
                      : "",
                  })}
                >
                  <div
                    className="rounded-full bg-primary/70 border border-primary"
                    style={{ width: size, height: size }}
                  />
                  <span className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap text-xs font-medium">
                    {bubble.name}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("engagement.visual.bubbleCaption")}
          </p>
        </div>
      )}
      {visual.kind === "porter" && (
        <ul className="space-y-2">
          {visual.forces.map(force => (
            <li key={force.name} className="text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{forceLabel(force.name)}</span>
                <span className="text-xs text-muted-foreground">
                  {force.intensity}/5
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${
                    force.intensity >= 4
                      ? "bg-red-500"
                      : force.intensity >= 3
                        ? "bg-orange-500"
                        : "bg-green-500"
                  }`}
                  style={{ width: `${porterBarPercent(force.intensity)}%` }}
                />
              </div>
              {force.notes && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {force.notes}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {visual.kind === "swot" && (
        <div className="grid grid-cols-2 gap-2">
          {visual.quadrants.map(quadrant => (
            <div
              key={quadrant.label}
              className="rounded-md border bg-background p-3"
            >
              <h4 className="text-xs font-semibold mb-1.5">
                {quadrantLabel(quadrant.label)}
              </h4>
              <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                {quadrant.items.slice(0, 5).map(item => (
                  <li key={item}>{item}</li>
                ))}
                {quadrant.items.length === 0 && (
                  <li>{t("engagement.visual.nothingYet")}</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
      {visual.kind === "valueChain" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-stretch gap-1.5">
            {visual.activities.map(activity => (
              <div
                key={activity.activity}
                className="flex-1 min-w-[110px] rounded-md border bg-background p-2.5 text-center"
              >
                <p className="text-xs font-semibold">{activity.activity}</p>
                {activity.cost !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    {t("engagement.visual.percentOfCost", {
                      value: formatNumber(activity.cost),
                    })}
                  </p>
                )}
                {activity.diff && (
                  <p className="mt-1 text-xs">{activity.diff}</p>
                )}
              </div>
            ))}
          </div>
          {visual.support.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t("engagement.visual.supportActivities", {
                items: visual.support.join(" · "),
              })}
            </p>
          )}
        </div>
      )}
      {visual.kind === "hypothesisTree" && (
        <ul className="space-y-2 text-sm">
          {visual.roots.map(root => (
            <li key={root.text}>
              <p className="font-medium">{root.text}</p>
              {root.children.length > 0 && (
                <ul className="mt-1 space-y-1 border-l pl-4 text-muted-foreground">
                  {root.children.map(child => (
                    <li key={child}>{child}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {footnotes.length > 0 && (
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {footnotes.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}
