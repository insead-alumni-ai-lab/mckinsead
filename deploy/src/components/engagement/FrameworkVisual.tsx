import { AlertTriangle } from "lucide-react";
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
  if (!visual) return null;
  const footnotes = visualFootnotes(visual);
  return (
    <figure className="rounded-lg border bg-muted/30 p-4 space-y-3">
      <figcaption className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {visual.title}
        {visual.estimated && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
            <AlertTriangle className="size-3" /> Includes estimates — no source
            attached
          </span>
        )}
      </figcaption>
      {visual.kind === "bcg" && (
        <div>
          <div className="relative h-56 rounded-md border bg-background">
            <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
            <div className="absolute left-0 top-1/2 h-px w-full bg-border" />
            <span className="absolute right-2 top-1 text-[10px] text-muted-foreground">
              Stars
            </span>
            <span className="absolute left-2 top-1 text-[10px] text-muted-foreground">
              Question marks
            </span>
            <span className="absolute right-2 bottom-1 text-[10px] text-muted-foreground">
              Cash cows
            </span>
            <span className="absolute left-2 bottom-1 text-[10px] text-muted-foreground">
              Dogs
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
                  title={`${bubble.name}: growth ${bubble.growth}%, share ${bubble.share}%${bubble.quadrant ? ` (${bubble.quadrant})` : ""}`}
                >
                  <div
                    className="rounded-full bg-primary/70 border border-primary"
                    style={{ width: size, height: size }}
                  />
                  <span className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap text-[11px] font-medium">
                    {bubble.name}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Bubble size = revenue. Right = higher relative share, up = faster
            growth.
          </p>
        </div>
      )}
      {visual.kind === "porter" && (
        <ul className="space-y-2">
          {visual.forces.map(force => (
            <li key={force.name} className="text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{force.name}</span>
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
              <h4 className="text-xs font-semibold mb-1.5">{quadrant.label}</h4>
              <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                {quadrant.items.slice(0, 5).map(item => (
                  <li key={item}>{item}</li>
                ))}
                {quadrant.items.length === 0 && <li>Nothing yet</li>}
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
                  <p className="text-[11px] text-muted-foreground">
                    {activity.cost}% of cost
                  </p>
                )}
                {activity.diff && (
                  <p className="mt-1 text-[11px]">{activity.diff}</p>
                )}
              </div>
            ))}
          </div>
          {visual.support.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Support activities: {visual.support.join(" · ")}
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
        <ul className="space-y-0.5 text-[11px] text-muted-foreground">
          {footnotes.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </figure>
  );
}
