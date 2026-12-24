import { type Visual, visualFootnotes } from "./chartData";

export interface StrategySlide {
  title: string;
  body: string;
  sources: string[];
}

export interface ExportBrand {
  /** Display name / logo text shown on cover and footers. */
  name?: string;
  /** Accent colour as 6-digit hex without '#'. */
  accent?: string;
}

interface StrategyPptxInput {
  company: string;
  industry: string;
  question?: string;
  slides: StrategySlide[];
  theme: "navy" | "minimal" | "dark";
  visuals?: Visual[];
  brand?: ExportBrand;
}

function validAccent(value?: string): string | null {
  if (!value) return null;
  const hex = value.trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? hex : null;
}

const THEMES = {
  navy: {
    primary: "0C3B3C",
    accent: "A9823F",
    background: "F7F8FC",
    panel: "EEF1F8",
    text: "172033",
    muted: "697386",
  },
  minimal: {
    primary: "212121",
    accent: "7A869A",
    background: "FFFFFF",
    panel: "F3F4F6",
    text: "212121",
    muted: "666666",
  },
  dark: {
    primary: "0D1117",
    accent: "58A6FF",
    background: "161B22",
    panel: "21262D",
    text: "F0F6FC",
    muted: "A7B2C0",
  },
} as const;

export async function downloadStrategyPptx(input: StrategyPptxInput) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  const accentOverride = validAccent(input.brand?.accent);
  const colors = accentOverride
    ? { ...THEMES[input.theme], accent: accentOverride }
    : THEMES[input.theme];
  const brandName = input.brand?.name?.trim() || input.company;
  const presentationTitle = `${input.company} Strategy`;
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "mckinsead";
  pptx.company = input.company;
  pptx.subject = `Strategic analysis for ${input.industry}`;
  pptx.title = presentationTitle;
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
  };

  const cover = pptx.addSlide();
  cover.background = { color: colors.primary };
  cover.addShape(pptx.ShapeType.rect, {
    x: 8.8,
    y: 0,
    w: 4.54,
    h: 7.5,
    fill: { color: colors.accent, transparency: 82 },
    line: { color: colors.accent, transparency: 100 },
  });
  cover.addShape(pptx.ShapeType.ellipse, {
    x: 9.2,
    y: 0.7,
    w: 3.2,
    h: 3.2,
    fill: { color: colors.accent, transparency: 74 },
    line: { color: colors.accent, transparency: 100 },
  });
  cover.addText(brandName.toUpperCase(), {
    x: 0.85,
    y: 0.55,
    w: 8.7,
    h: 0.35,
    fontFace: "Aptos",
    fontSize: 14,
    bold: true,
    charSpacing: 2,
    color: "FFFFFF",
    margin: 0,
    fit: "shrink",
  });
  cover.addText("STRATEGY DECK", {
    x: 0.85,
    y: 1.2,
    w: 5.2,
    h: 0.35,
    fontFace: "Aptos",
    fontSize: 12,
    bold: true,
    charSpacing: 2,
    color: colors.accent,
    margin: 0,
  });
  cover.addText(input.company, {
    x: 0.85,
    y: 1.85,
    w: 10.6,
    h: 1.1,
    fontFace: "Aptos Display",
    fontSize: 36,
    bold: true,
    color: "FFFFFF",
    margin: 0,
    breakLine: false,
    fit: "shrink",
  });
  cover.addText(`Strategic Analysis | ${input.industry}`, {
    x: 0.88,
    y: 3.1,
    w: 8.7,
    h: 0.5,
    fontFace: "Aptos",
    fontSize: 19,
    color: "FFFFFF",
    transparency: 12,
    margin: 0,
  });
  if (input.question?.trim()) {
    cover.addShape(pptx.ShapeType.roundRect, {
      x: 0.85,
      y: 4.25,
      w: 8.7,
      h: 1.35,
      rectRadius: 0.08,
      fill: { color: "FFFFFF", transparency: 88 },
      line: { color: "FFFFFF", transparency: 80 },
    });
    cover.addText(input.question, {
      x: 1.12,
      y: 4.52,
      w: 8.15,
      h: 0.82,
      fontFace: "Aptos",
      fontSize: 17,
      color: "FFFFFF",
      margin: 0,
      valign: "middle",
      fit: "shrink",
    });
  }
  cover.addText(
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    {
      x: 0.88,
      y: 6.78,
      w: 4.5,
      h: 0.25,
      fontFace: "Aptos",
      fontSize: 10,
      color: "FFFFFF",
      transparency: 25,
      margin: 0,
    },
  );

  input.slides.forEach((content, index) => {
    const slide = pptx.addSlide();
    slide.background = { color: colors.background };
    slide.addText(input.company.toUpperCase(), {
      x: 0.72,
      y: 0.42,
      w: 7.8,
      h: 0.24,
      fontFace: "Aptos",
      fontSize: 9,
      bold: true,
      charSpacing: 1,
      color: colors.muted,
      margin: 0,
    });
    slide.addShape(pptx.ShapeType.ellipse, {
      x: 11.88,
      y: 0.37,
      w: 0.56,
      h: 0.56,
      fill: { color: colors.primary },
      line: { color: colors.primary },
    });
    slide.addText(String(index + 1).padStart(2, "0"), {
      x: 11.88,
      y: 0.53,
      w: 0.56,
      h: 0.16,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      align: "center",
      color: "FFFFFF",
      margin: 0,
    });
    slide.addText(content.title, {
      x: 0.72,
      y: 1.12,
      w: 11.3,
      h: 0.82,
      fontFace: "Aptos Display",
      fontSize: 28,
      bold: true,
      color: colors.text,
      margin: 0,
      fit: "shrink",
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y: 2.12,
      w: 0.1,
      h: 4.45,
      fill: { color: colors.accent },
      line: { color: colors.accent },
    });

    const bodyLines = content.body
      .split(/\r?\n/)
      .map(line => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
      .filter(Boolean);
    slide.addText(bodyLines.join("\n"), {
      x: 1.08,
      y: 2.18,
      w: 8.1,
      h: 4.28,
      fontFace: "Aptos",
      fontSize: 17,
      color: colors.text,
      breakLine: false,
      bullet: { indent: 18 },
      paraSpaceAfter: 12,
      valign: "top",
      margin: 0,
      fit: "shrink",
    });

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 9.58,
      y: 2.18,
      w: 3.0,
      h: 4.28,
      rectRadius: 0.06,
      fill: { color: colors.panel },
      line: { color: colors.panel },
    });
    slide.addText("EVIDENCE BASE", {
      x: 9.88,
      y: 2.48,
      w: 2.35,
      h: 0.28,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      charSpacing: 1.2,
      color: colors.accent,
      margin: 0,
    });
    const sources = content.sources.length
      ? content.sources
      : ["Sources not specified"];
    slide.addText(sources.join("\n"), {
      x: 9.88,
      y: 2.96,
      w: 2.35,
      h: 3.1,
      fontFace: "Aptos",
      fontSize: 12,
      color: colors.text,
      bullet: content.sources.length ? { indent: 13 } : undefined,
      paraSpaceAfter: 8,
      valign: "top",
      margin: 0,
      fit: "shrink",
    });
    slide.addNotes(
      [
        content.title,
        "",
        ...bodyLines,
        "",
        content.sources.length
          ? `Sources: ${content.sources.join("; ")}`
          : "Sources: none attached — check figures before presenting.",
      ].join("\n"),
    );
    slide.addText(`${brandName} | Strategy`, {
      x: 0.72,
      y: 7.08,
      w: 6.2,
      h: 0.18,
      fontFace: "Aptos",
      fontSize: 8,
      color: colors.muted,
      margin: 0,
    });
    slide.addText(`${index + 1} / ${input.slides.length}`, {
      x: 11.2,
      y: 7.08,
      w: 1.38,
      h: 0.18,
      fontFace: "Aptos",
      fontSize: 8,
      align: "right",
      color: colors.muted,
      margin: 0,
    });
  });

  // Appendix visuals from structured framework data (sprint 5).
  const visuals = input.visuals ?? [];
  visuals.forEach((visual, vi) => {
    const slide = pptx.addSlide();
    slide.background = { color: colors.background };
    slide.addText(`${brandName.toUpperCase()} · APPENDIX`, {
      x: 0.72,
      y: 0.42,
      w: 9.5,
      h: 0.24,
      fontFace: "Aptos",
      fontSize: 9,
      bold: true,
      charSpacing: 1,
      color: colors.muted,
      margin: 0,
    });
    slide.addText(visual.title, {
      x: 0.72,
      y: 0.78,
      w: 11.9,
      h: 0.65,
      fontFace: "Aptos Display",
      fontSize: 24,
      bold: true,
      color: colors.text,
      margin: 0,
      fit: "shrink",
    });
    if (visual.estimated) {
      slide.addText("⚠ Includes estimates — no source attached", {
        x: 0.72,
        y: 1.42,
        w: 11.9,
        h: 0.28,
        fontFace: "Aptos",
        fontSize: 11,
        bold: true,
        color: colors.accent,
        margin: 0,
      });
    }
    const top = 1.85;
    const areaH = 4.35;

    if (visual.kind === "bcg") {
      const x0 = 1.1,
        y0 = top,
        w = 8.6,
        h = areaH;
      const maxGrowth = Math.max(10, ...visual.bubbles.map(b => b.growth));
      const maxShare = Math.max(10, ...visual.bubbles.map(b => b.share));
      const maxRev = Math.max(1, ...visual.bubbles.map(b => b.revenue));
      // quadrant guides at mid growth / mid share
      slide.addShape(pptx.ShapeType.rect, {
        x: x0,
        y: y0,
        w,
        h,
        fill: { color: colors.panel },
        line: { color: colors.muted, width: 0.75 },
      });
      slide.addShape(pptx.ShapeType.line, {
        x: x0 + w / 2,
        y: y0,
        w: 0,
        h,
        line: { color: colors.muted, width: 0.75, dashType: "dash" },
      });
      slide.addShape(pptx.ShapeType.line, {
        x: x0,
        y: y0 + h / 2,
        w,
        h: 0,
        line: { color: colors.muted, width: 0.75, dashType: "dash" },
      });
      slide.addText("Stars", {
        x: x0 + w / 2 + 0.15,
        y: y0 + 0.1,
        w: 2,
        h: 0.25,
        fontSize: 11,
        bold: true,
        color: colors.muted,
        margin: 0,
      });
      slide.addText("Question marks", {
        x: x0 + 0.15,
        y: y0 + 0.1,
        w: 2.4,
        h: 0.25,
        fontSize: 11,
        bold: true,
        color: colors.muted,
        margin: 0,
      });
      slide.addText("Cash cows", {
        x: x0 + w / 2 + 0.15,
        y: y0 + h - 0.38,
        w: 2,
        h: 0.25,
        fontSize: 11,
        bold: true,
        color: colors.muted,
        margin: 0,
      });
      slide.addText("Dogs", {
        x: x0 + 0.15,
        y: y0 + h - 0.38,
        w: 2,
        h: 0.25,
        fontSize: 11,
        bold: true,
        color: colors.muted,
        margin: 0,
      });
      visual.bubbles.forEach(b => {
        const size = 0.45 + 1.15 * Math.sqrt(b.revenue / maxRev);
        const cx = x0 + (b.share / maxShare) * w;
        const cy = y0 + h - (b.growth / maxGrowth) * h;
        slide.addShape(pptx.ShapeType.ellipse, {
          x: cx - size / 2,
          y: cy - size / 2,
          w: size,
          h: size,
          fill: { color: colors.accent, transparency: 35 },
          line: { color: colors.primary, width: 1.25 },
        });
        slide.addText(`${b.name}\n${b.growth}% · ${b.share}%`, {
          x: cx - 1.1,
          y: cy - 0.28,
          w: 2.2,
          h: 0.56,
          fontSize: 10,
          bold: true,
          align: "center",
          color: colors.text,
          margin: 0,
          fit: "shrink",
        });
      });
      slide.addText("Relative share →", {
        x: x0,
        y: y0 + h + 0.08,
        w,
        h: 0.25,
        fontSize: 10,
        align: "center",
        color: colors.muted,
        margin: 0,
      });
      slide.addText("Growth ↑", {
        x: 0.25,
        y: y0 + h / 2 - 0.15,
        w: 0.85,
        h: 0.25,
        fontSize: 10,
        color: colors.muted,
        margin: 0,
      });
    } else if (visual.kind === "porter") {
      const rowH = Math.min(0.78, areaH / Math.max(1, visual.forces.length));
      visual.forces.forEach((f, i) => {
        const y = top + i * rowH;
        slide.addText(f.name, {
          x: 0.72,
          y,
          w: 3.6,
          h: rowH - 0.08,
          fontSize: 13,
          bold: true,
          color: colors.text,
          margin: 0,
          valign: "middle",
          fit: "shrink",
        });
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 4.5,
          y: y + 0.08,
          w: 5.2,
          h: rowH - 0.24,
          rectRadius: 0.06,
          fill: { color: colors.panel },
          line: { color: colors.panel },
        });
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 4.5,
          y: y + 0.08,
          w: (5.2 * f.intensity) / 5,
          h: rowH - 0.24,
          rectRadius: 0.06,
          fill: { color: colors.accent },
          line: { color: colors.accent },
        });
        slide.addText(`${f.intensity}/5`, {
          x: 9.85,
          y,
          w: 0.8,
          h: rowH - 0.08,
          fontSize: 13,
          bold: true,
          color: colors.text,
          margin: 0,
          valign: "middle",
        });
        if (f.notes) {
          slide.addText(f.notes, {
            x: 10.7,
            y,
            w: 1.95,
            h: rowH - 0.08,
            fontSize: 9,
            color: colors.muted,
            margin: 0,
            valign: "middle",
            fit: "shrink",
          });
        }
      });
    } else if (visual.kind === "swot") {
      const qw = 5.85,
        qh = areaH / 2 - 0.12;
      visual.quadrants.forEach((q, i) => {
        const x = 0.72 + (i % 2) * (qw + 0.2);
        const y = top + Math.floor(i / 2) * (qh + 0.2);
        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w: qw,
          h: qh,
          rectRadius: 0.06,
          fill: { color: colors.panel },
          line: { color: colors.panel },
        });
        slide.addText(q.label.toUpperCase(), {
          x: x + 0.25,
          y: y + 0.15,
          w: qw - 0.5,
          h: 0.3,
          fontSize: 12,
          bold: true,
          charSpacing: 1,
          color: colors.accent,
          margin: 0,
        });
        slide.addText(q.items.slice(0, 5).join("\n") || "—", {
          x: x + 0.25,
          y: y + 0.55,
          w: qw - 0.5,
          h: qh - 0.7,
          fontSize: 12,
          color: colors.text,
          bullet: q.items.length ? { indent: 14 } : undefined,
          paraSpaceAfter: 5,
          margin: 0,
          fit: "shrink",
        });
      });
    } else if (visual.kind === "valueChain") {
      const n = Math.max(1, visual.activities.length);
      const cw = Math.min(2.3, 11.9 / n - 0.12);
      visual.activities.forEach((a, i) => {
        const x = 0.72 + i * (cw + 0.12);
        slide.addShape(pptx.ShapeType.chevron, {
          x,
          y: top + 0.5,
          w: cw + 0.25,
          h: 1.5,
          fill: { color: i % 2 ? colors.accent : colors.primary },
          line: { color: "FFFFFF", width: 1.5 },
        });
        slide.addText(a.activity, {
          x: x + 0.28,
          y: top + 0.85,
          w: cw - 0.35,
          h: 0.85,
          fontSize: 12,
          bold: true,
          color: "FFFFFF",
          margin: 0,
          fit: "shrink",
        });
        const detail = [
          a.cost !== undefined ? `Cost ${a.cost}%` : "",
          a.diff ? `Diff: ${a.diff}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        if (detail) {
          slide.addText(detail, {
            x: x + 0.1,
            y: top + 2.2,
            w: cw,
            h: 1.1,
            fontSize: 10,
            color: colors.text,
            margin: 0,
            fit: "shrink",
          });
        }
      });
      if (visual.support.length) {
        slide.addText(`Support: ${visual.support.join(" · ")}`, {
          x: 0.72,
          y: top + 3.6,
          w: 11.9,
          h: 0.4,
          fontSize: 11,
          color: colors.muted,
          margin: 0,
          fit: "shrink",
        });
      }
    } else if (visual.kind === "hypothesisTree") {
      const roots = visual.roots.slice(0, 4);
      const colW = 11.9 / Math.max(1, roots.length) - 0.2;
      roots.forEach((r, i) => {
        const x = 0.72 + i * (colW + 0.2);
        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y: top,
          w: colW,
          h: 1.15,
          rectRadius: 0.06,
          fill: { color: colors.primary },
          line: { color: colors.primary },
        });
        slide.addText(r.text, {
          x: x + 0.18,
          y: top + 0.14,
          w: colW - 0.36,
          h: 0.9,
          fontSize: 12,
          bold: true,
          color: "FFFFFF",
          margin: 0,
          fit: "shrink",
        });
        r.children.slice(0, 4).forEach((child, ci) => {
          const cy = top + 1.45 + ci * 0.72;
          slide.addShape(pptx.ShapeType.line, {
            x: x + colW / 2,
            y: top + 1.15,
            w: 0,
            h: 0.3,
            line: { color: colors.muted, width: 1 },
          });
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: cy,
            w: colW,
            h: 0.62,
            rectRadius: 0.06,
            fill: { color: colors.panel },
            line: { color: colors.panel },
          });
          slide.addText(child, {
            x: x + 0.15,
            y: cy + 0.07,
            w: colW - 0.3,
            h: 0.5,
            fontSize: 10,
            color: colors.text,
            margin: 0,
            fit: "shrink",
          });
        });
      });
    }

    const footnotes = visualFootnotes(visual);
    if (footnotes.length) {
      slide.addText(footnotes.join("\n"), {
        x: 0.72,
        y: 6.45,
        w: 11.9,
        h: 0.55,
        fontSize: 8.5,
        color: colors.muted,
        margin: 0,
        fit: "shrink",
      });
    }
    slide.addNotes([visual.title, "", ...footnotes].join("\n") || visual.title);
    slide.addText(`${brandName} | Strategy`, {
      x: 0.72,
      y: 7.08,
      w: 6.2,
      h: 0.18,
      fontFace: "Aptos",
      fontSize: 8,
      color: colors.muted,
      margin: 0,
    });
    slide.addText(`Appendix ${vi + 1} / ${visuals.length}`, {
      x: 10.6,
      y: 7.08,
      w: 2.0,
      h: 0.18,
      fontFace: "Aptos",
      fontSize: 8,
      align: "right",
      color: colors.muted,
      margin: 0,
    });
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${
    input.company
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "_")
      .replace(/^_+|_+$/g, "") || "strategy"
  }_strategy_${dateStamp}.pptx`;
  await pptx.writeFile({ fileName: filename });
}
