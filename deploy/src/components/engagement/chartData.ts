/**
 * Pure mapping from framework JSON to PPTX visual specs (sprint 5).
 * Only real structured data is charted; nothing is invented here.
 * `estimated` is set when sprint-4 data flags figures as estimates,
 * so the slide can label them on-slide.
 */

export interface Citation {
  claim: string;
  source: string;
  snippet?: string;
}

export type Visual =
  | {
      kind: "bcg";
      title: string;
      estimated: boolean;
      citations: Citation[];
      estimates: string[];
      bubbles: Array<{
        name: string;
        growth: number;
        share: number;
        revenue: number;
        quadrant: string;
      }>;
    }
  | {
      kind: "porter";
      title: string;
      estimated: boolean;
      citations: Citation[];
      estimates: string[];
      forces: Array<{ name: string; intensity: number; notes: string }>;
    }
  | {
      kind: "swot";
      title: string;
      estimated: boolean;
      citations: Citation[];
      estimates: string[];
      quadrants: Array<{ label: string; items: string[] }>;
    }
  | {
      kind: "valueChain";
      title: string;
      estimated: boolean;
      citations: Citation[];
      estimates: string[];
      activities: Array<{ activity: string; cost?: number; diff: string }>;
      support: string[];
    }
  | {
      kind: "hypothesisTree";
      title: string;
      estimated: boolean;
      citations: Citation[];
      estimates: string[];
      roots: Array<{ text: string; children: string[] }>;
    };

function parse(data: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(data);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function citationsOf(d: Record<string, unknown>): Citation[] {
  if (!Array.isArray(d.citations)) return [];
  return d.citations
    .filter(
      (c): c is Citation =>
        !!c &&
        typeof c === "object" &&
        typeof (c as Citation).claim === "string" &&
        typeof (c as Citation).source === "string",
    )
    .map(c => ({
      claim: c.claim,
      source: c.source,
      snippet: typeof c.snippet === "string" ? c.snippet : undefined,
    }));
}

function estimatesOf(d: Record<string, unknown>): string[] {
  return Array.isArray(d.estimates)
    ? d.estimates.filter(
        (e): e is string => typeof e === "string" && !!e.trim(),
      )
    : [];
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function strings(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((s): s is string => typeof s === "string" && !!s.trim())
    : [];
}

export function buildVisuals(
  frameworkDataList: Array<{ framework: string; data: string; status: string }>,
  hypothesisData?: string | null,
): Visual[] {
  const visuals: Visual[] = [];

  for (const fw of frameworkDataList) {
    if (fw.status !== "done" || !fw.data || fw.data === "{}") continue;
    const d = parse(fw.data);
    if (!d) continue;
    const citations = citationsOf(d);
    const estimates = estimatesOf(d);
    const estimated = estimates.length > 0;

    if (fw.framework === "bcg" && Array.isArray(d.products)) {
      const bubbles = d.products
        .map(p => {
          const o = p as Record<string, unknown>;
          const growth = num(o.growth);
          const share = num(o.share);
          if (typeof o.name !== "string" || growth === null || share === null)
            return null;
          return {
            name: o.name,
            growth,
            share,
            revenue: num(o.revenue) ?? 0,
            quadrant: typeof o.quadrant === "string" ? o.quadrant : "",
          };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null);
      if (bubbles.length > 0) {
        visuals.push({
          kind: "bcg",
          title: "Portfolio: growth vs relative share (BCG)",
          estimated,
          citations,
          estimates,
          bubbles,
        });
      }
    } else if (fw.framework === "porter5" && Array.isArray(d.forces)) {
      const forces = d.forces
        .map(f => {
          const o = f as Record<string, unknown>;
          const intensity = num(o.intensity);
          if (typeof o.name !== "string" || intensity === null) return null;
          return {
            name: o.name,
            intensity: Math.max(1, Math.min(5, intensity)),
            notes: typeof o.notes === "string" ? o.notes : "",
          };
        })
        .filter((f): f is NonNullable<typeof f> => f !== null);
      if (forces.length > 0) {
        visuals.push({
          kind: "porter",
          title: "Competitive forces squeeze margins (Porter)",
          estimated,
          citations,
          estimates,
          forces,
        });
      }
    } else if (fw.framework === "swot") {
      const quadrants = (
        [
          ["Strengths", d.strengths],
          ["Weaknesses", d.weaknesses],
          ["Opportunities", d.opportunities],
          ["Threats", d.threats],
        ] as Array<[string, unknown]>
      ).map(([label, items]) => ({ label, items: strings(items) }));
      if (quadrants.some(q => q.items.length > 0)) {
        visuals.push({
          kind: "swot",
          title:
            "Where we stand: strengths, weaknesses, opportunities, threats",
          estimated,
          citations,
          estimates,
          quadrants,
        });
      }
    } else if (fw.framework === "value_chain" && Array.isArray(d.primary)) {
      const activities = d.primary
        .map(a => {
          const o = a as Record<string, unknown>;
          if (typeof o.activity !== "string") return null;
          return {
            activity: o.activity,
            cost: num(o.cost) ?? undefined,
            diff: typeof o.diff === "string" ? o.diff : "",
          };
        })
        .filter((a): a is NonNullable<typeof a> => a !== null);
      if (activities.length > 0) {
        visuals.push({
          kind: "valueChain",
          title: "Value chain: where cost and differentiation sit",
          estimated,
          citations,
          estimates,
          activities,
          support: strings(d.support),
        });
      }
    }
  }

  if (hypothesisData) {
    try {
      const parsed: unknown = JSON.parse(hypothesisData);
      if (Array.isArray(parsed)) {
        const roots = parsed
          .map(h => {
            const o = h as Record<string, unknown>;
            if (typeof o.text !== "string" || !o.text.trim()) return null;
            const children = Array.isArray(o.children)
              ? o.children
                  .map(c =>
                    c &&
                    typeof c === "object" &&
                    typeof (c as Record<string, unknown>).text === "string"
                      ? ((c as Record<string, unknown>).text as string)
                      : "",
                  )
                  .filter(Boolean)
              : [];
            return { text: o.text, children };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);
        if (roots.length > 0) {
          visuals.push({
            kind: "hypothesisTree",
            title: "Hypotheses we are testing",
            estimated: false,
            citations: [],
            estimates: [],
            roots,
          });
        }
      }
    } catch {
      // legacy/invalid hypothesis data: skip visual, export still works
    }
  }

  return visuals;
}

/** Footnote lines for a visual slide: citations first, estimates labelled. */
export function visualFootnotes(v: Visual): string[] {
  const lines = v.citations.map(c => `Source: ${c.source} — ${c.claim}`);
  if (v.estimates.length > 0) {
    lines.push(`Estimates (no source attached): ${v.estimates.join("; ")}`);
  } else if (v.estimated) {
    lines.push("Figures include estimates — no source attached.");
  }
  return lines;
}

/** Single-framework visual for the web workspace (sprint 9 inline visuals). */
export function visualForFramework(
  framework: string,
  data?: string | null,
  status?: string,
): Visual | null {
  if (!data) return null;
  const visuals = buildVisuals([{ framework, data, status: status ?? "done" }]);
  return visuals[0] ?? null;
}

/** Hypothesis-tree visual for the web workspace. */
export function visualForHypotheses(
  hypothesisData?: string | null,
): Visual | null {
  return buildVisuals([], hypothesisData)[0] ?? null;
}

const clampPct = (n: number) => Math.max(2, Math.min(98, n));

/**
 * BCG bubble position as percentages. Growth axis is scaled to the
 * largest bubble (min 20%) so points spread without inventing a scale;
 * share axis likewise (min 40%). Pure and unit-tested.
 */
export function bcgPoint(
  bubble: { growth: number; share: number },
  bubbles: Array<{ growth: number; share: number }>,
): { x: number; y: number } {
  const maxGrowth = Math.max(20, ...bubbles.map(b => b.growth));
  const maxShare = Math.max(40, ...bubbles.map(b => b.share));
  return {
    x: clampPct((bubble.share / maxShare) * 100),
    y: clampPct(100 - (bubble.growth / maxGrowth) * 100),
  };
}

/** Porter intensity (1–5) as a bar width percentage. */
export function porterBarPercent(intensity: number): number {
  return Math.max(0, Math.min(100, (intensity / 5) * 100));
}

/** Whether autopilot research defaults on: only when Tavily is configured. */
export function researchDefaultOn(configured?: boolean | null): boolean {
  return configured === true;
}
