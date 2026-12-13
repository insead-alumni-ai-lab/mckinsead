export interface StrategySlide {
  title: string;
  body: string;
  sources: string[];
}

interface StrategyPptxInput {
  company: string;
  industry: string;
  question?: string;
  slides: StrategySlide[];
  theme: "navy" | "minimal" | "dark";
}

const THEMES = {
  navy: {
    primary: "1A237E",
    accent: "C6A15B",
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
  const colors = THEMES[input.theme];
  const presentationTitle = `${input.company} Strategy`;
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "mckinsead";
  pptx.company = input.company;
  pptx.subject = `Strategic analysis for ${input.industry}`;
  pptx.title = presentationTitle;
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
    lang: "en-US",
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
      valign: "mid",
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
      hanging: 4,
      paraSpaceAfterPt: 12,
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
      hanging: 3,
      paraSpaceAfterPt: 8,
      valign: "top",
      margin: 0,
      fit: "shrink",
    });
    slide.addText(`${input.company} | Strategy`, {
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

  const filename = `${
    input.company
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "_")
      .replace(/^_+|_+$/g, "") || "strategy"
  }_strategy.pptx`;
  await pptx.writeFile({ fileName: filename });
}
