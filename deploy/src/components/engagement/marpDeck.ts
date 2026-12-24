/**
 * Lightweight slide export (sprint 13): Marp-compatible Markdown +
 * Mermaid diagrams + CSS theme.
 *
 * Marp is the authoring format, not the rendering engine: Marp's PPTX
 * output needs LibreOffice, which is heavier than what we already ship.
 * So the .md opens in any Marp tool (VS Code extension, marp-cli), the
 * in-app preview and the standalone HTML render the same slide model
 * with Mermaid lazily loaded in the browser, PDF is the browser print
 * stylesheet (one 16:9 slide per page), and the existing PPTX export
 * stays untouched.
 *
 * Everything here is pure and unit-tested. Diagrams are generated only
 * from real structured chartData visuals; labels are sanitised so user
 * or AI text can never break out of a Mermaid node or a Markdown slide.
 */
import { type Visual, visualFootnotes } from "./chartData";

export interface MarpSlideInput {
  title: string;
  body: string;
  sources?: string[];
}

export interface MarpDeckInput {
  company: string;
  industry: string;
  question?: string;
  slides: MarpSlideInput[];
  visuals?: Visual[];
  theme?: "navy" | "minimal" | "dark";
  brand?: { name?: string; accent?: string };
  date?: string;
}

/** One slide in the shared model behind Markdown, preview and HTML. */
export interface DeckSlide {
  kind: "cover" | "slide" | "appendix";
  title: string;
  subtitle?: string;
  bullets: string[];
  /** Mermaid source for appendix visuals, when the data supports one. */
  mermaid?: string;
  /** Citation / estimate footnote lines, shown small at slide foot. */
  footnotes: string[];
  /** Speaker notes (sources only — never invented commentary). */
  notes?: string;
}

const THEMES = {
  navy: {
    primary: "#1a237e",
    accent: "#c6a15b",
    bg: "#f7f8fc",
    text: "#172033",
    muted: "#697386",
  },
  minimal: {
    primary: "#212121",
    accent: "#7a869a",
    bg: "#ffffff",
    text: "#212121",
    muted: "#666666",
  },
  dark: {
    primary: "#58a6ff",
    accent: "#58a6ff",
    bg: "#161b22",
    text: "#f0f6fc",
    muted: "#a7b2c0",
  },
} as const;

export function deckColors(input: MarpDeckInput) {
  const base = THEMES[input.theme ?? "navy"];
  const raw = input.brand?.accent?.trim().replace(/^#/, "") ?? "";
  const accent = /^[0-9a-fA-F]{6}$/.test(raw)
    ? `#${raw.toLowerCase()}`
    : base.accent;
  return { ...base, accent };
}

/** Split slide body text into bullets without inventing structure. */
export function bodyBullets(body: string): string[] {
  const lines = body
    .split(/\r?\n/)
    .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : body.trim() ? [body.trim()] : [];
}

/** Build the shared slide model: cover, message slides, appendix. */
export function buildDeckSlides(input: MarpDeckInput): DeckSlide[] {
  const brand = input.brand?.name?.trim() || input.company;
  const slides: DeckSlide[] = [
    {
      kind: "cover",
      title: input.company,
      subtitle: [
        `Strategic analysis — ${input.industry}`,
        input.question?.trim() || "",
        [brand !== input.company ? brand : "", input.date ?? ""]
          .filter(Boolean)
          .join(" · "),
      ]
        .filter(Boolean)
        .join("\n"),
      bullets: [],
      footnotes: [],
    },
  ];

  for (const slide of input.slides) {
    const sources = (slide.sources ?? []).filter(s => s.trim());
    slides.push({
      kind: "slide",
      title: slide.title.trim(),
      bullets: bodyBullets(slide.body),
      footnotes: sources.map(s => `Source: ${s}`),
      notes: sources.length
        ? `Sources supporting this slide: ${sources.join("; ")}`
        : undefined,
    });
  }

  const visuals = input.visuals ?? [];
  if (visuals.length > 0) {
    slides.push({
      kind: "appendix",
      title: "Appendix — framework visuals",
      bullets: visuals.map(v => v.title),
      footnotes: [
        "Generated from your framework data. Estimates are labelled on each slide.",
      ],
    });
    for (const visual of visuals) {
      slides.push({
        kind: "appendix",
        title: visual.title,
        bullets: visualBullets(visual),
        mermaid: mermaidForVisual(visual) ?? undefined,
        footnotes: visualFootnotes(visual),
        notes: visualFootnotes(visual).join("\n") || undefined,
      });
    }
  }
  return slides;
}

/** Text fallback bullets for a visual (also used beside the diagram). */
export function visualBullets(v: Visual): string[] {
  switch (v.kind) {
    case "bcg":
      return v.bubbles.map(
        b =>
          `${b.name}: growth ${b.growth}%, relative share ${b.share}%${b.quadrant ? ` (${b.quadrant})` : ""}`,
      );
    case "porter":
      return v.forces.map(
        f =>
          `${f.name}: intensity ${f.intensity}/5${f.notes ? ` — ${f.notes}` : ""}`,
      );
    case "swot":
      return v.quadrants
        .filter(q => q.items.length > 0)
        .map(q => `${q.label}: ${q.items.join("; ")}`);
    case "valueChain":
      return v.activities.map(
        a =>
          `${a.activity}${a.cost !== undefined ? ` — cost ${a.cost}%` : ""}${a.diff ? `, differentiation: ${a.diff}` : ""}`,
      );
    case "hypothesisTree":
      return v.roots.map(
        r =>
          `${r.text}${r.children.length ? ` (${r.children.join("; ")})` : ""}`,
      );
  }
}

/**
 * Sanitise a label for use inside a quoted Mermaid node.
 * Strips characters that could break the diagram grammar or inject
 * new statements; collapses whitespace; truncates for readability.
 */
export function escapeMermaidLabel(value: string, maxLength = 90): string {
  const clean = String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/["`[\]{}()<>|#;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const truncated =
    clean.length > maxLength
      ? `${clean.slice(0, maxLength - 1).trimEnd()}…`
      : clean;
  return truncated || "—";
}

const node = (id: string, label: string) =>
  `${id}["${escapeMermaidLabel(label)}"]`;

/** Mermaid diagram for a visual, or null when the data cannot support one. */
export function mermaidForVisual(v: Visual): string | null {
  switch (v.kind) {
    case "hypothesisTree": {
      if (v.roots.length === 0) return null;
      const lines = [
        "flowchart TD",
        `  ${node("root", "Hypotheses we are testing")}`,
      ];
      v.roots.forEach((root, i) => {
        lines.push(`  ${node(`h${i}`, root.text)}`);
        lines.push(`  root --> h${i}`);
        root.children.forEach((child, j) => {
          lines.push(`  ${node(`h${i}c${j}`, child)}`);
          lines.push(`  h${i} --> h${i}c${j}`);
        });
      });
      return lines.join("\n");
    }
    case "valueChain": {
      if (v.activities.length === 0) return null;
      const lines = ["flowchart LR"];
      v.activities.forEach((a, i) => {
        const label = `${a.activity}${a.cost !== undefined ? ` · cost ${a.cost}%` : ""}${a.diff ? ` · ${a.diff}` : ""}`;
        lines.push(`  ${node(`a${i}`, label)}`);
        if (i > 0) lines.push(`  a${i - 1} --> a${i}`);
      });
      v.support.forEach((s, i) => {
        lines.push(`  ${node(`s${i}`, `Support: ${s}`)}`);
        lines.push(`  s${i} -.-> a0`);
      });
      return lines.join("\n");
    }
    case "porter": {
      if (v.forces.length === 0) return null;
      const lines = [
        "flowchart TD",
        `  ${node("porter", "Competitive forces (Porter)")}`,
      ];
      v.forces.forEach((f, i) => {
        const filled = Math.round(Math.max(1, Math.min(5, f.intensity)));
        const bar = "▓".repeat(filled) + "░".repeat(5 - filled);
        lines.push(`  ${node(`f${i}`, `${f.name} · ${bar} ${f.intensity}/5`)}`);
        lines.push(`  porter --> f${i}`);
      });
      return lines.join("\n");
    }
    case "swot": {
      const quadrants = v.quadrants.filter(q => q.items.length > 0);
      if (quadrants.length === 0) return null;
      const lines = ["flowchart TD"];
      quadrants.forEach((q, i) => {
        lines.push(`  subgraph q${i}["${escapeMermaidLabel(q.label)}"]`);
        q.items.slice(0, 6).forEach((item, j) => {
          lines.push(`    ${node(`q${i}i${j}`, item)}`);
        });
        lines.push("  end");
      });
      return lines.join("\n");
    }
    case "bcg": {
      if (v.bubbles.length === 0) return null;
      const maxGrowth = Math.max(20, ...v.bubbles.map(b => b.growth));
      const maxShare = Math.max(40, ...v.bubbles.map(b => b.share));
      const point = (n: number) => Math.max(0.02, Math.min(0.98, n)).toFixed(2);
      const lines = [
        "quadrantChart",
        `  title ${escapeMermaidLabel(v.title)}`,
        "  x-axis Low relative share --> High relative share",
        "  y-axis Low growth --> High growth",
        "  quadrant-1 Stars",
        "  quadrant-2 Question marks",
        "  quadrant-3 Dogs",
        "  quadrant-4 Cash cows",
        ...v.bubbles.map(
          b =>
            `  ${escapeMermaidLabel(b.name.replace(/:/g, " "), 40)}: [${point(b.share / maxShare)}, ${point(b.growth / maxGrowth)}]`,
        ),
      ];
      return lines.join("\n");
    }
  }
}

/** Escape text so it cannot create slides, headings or HTML comments. */
export function escapeMarkdownText(value: string): string {
  return String(value ?? "")
    .replace(/</g, "&lt;")
    .split(/\r?\n/)
    .map(line => {
      const trimmed = line.trim();
      if (/^-{3,}$/.test(trimmed) || /^#{1,6}\s/.test(trimmed)) {
        return `\\${trimmed}`;
      }
      return line;
    })
    .join("\n");
}

const yamlString = (value: string) =>
  `"${String(value)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, " ")}"`;

/** CSS theme shared by Marp front-matter, preview and standalone HTML. */
export function deckCss(input: MarpDeckInput): string {
  const c = deckColors(input);
  return [
    `section { background: ${c.bg}; color: ${c.text}; font-family: 'Helvetica Neue', Arial, sans-serif; padding: 56px 72px; }`,
    `h1 { color: ${c.primary}; font-size: 44px; line-height: 1.15; }`,
    `h2 { color: ${c.primary}; font-size: 34px; line-height: 1.2; border-bottom: 3px solid ${c.accent}; padding-bottom: 12px; }`,
    `li { font-size: 24px; line-height: 1.45; margin-bottom: 10px; }`,
    `.subtitle { color: ${c.muted}; font-size: 24px; white-space: pre-line; }`,
    `.footnotes { color: ${c.muted}; font-size: 14px; margin-top: 28px; }`,
    `footer { color: ${c.muted}; font-size: 13px; }`,
  ].join("\n");
}

/** Marp-compatible Markdown deck (front-matter, separators, notes). */
export function buildMarpMarkdown(input: MarpDeckInput): string {
  const brand = input.brand?.name?.trim() || input.company;
  const frontMatter = [
    "---",
    "marp: true",
    "theme: default",
    "paginate: true",
    "size: 16:9",
    `title: ${yamlString(`${input.company} — strategy deck`)}`,
    `author: ${yamlString(brand)}`,
    `footer: ${yamlString(`${brand} · generated by mckinsead`)}`,
    "style: |",
    ...deckCss(input)
      .split("\n")
      .map(line => `  ${line}`),
    "---",
    "",
    "<!-- Generated by mckinsead. Open with the Marp VS Code extension or marp-cli.",
    "     Mermaid fences render in mckinsead preview/HTML export; in Marp they",
    "     need a Mermaid plugin, otherwise the diagram source is shown. -->",
  ].join("\n");

  const rendered = buildDeckSlides(input).map(slide => {
    const parts: string[] = [];
    if (slide.kind === "cover") {
      parts.push(`# ${escapeMarkdownText(slide.title)}`);
      if (slide.subtitle) {
        parts.push(
          `<div class="subtitle">${escapeMarkdownText(slide.subtitle)}</div>`,
        );
      }
    } else {
      parts.push(`## ${escapeMarkdownText(slide.title)}`);
      if (slide.mermaid) {
        parts.push(`\`\`\`mermaid\n${slide.mermaid}\n\`\`\``);
      } else if (slide.bullets.length > 0) {
        parts.push(
          slide.bullets.map(b => `- ${escapeMarkdownText(b)}`).join("\n"),
        );
      }
      if (slide.mermaid && slide.bullets.length > 0) {
        // Keep the underlying numbers readable even where Mermaid
        // does not render (plain Marp without a plugin).
        parts.push(
          slide.bullets.map(b => `- ${escapeMarkdownText(b)}`).join("\n"),
        );
      }
    }
    if (slide.footnotes.length > 0) {
      parts.push(
        `<div class="footnotes">${slide.footnotes.map(escapeMarkdownText).join("<br>")}</div>`,
      );
    }
    if (slide.notes) {
      parts.push(
        `<!-- ${slide.notes.replace(/-->/g, "—").replace(/</g, "&lt;")} -->`,
      );
    }
    return parts.join("\n\n");
  });

  return `${frontMatter}\n\n${rendered.join("\n\n---\n\n")}\n`;
}

export const escapeHtmlText = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * Standalone, self-contained HTML deck: inline CSS, one 16:9 slide
 * per printed page. `diagramSvg` maps Mermaid source to rendered SVG
 * (from the lazily loaded Mermaid in the browser); without it the
 * diagram source is shown in a <pre> — never a CDN script.
 */
export function buildStandaloneHtml(
  input: MarpDeckInput,
  diagramSvg?: ReadonlyMap<string, string>,
): string {
  const c = deckColors(input);
  const brand = input.brand?.name?.trim() || input.company;
  const sections = buildDeckSlides(input)
    .map((slide, index) => {
      const diagram = slide.mermaid
        ? (diagramSvg?.get(slide.mermaid) ??
          `<pre class="mermaid-source">${escapeHtmlText(slide.mermaid)}</pre>`)
        : "";
      const bullets =
        slide.bullets.length > 0
          ? `<ul>${slide.bullets.map(b => `<li>${escapeHtmlText(b)}</li>`).join("")}</ul>`
          : "";
      const footnotes =
        slide.footnotes.length > 0
          ? `<div class="footnotes">${slide.footnotes.map(escapeHtmlText).join("<br>")}</div>`
          : "";
      const body =
        slide.kind === "cover"
          ? `<h1>${escapeHtmlText(slide.title)}</h1>${slide.subtitle ? `<div class="subtitle">${escapeHtmlText(slide.subtitle)}</div>` : ""}`
          : `<h2>${escapeHtmlText(slide.title)}</h2><div class="diagram">${diagram}</div>${bullets}${footnotes}`;
      return `<section class="slide ${slide.kind}">${body}<footer>${escapeHtmlText(brand)} · ${index + 1}</footer></section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtmlText(input.company)} — strategy deck</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #888; font-family: 'Helvetica Neue', Arial, sans-serif; }
  .slide { position: relative; width: 1280px; height: 720px; margin: 24px auto; overflow: hidden;
    background: ${c.bg}; color: ${c.text}; padding: 56px 72px; }
  .slide.cover { display: flex; flex-direction: column; justify-content: center; }
  h1 { color: ${c.primary}; font-size: 56px; line-height: 1.15; margin: 0 0 20px; }
  h2 { color: ${c.primary}; font-size: 36px; line-height: 1.2; margin: 0 0 24px;
    border-bottom: 3px solid ${c.accent}; padding-bottom: 12px; }
  .subtitle { color: ${c.muted}; font-size: 26px; white-space: pre-line; line-height: 1.5; }
  li { font-size: 23px; line-height: 1.45; margin-bottom: 10px; }
  .diagram svg { max-width: 100%; max-height: 400px; height: auto; }
  .mermaid-source { font-size: 15px; white-space: pre-wrap; color: ${c.muted}; }
  .footnotes { color: ${c.muted}; font-size: 14px; margin-top: 24px; }
  footer { position: absolute; left: 72px; right: 72px; bottom: 28px;
    color: ${c.muted}; font-size: 13px; }
  @page { size: 13.333in 7.5in; margin: 0; }
  @media print {
    body { background: none; }
    .slide { margin: 0; width: 13.333in; height: 7.5in; page-break-after: always; }
    .slide:last-child { page-break-after: auto; }
  }
</style></head><body>
${sections}
</body></html>`;
}

/** File name stem shared by the lightweight exports. */
export function deckFileStem(company: string, date = new Date()): string {
  const slug =
    company
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "strategy";
  return `${slug}_strategy_${date.toISOString().slice(0, 10)}`;
}
