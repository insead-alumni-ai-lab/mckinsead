/**
 * Deterministic deck critique linter (sprint 5).
 * No LLM: plain rules a founder can act on before exporting.
 * Warns, never hard-blocks — except an empty deck, which cannot export.
 */

export interface LintSlide {
  title: string;
  body: string;
  sources?: string[];
}

export type LintSeverity = "error" | "warning" | "info";

export interface LintIssue {
  severity: LintSeverity;
  rule: string;
  /** 0-based slide index, when the issue is slide-specific. */
  slideIndex?: number;
  message: string;
  fix: string;
}

const ACTION_VERBS = new Set([
  "accelerate",
  "add",
  "adopt",
  "allocate",
  "build",
  "capture",
  "choose",
  "close",
  "consolidate",
  "cut",
  "defend",
  "deliver",
  "double",
  "drive",
  "enter",
  "exit",
  "expand",
  "focus",
  "fund",
  "grow",
  "hire",
  "improve",
  "increase",
  "invest",
  "launch",
  "lead",
  "lower",
  "make",
  "move",
  "open",
  "partner",
  "pause",
  "prioritise",
  "prioritize",
  "protect",
  "raise",
  "reduce",
  "reposition",
  "scale",
  "secure",
  "sell",
  "shift",
  "should",
  "stop",
  "strengthen",
  "take",
  "target",
  "test",
  "win",
  "must",
  "will",
  "needs",
  "requires",
  "outperforms",
  "lags",
  "risks",
  "creates",
  "destroys",
  "depends",
  "drives",
  "limits",
  "enables",
  "threatens",
]);

const SO_WHAT_MARKERS = [
  "therefore",
  "so we",
  "so the",
  "should",
  "recommend",
  "decision",
  "next step",
  "implies",
  "means we",
  "means the",
  "risk",
  "opportunity",
  "priority",
  "act now",
  "invest",
  "stop",
  "start",
  "because",
];

const PLACEHOLDER = /^(tbd|todo|lorem|placeholder|xxx+|n\/a|\.+|-+)$/i;
const NUMBER = /\d+(?:[.,]\d+)?\s*(%|€|\$|£|m\b|bn\b|k\b|x\b)?/i;

function firstWord(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/^[^a-z]+/, "")
      .split(/\s+/)[0] ?? ""
  );
}

export function lintDeck(slides: LintSlide[]): LintIssue[] {
  const issues: LintIssue[] = [];

  if (slides.length === 0) {
    issues.push({
      severity: "error",
      rule: "empty-deck",
      message: "The deck has no slides yet.",
      fix: "Generate the communication slides first, then export.",
    });
    return issues;
  }

  if (slides.length < 3) {
    issues.push({
      severity: "warning",
      rule: "slide-count",
      message: `Only ${slides.length} slide${slides.length === 1 ? "" : "s"} — a board will expect the answer, the evidence and the ask.`,
      fix: "Aim for at least 3 slides: recommendation, evidence, next steps.",
    });
  }
  if (slides.length > 15) {
    issues.push({
      severity: "warning",
      rule: "slide-count",
      message: `${slides.length} slides is long for a board read.`,
      fix: "Cut to the 10–12 slides that carry the decision; move detail to an appendix.",
    });
  }

  const seenTitles = new Map<string, number>();

  slides.forEach((slide, i) => {
    const title = slide.title?.trim() ?? "";
    const body = slide.body?.trim() ?? "";
    const sources = (slide.sources ?? []).filter(s => s.trim());
    const label = `Slide ${i + 1}`;

    if (!title || PLACEHOLDER.test(title)) {
      issues.push({
        severity: "error",
        rule: "missing-title",
        slideIndex: i,
        message: `${label} has no real title.`,
        fix: "Give it an action title that states the conclusion, e.g. “Expand into Germany before competitors lock up distribution”.",
      });
    } else {
      const key = title.toLowerCase();
      if (seenTitles.has(key)) {
        issues.push({
          severity: "warning",
          rule: "duplicate-title",
          slideIndex: i,
          message: `${label} repeats the title of slide ${(seenTitles.get(key) ?? 0) + 1}.`,
          fix: "Merge the two slides or make each title state a different conclusion.",
        });
      } else {
        seenTitles.set(key, i);
      }

      const words = title.split(/\s+/).filter(Boolean);
      const verbLed = ACTION_VERBS.has(firstWord(title));
      const hasVerbAnywhere = words.some(w =>
        ACTION_VERBS.has(w.toLowerCase().replace(/[^a-z]/g, "")),
      );
      if (!verbLed && !hasVerbAnywhere && words.length <= 6) {
        issues.push({
          severity: "warning",
          rule: "topic-title",
          slideIndex: i,
          message: `${label} title “${title}” is a topic label, not a conclusion.`,
          fix: "Rewrite as an action title: verb + outcome, so the title alone tells the board the point.",
        });
      }
      if (words.length > 16) {
        issues.push({
          severity: "info",
          rule: "long-title",
          slideIndex: i,
          message: `${label} title is ${words.length} words — hard to read at a glance.`,
          fix: "Trim to one line the board can absorb in five seconds.",
        });
      }
    }

    if (!body || PLACEHOLDER.test(body)) {
      issues.push({
        severity: "error",
        rule: "empty-body",
        slideIndex: i,
        message: `${label} has no supporting content.`,
        fix: "Add the 2–4 facts that prove the title, or delete the slide.",
      });
      return;
    }

    const lines = body
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);
    const wordCount = body.split(/\s+/).filter(Boolean).length;
    if (lines.length > 8 || wordCount > 130) {
      issues.push({
        severity: "warning",
        rule: "dense-slide",
        slideIndex: i,
        message: `${label} is dense (${lines.length} lines, ${wordCount} words).`,
        fix: "Keep 3–5 bullets; move the rest to speaker notes or an appendix slide.",
      });
    }

    const lower = body.toLowerCase();
    if (!SO_WHAT_MARKERS.some(m => lower.includes(m))) {
      issues.push({
        severity: "warning",
        rule: "missing-so-what",
        slideIndex: i,
        message: `${label} states facts but not what they mean for the decision.`,
        fix: "Add a “so what” line: therefore we should…, the risk is…, the next step is…",
      });
    }

    const hasNumbers = NUMBER.test(body) && /\d/.test(body);
    const labelledEstimate = /estimate|assumption|approx|~/.test(lower);
    if (hasNumbers && sources.length === 0 && !labelledEstimate) {
      issues.push({
        severity: "warning",
        rule: "unsourced-numbers",
        slideIndex: i,
        message: `${label} contains figures with no source and no estimate label.`,
        fix: "Attach a source document in Sources & evidence, or mark the figures “(estimate — no source)”.",
      });
    }
  });

  return issues;
}

export function lintSummary(issues: LintIssue[]): {
  errors: number;
  warnings: number;
  infos: number;
} {
  return {
    errors: issues.filter(i => i.severity === "error").length,
    warnings: issues.filter(i => i.severity === "warning").length,
    infos: issues.filter(i => i.severity === "info").length,
  };
}
