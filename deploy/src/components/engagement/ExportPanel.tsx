import { useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Info,
  Loader2,
  Minus,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { FaIcon } from "@/components/FaIcon";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { ActionPlanPanel } from "./ActionPlanPanel";
import { buildVisuals } from "./chartData";
import { lintDeck, lintSummary } from "./deckLint";
import { MarpPreview, renderMermaidDiagrams } from "./MarpPreview";
import { MemoPanel } from "./MemoPanel";
import {
  buildMarpMarkdown,
  buildStandaloneHtml,
  deckFileStem,
  type MarpDeckInput,
  mermaidForVisual,
} from "./marpDeck";
import { PartnerReviewPanel } from "./PartnerReviewPanel";
import { downloadStrategyPptx } from "./strategyPptx";
import type { EngagementData } from "./types";

export const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function ExportPanel({
  engagement,
  engagementId,
  frameworkDataList,
}: {
  engagement: EngagementData;
  engagementId: Id<"engagements">;
  frameworkDataList: Array<{ framework: string; data: string; status: string }>;
}) {
  const [format, setFormat] = useState("pptx");
  const [theme, setTheme] = useState<"navy" | "minimal" | "dark">("navy");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandAccent, setBrandAccent] = useState("");
  const [brandSaved, setBrandSaved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const prefs = useQuery(api.userPreferences.getAll);
  const trackEvent = useMutation(api.analytics.track);
  const setPrefs = useMutation(api.userPreferences.setMany);

  useEffect(() => {
    if (prefs) {
      setBrandName(prefs.export_brand_name ?? "");
      setBrandAccent(prefs.export_accent ?? "");
    }
  }, [prefs]);

  const saveBrand = async () => {
    setBrandSaved(false);
    await setPrefs({
      prefs: [
        { key: "export_brand_name", value: brandName.trim() },
        {
          key: "export_accent",
          value: brandAccent.trim().replace(/^#/, ""),
        },
      ],
    });
    setBrandSaved(true);
  };

  const frameworkLabels: Record<string, string> = {
    swot: "SWOT Analysis",
    pestel: "PESTEL Analysis",
    porter5: "Porter's Five Forces",
    bcg: "BCG Matrix",
    ansoff: "Ansoff Matrix",
    sipoc: "SIPOC",
    value_chain: "Value Chain Analysis",
    root_cause: "Root Cause Analysis",
  };

  const completedFrameworks = frameworkDataList.filter(
    f => f.status === "done" && f.data !== "{}",
  );
  const scopingData = engagement.scopingData
    ? (() => {
        try {
          return JSON.parse(engagement.scopingData!);
        } catch {
          return null;
        }
      })()
    : null;
  const synthesisData = engagement.synthesisData
    ? (() => {
        try {
          return JSON.parse(engagement.synthesisData!);
        } catch {
          return null;
        }
      })()
    : null;
  const communicationData = engagement.communicationData
    ? (() => {
        try {
          return JSON.parse(engagement.communicationData!);
        } catch {
          return null;
        }
      })()
    : null;
  const communicationSlides = Array.isArray(communicationData?.slides)
    ? communicationData.slides
        .filter(
          (
            slide: unknown,
          ): slide is { title: string; body: string; sources?: unknown } =>
            typeof slide === "object" &&
            slide !== null &&
            "title" in slide &&
            typeof slide.title === "string" &&
            "body" in slide &&
            typeof slide.body === "string",
        )
        .map((slide: { title: string; body: string; sources?: unknown }) => ({
          title: slide.title,
          body: slide.body,
          sources:
            "sources" in slide && Array.isArray(slide.sources)
              ? slide.sources.filter(
                  (source: unknown): source is string =>
                    typeof source === "string",
                )
              : [],
        }))
    : [];

  const lintIssues = lintDeck(communicationSlides);
  const lintCounts = lintSummary(lintIssues);
  const visuals = buildVisuals(
    frameworkDataList,
    engagement.hypothesisData ?? null,
  );
  const marpInput: MarpDeckInput = {
    company: engagement.company,
    industry: engagement.industry,
    question: engagement.question ?? undefined,
    slides: communicationSlides,
    visuals,
    theme,
    brand: {
      name: brandName.trim() || undefined,
      accent: brandAccent.trim() || undefined,
    },
    date: new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
  };

  const themeColors: Record<
    string,
    { bg: string; accent: string; text: string; lightBg: string }
  > = {
    navy: {
      bg: "#1a237e",
      accent: "#283593",
      text: "#1a237e",
      lightBg: "#e8eaf6",
    },
    minimal: {
      bg: "#212121",
      accent: "#424242",
      text: "#212121",
      lightBg: "#f5f5f5",
    },
    dark: {
      bg: "#0d1117",
      accent: "#161b22",
      text: "#c9d1d9",
      lightBg: "#21262d",
    },
  };

  const handleExport = () => handleExportWith(format);
  const handleExportWith = async (format: string) => {
    setExporting(true);
    setExportError("");
    try {
      const t = themeColors[theme];
      const now = new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      // Build framework sections HTML
      const fwSections = completedFrameworks
        .map(fw => {
          const label = frameworkLabels[fw.framework] || fw.framework;
          let parsed: Record<string, unknown>;
          try {
            parsed = JSON.parse(fw.data);
          } catch {
            return "";
          }

          let content = "";
          if (fw.framework === "swot") {
            const d = parsed as Record<string, string[]>;
            content =
              `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">` +
              ["strengths", "weaknesses", "opportunities", "threats"]
                .map(
                  q =>
                    `<div style="background:${t.lightBg};border border-radius:8px;padding:12px"><h4 style="color:${t.bg};font-size:13px;margin:0 0 8px;text-transform:uppercase">${escapeHtml(q)}</h4><ul style="margin:0;padding-left:18px;font-size:11px">${(d[q] || []).map((i: string) => `<li style="margin-bottom:4px">${escapeHtml(i)}</li>`).join("")}</ul></div>`,
                )
                .join("") +
              `</div>`;
          } else if (fw.framework === "pestel") {
            const d = parsed as Record<string, string[]>;
            content = Object.entries(d)
              .map(
                ([k, items]) =>
                  `<div style="margin-bottom:8px"><span style="display:inline-block;background:${t.bg};color:white;padding:2px 8px;border border-radius:4px;font-size:10px;font-weight:600;text-transform:uppercase;margin-bottom:4px">${escapeHtml(k)}</span><ul style="margin:4px 0 0;padding-left:18px;font-size:11px">${(items as string[]).map((i: string) => `<li style="margin-bottom:2px">${escapeHtml(i)}</li>`).join("")}</ul></div>`,
              )
              .join("");
          } else if (fw.framework === "porter5") {
            const d = parsed as {
              forces?: Array<{
                name?: string;
                intensity?: number;
                notes?: string;
              }>;
            };
            content = (d.forces || [])
              .map(force => {
                const intensity = Math.max(
                  1,
                  Math.min(5, Number(force.intensity) || 1),
                );
                return `<div style="margin-bottom:8px;border:1px solid #ddd;border border-radius:8px;padding:10px"><div style="display:flex;justify-content:space-between;gap:12px"><h4 style="color:${t.bg};font-size:12px;margin:0">${escapeHtml(force.name)}</h4><strong style="font-size:11px">Intensity ${intensity}/5</strong></div><p style="font-size:11px;margin:6px 0 0">${escapeHtml(force.notes) || "—"}</p></div>`;
              })
              .join("");
          } else if (fw.framework === "bcg") {
            const d = parsed as {
              products?: Array<{
                name?: string;
                growth?: number;
                share?: number;
                revenue?: number;
                quadrant?: string;
              }>;
            };
            const quadrants: Record<string, string> = {
              star: "Star",
              "cash-cow": "Cash Cow",
              "question-mark": "Question Mark",
              dog: "Dog",
            };
            content =
              `<table style="width:100%;border border-collapse:collapse;font-size:11px"><thead><tr><th style="text-align:left;border border-bottom:1px solid #ddd;padding:6px">Product / BU</th><th style="text-align:right;border border-bottom:1px solid #ddd;padding:6px">Growth</th><th style="text-align:right;border border-bottom:1px solid #ddd;padding:6px">Rel. Share</th><th style="text-align:right;border border-bottom:1px solid #ddd;padding:6px">Revenue</th><th style="text-align:center;border border-bottom:1px solid #ddd;padding:6px">Quadrant</th></tr></thead><tbody>` +
              (d.products || [])
                .map(
                  product =>
                    `<tr><td style="border border-bottom:1px solid #eee;padding:6px;font-weight:600">${escapeHtml(product.name)}</td><td style="text-align:right;border border-bottom:1px solid #eee;padding:6px">${escapeHtml(product.growth)}%</td><td style="text-align:right;border border-bottom:1px solid #eee;padding:6px">${escapeHtml(product.share)}%</td><td style="text-align:right;border border-bottom:1px solid #eee;padding:6px">$${escapeHtml(product.revenue)}M</td><td style="text-align:center;border border-bottom:1px solid #eee;padding:6px">${escapeHtml(quadrants[product.quadrant || ""] || product.quadrant)}</td></tr>`,
                )
                .join("") +
              `</tbody></table>`;
          } else if (fw.framework === "ansoff") {
            const d = parsed as {
              cells?: Array<{
                label?: string;
                risk?: string;
                strategies?: string[];
              }>;
            };
            content =
              `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">` +
              (d.cells || [])
                .map(
                  cell =>
                    `<div style="border:1px solid #ddd;border border-radius:8px;padding:10px"><div style="display:flex;justify-content:space-between;gap:8px"><h4 style="color:${t.bg};font-size:12px;margin:0">${escapeHtml(cell.label)}</h4><strong style="font-size:10px">Risk: ${escapeHtml(cell.risk)}</strong></div><ul style="margin:8px 0 0;padding-left:18px;font-size:11px">${(cell.strategies || []).map(strategy => `<li>${escapeHtml(strategy)}</li>`).join("")}</ul></div>`,
                )
                .join("") +
              `</div>`;
          } else if (fw.framework === "sipoc") {
            const d = parsed as {
              rows?: Array<{
                suppliers?: string;
                inputs?: string;
                process?: string;
                outputs?: string;
                customers?: string;
              }>;
            };
            content =
              `<table style="width:100%;border border-collapse:collapse;font-size:10px"><thead><tr>${["Suppliers", "Inputs", "Process", "Outputs", "Customers"].map(header => `<th style="text-align:left;border border-bottom:1px solid #ddd;padding:5px;color:${t.bg}">${header}</th>`).join("")}</tr></thead><tbody>` +
              (d.rows || [])
                .map(
                  row =>
                    `<tr>${["suppliers", "inputs", "process", "outputs", "customers"].map(key => `<td style="vertical-align:top;border border-bottom:1px solid #eee;padding:5px">${escapeHtml(row[key as keyof typeof row]) || "—"}</td>`).join("")}</tr>`,
                )
                .join("") +
              `</tbody></table>`;
          } else if (fw.framework === "value_chain") {
            const d = parsed as {
              primary?: Array<{
                activity?: string;
                cost?: number;
                diff?: string;
                notes?: string;
              }>;
              support?: string[];
            };
            const support =
              d.support && d.support.length > 0
                ? `<div style="margin-bottom:10px"><h4 style="color:${t.bg};font-size:12px;margin:0 0 6px">Support Activities</h4>${d.support.map(item => `<span style="display:inline-block;margin:0 4px 4px 0;background:${t.lightBg};border border-radius:12px;padding:3px 8px;font-size:10px">${escapeHtml(item)}</span>`).join("")}</div>`
                : "";
            content =
              support +
              `<div style="display:grid;grid-template-columns:repeat(${Math.max(1, (d.primary || []).length)},1fr);gap:6px">` +
              (d.primary || [])
                .map(
                  activity =>
                    `<div style="border:1px solid #ddd;border border-radius:8px;padding:8px"><h4 style="color:${t.bg};font-size:11px;margin:0 0 5px">${escapeHtml(activity.activity)}</h4><strong style="font-size:10px">Cost: ${escapeHtml(activity.cost)}%</strong><p style="font-size:10px;margin:5px 0">Diff: ${escapeHtml(activity.diff) || "—"}</p><p style="font-size:10px;margin:0">${escapeHtml(activity.notes) || "—"}</p></div>`,
                )
                .join("") +
              `</div>`;
          } else if (fw.framework === "root_cause") {
            const d = parsed as {
              problem?: string;
              whys?: string[];
              ishikawa?: Array<{ name?: string; items?: string[] }>;
            };
            const problem = d.problem
              ? `<div style="border:1px solid #d99;border border-radius:8px;background:#fff5f5;padding:10px;margin-bottom:10px;text-align:center"><strong style="font-size:12px">Problem: ${escapeHtml(d.problem)}</strong></div>`
              : "";
            const whys =
              d.whys && d.whys.length > 0
                ? `<div>${d.whys.map((why, i) => `<div style="margin-bottom:6px;border border-left:3px solid ${i === d.whys!.length - 1 ? "#c62828" : t.bg};padding:5px 8px"><strong style="font-size:10px">Why ${i + 1}${i === d.whys!.length - 1 ? " — Root Cause" : ""}</strong><p style="font-size:11px;margin:3px 0 0">${escapeHtml(why) || "—"}</p></div>`).join("")}</div>`
                : "";
            const ishikawa =
              d.ishikawa && d.ishikawa.length > 0
                ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${d.ishikawa.map(category => `<div style="border:1px solid #ddd;border border-radius:8px;padding:8px"><h4 style="color:${t.bg};font-size:11px;margin:0 0 5px">${escapeHtml(category.name)}</h4><ul style="margin:0;padding-left:16px;font-size:10px">${(category.items || []).map(item => `<li style="margin-bottom:3px">${escapeHtml(item)}</li>`).join("")}</ul></div>`).join("")}</div>`
                : "";
            content = problem + whys + ishikawa;
          } else {
            content = `<pre style="font-size:10px;white-space:pre-wrap;background:${t.lightBg};padding:12px;border border-radius:8px">${escapeHtml(JSON.stringify(parsed, null, 2))}</pre>`;
          }

          return `<div style="page-break-inside:avoid;margin-bottom:24px"><h3 style="color:${t.bg};font-size:16px;border border-bottom:2px solid ${t.bg};padding-bottom:4px;margin-bottom:12px">${escapeHtml(label)}</h3>${content}</div>`;
        })
        .join("");

      // Build SCQA section
      const scqaSection = scopingData
        ? `
        <div style="page-break-inside:avoid;margin-bottom:24px">
          <h3 style="color:${t.bg};font-size:16px;border border-bottom:2px solid ${t.bg};padding-bottom:4px;margin-bottom:12px">Problem Scoping — SCQA Framework</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            ${["situation", "complication", "question", "answer"]
              .map(
                k =>
                  `<div style="background:${t.lightBg};border border-radius:8px;padding:12px"><h4 style="color:${t.bg};font-size:12px;margin:0 0 6px;text-transform:uppercase">${escapeHtml(k)}</h4><p style="font-size:11px;margin:0">${escapeHtml(scopingData[k] || "—")}</p></div>`,
              )
              .join("")}
          </div>
        </div>`
        : "";

      // Synthesis section
      const synthesisSection = synthesisData
        ? `
        <div style="page-break-inside:avoid;margin-bottom:24px">
          <h3 style="color:${t.bg};font-size:16px;border border-bottom:2px solid ${t.bg};padding-bottom:4px;margin-bottom:12px">Synthesis — Pyramid Principle</h3>
          <div style="text-align:center;background:${t.lightBg};border:2px solid ${t.bg};border border-radius:8px;padding:16px;margin-bottom:12px">
            <div style="font-size:10px;color:${t.bg};font-weight:600;text-transform:uppercase;margin-bottom:4px">Governing Thought</div>
            <p style="font-size:13px;font-weight:600;margin:0">${escapeHtml(synthesisData.governingThought || "—")}</p>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px">
            ${(synthesisData.keyLines || [])
              .map(
                (line: string, i: number) =>
                  `<div style="background:${t.lightBg};border border-radius:8px;padding:12px"><h4 style="color:${t.bg};font-size:11px;margin:0 0 6px">Key Line ${i + 1}</h4><p style="font-size:11px;margin:0">${escapeHtml(line || "—")}</p></div>`,
              )
              .join("")}
          </div>
        </div>`
        : "";

      const communicationSection =
        communicationSlides.length > 0
          ? `<div style="margin-top:32px"><h2 style="color:${t.bg};font-size:20px;border border-bottom:2px solid ${t.bg};padding-bottom:6px;margin-bottom:16px">Communication — Slide Deck</h2>${communicationSlides
              .map(
                (
                  slide: { title: string; body: string; sources: string[] },
                  index: number,
                ) =>
                  `<div style="page-break-inside:avoid;border:1px solid #ddd;border border-radius:8px;padding:14px;margin-bottom:12px"><div style="color:${t.accent};font-size:10px;text-transform:uppercase;margin-bottom:6px">Slide ${index + 1}</div><h3 style="color:${t.bg};font-size:15px;margin:0 0 8px">${escapeHtml(slide.title)}</h3><p style="font-size:12px;line-height:1.5;white-space:pre-wrap;margin:0">${escapeHtml(slide.body)}</p>${slide.sources.length ? `<p style="font-size:9px;color:#666;margin:8px 0 0">Sources: ${slide.sources.map(escapeHtml).join(", ")}</p>` : ""}</div>`,
              )
              .join("")}</div>`
          : "";

      const htmlContent = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(engagement.company)} — Strategy Report</title>
<style>@media print{body{margin:0}}</style></head><body style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:800px;margin:0 auto;padding:40px;color:#333">
<div style="background:${t.bg};color:white;padding:40px;border border-radius:12px;margin-bottom:32px;text-align:center">
  <h1 style="margin:0 0 8px;font-size:28px">${escapeHtml(engagement.company)}</h1>
  <p style="margin:0;opacity:0.85;font-size:14px">Strategic Analysis — ${escapeHtml(engagement.industry)}</p>
  ${engagement.question ? `<p style="margin:12px 0 0;opacity:0.7;font-size:12px">${escapeHtml(engagement.question)}</p>` : ""}
  <p style="margin:16px 0 0;opacity:0.5;font-size:10px">${escapeHtml(now)} · Generated by mckinsead</p>
</div>
${scqaSection}${fwSections}${synthesisSection}${communicationSection}
<div style="text-align:center;color:#999;font-size:9px;margin-top:40px;padding-top:16px;border border-top:1px solid #eee">Generated by mckinsead — Agentic Strategy Cockpit</div>
</body></html>`;

      if (
        format === "marp" ||
        format === "slides-html" ||
        format === "slides-pdf"
      ) {
        if (communicationSlides.length === 0) {
          throw new Error(
            "Generate a communication slide deck before exporting slides.",
          );
        }
        const stem = deckFileStem(engagement.company);
        const download = (content: string, name: string, type: string) => {
          const blob = new Blob([content], { type });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = name;
          a.click();
          URL.revokeObjectURL(url);
        };
        if (format === "marp") {
          download(buildMarpMarkdown(marpInput), `${stem}.md`, "text/markdown");
        } else {
          const diagrams = await renderMermaidDiagrams(
            visuals
              .map(v => mermaidForVisual(v))
              .filter((d): d is string => Boolean(d)),
          );
          const html = buildStandaloneHtml(marpInput, diagrams);
          if (format === "slides-html") {
            download(html, `${stem}_slides.html`, "text/html");
          } else {
            const w = window.open("", "_blank");
            if (!w) {
              download(html, `${stem}_slides.html`, "text/html");
              throw new Error(
                "Pop-up blocked: downloaded the slide HTML instead — open it and print to PDF (one slide per page).",
              );
            }
            w.document.write(html);
            w.document.close();
            setTimeout(() => w.print(), 500);
          }
        }
      } else if (format === "pptx") {
        if (communicationSlides.length === 0) {
          throw new Error(
            "Generate a communication slide deck before exporting to PowerPoint.",
          );
        }
        await downloadStrategyPptx({
          company: engagement.company,
          industry: engagement.industry,
          question: engagement.question ?? undefined,
          slides: communicationSlides,
          theme,
          visuals,
          brand: {
            name: brandName.trim() || undefined,
            accent: brandAccent.trim() || undefined,
          },
        });
      } else if (format === "json") {
        const slideData = {
          title: engagement.company,
          subtitle: `Strategic Analysis — ${engagement.industry}`,
          question: engagement.question || "",
          date: now,
          scoping: scopingData || null,
          synthesis: synthesisData || null,
          slides: communicationSlides,
          frameworks: completedFrameworks.map(fw => ({
            name: frameworkLabels[fw.framework] || fw.framework,
            key: fw.framework,
            data: (() => {
              try {
                return JSON.parse(fw.data);
              } catch {
                return fw.data;
              }
            })(),
          })),
        };
        const blob = new Blob([JSON.stringify(slideData, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${engagement.company.replace(/\s+/g, "_")}_strategy_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (format === "pdf" || format === "html") {
        // Open in new window for print-to-PDF
        const w = window.open("", "_blank");
        if (w) {
          w.document.write(htmlContent);
          w.document.close();
          if (format === "pdf") {
            setTimeout(() => w.print(), 500);
          }
        }
      }
      // Funnel measurement (sprint 8): format only, no content.
      // Fire-and-forget — analytics must never break an export.
      void trackEvent({
        event: "deck_exported",
        engagementId,
        props: { format },
      }).catch(() => {});
    } catch (err) {
      console.error("Export failed:", err);
      setExportError(
        err instanceof Error ? err.message : "The strategy export failed.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <nav
        aria-label="Export sections"
        className="flex flex-wrap gap-2 text-sm"
      >
        {[
          ["#partner-review", "1 · Partner review"],
          ["#decision-memo", "2 · Decision memo"],
          ["#action-plan", "3 · 90-day plan"],
          ["#export-files", "4 · Export files"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="rounded-full border bg-card px-3 py-1.5 font-medium hover:bg-accent"
          >
            {label}
          </a>
        ))}
      </nav>
      <div id="partner-review" className="scroll-mt-6">
        <PartnerReviewPanel
          engagement={engagement}
          engagementId={engagementId}
        />
      </div>
      <div id="decision-memo" className="scroll-mt-6">
        <MemoPanel engagement={engagement} engagementId={engagementId} />
      </div>
      <div id="action-plan" className="scroll-mt-6">
        <ActionPlanPanel engagement={engagement} engagementId={engagementId} />
      </div>
      <Card id="export-files" className="scroll-mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="size-5 text-primary" /> Export
          </CardTitle>
          <CardDescription>
            Download the deck and report — PowerPoint, PDF, or lightweight
            Marp/Mermaid slides
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Export preview summary */}
          <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-2">
            <h4 className="font-semibold flex items-center gap-2">
              <CheckCircle2 className="size-4 text-success" /> Report Contents
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                {scopingData ? (
                  <Check className="size-3 text-success" />
                ) : (
                  <Minus className="size-3" />
                )}
                Problem framing (SCQA)
              </div>
              {completedFrameworks.map(fw => (
                <div key={fw.framework} className="flex items-center gap-1.5">
                  <Check className="size-3 text-success" />
                  {frameworkLabels[fw.framework] || fw.framework}
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                {synthesisData?.governingThought ? (
                  <Check className="size-3 text-success" />
                ) : (
                  <Minus className="size-3" />
                )}
                Answer first (pyramid synthesis)
              </div>
              <div className="flex items-center gap-1.5">
                {communicationSlides.length > 0 ? (
                  <Check className="size-3 text-success" />
                ) : (
                  <Minus className="size-3" />
                )}
                Communication Slides
              </div>
            </div>
          </div>

          {/* Deck critique linter (sprint 5): warn, don't block */}
          <div className="rounded-lg border p-4 text-sm space-y-2">
            <h4 className="font-semibold flex items-center gap-2">
              {lintCounts.errors > 0 ? (
                <XCircle className="size-4 text-destructive" />
              ) : lintCounts.warnings > 0 ? (
                <AlertTriangle className="size-4 text-warning" />
              ) : (
                <CheckCircle2 className="size-4 text-success" />
              )}
              Board-readiness check
              <span className="text-xs font-normal text-muted-foreground">
                {lintIssues.length === 0
                  ? "No issues found — action titles, so-whats and sources look good."
                  : `${lintCounts.errors} to fix · ${lintCounts.warnings} warnings · ${lintCounts.infos} tips. You can still export.`}
              </span>
            </h4>
            {lintIssues.slice(0, 8).map((issue, i) => (
              <div
                key={`${issue.rule}-${issue.slideIndex ?? "deck"}-${i}`}
                className="flex gap-2 text-xs"
              >
                {issue.severity === "error" ? (
                  <XCircle className="size-3.5 shrink-0 text-destructive" />
                ) : issue.severity === "warning" ? (
                  <AlertTriangle className="size-3.5 shrink-0 text-warning" />
                ) : (
                  <Info className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <p>
                  <span className="font-medium">{issue.message}</span>{" "}
                  <span className="text-muted-foreground">{issue.fix}</span>
                </p>
              </div>
            ))}
            {lintIssues.length > 8 && (
              <p className="text-xs text-muted-foreground">
                …and {lintIssues.length - 8} more.
              </p>
            )}
            {visuals.length > 0 && (
              <p className="text-xs text-muted-foreground">
                PowerPoint will include {visuals.length} appendix visual
                {visuals.length === 1 ? "" : "s"} from your framework data
                (estimates labelled on-slide).
              </p>
            )}
          </div>

          <Button
            className="w-full gap-2"
            size="lg"
            disabled={exporting || communicationSlides.length === 0}
            onClick={() => {
              setFormat("pptx");
              void handleExportWith("pptx");
            }}
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Download PowerPoint deck
          </Button>

          <div className="grid md:grid-cols-2 gap-4">
            {[
              {
                id: "pdf",
                label: "PDF Report",
                desc: "Print-ready strategy report",
                icon: "fa-solid fa-file-pdf",
              },
              {
                id: "html",
                label: "HTML Report",
                desc: "Browser-based, shareable",
                icon: "fa-solid fa-globe",
              },
              {
                id: "pptx",
                label: "PowerPoint (.pptx)",
                desc: "Editable presentation deck",
                icon: "fa-solid fa-file-powerpoint",
              },
              {
                id: "marp",
                label: "Marp Markdown (.md)",
                desc: "Lightweight slides: Markdown + Mermaid + CSS",
                icon: "fa-solid fa-file-lines",
              },
              {
                id: "slides-html",
                label: "Slides HTML",
                desc: "Self-contained deck, diagrams rendered",
                icon: "fa-solid fa-display",
              },
              {
                id: "slides-pdf",
                label: "Slides PDF",
                desc: "Print stylesheet, one 16:9 slide per page",
                icon: "fa-solid fa-file-pdf",
              },
              {
                id: "json",
                label: "Structured JSON",
                desc: "Slide and framework data",
                icon: "fa-solid fa-code",
              },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={`border rounded-lg p-4 text-left transition-colors ${format === f.id ? "border border-primary bg-primary/5" : "hover:bg-muted/50"}`}
              >
                <div className="text-2xl mb-2">
                  <FaIcon icon={f.icon} />
                </div>
                <h4 className="font-semibold text-sm">{f.label}</h4>
                <p className="text-xs text-muted-foreground">{f.desc}</p>
              </button>
            ))}
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Theme</Label>
            <Select
              value={theme}
              onValueChange={value => {
                if (
                  value === "navy" ||
                  value === "minimal" ||
                  value === "dark"
                ) {
                  setTheme(value);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="navy">Navy (Classic McKinsey)</SelectItem>
                <SelectItem value="minimal">Minimal</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Your brand on the deck</Label>
            <div className="grid md:grid-cols-[1fr_auto_auto] gap-2">
              <Input
                placeholder="Company / logo text (defaults to engagement company)"
                value={brandName}
                onChange={e => setBrandName(e.target.value)}
                maxLength={60}
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Accent colour"
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(brandAccent)
                      ? brandAccent
                      : /^[0-9a-fA-F]{6}$/.test(brandAccent)
                        ? `#${brandAccent}`
                        : "#c6a15b"
                  }
                  onChange={e => setBrandAccent(e.target.value)}
                />
                <Input
                  className="w-28"
                  placeholder="#C6A15B"
                  value={brandAccent}
                  onChange={e => setBrandAccent(e.target.value)}
                  maxLength={7}
                />
              </div>
              <Button variant="outline" onClick={() => void saveBrand()}>
                {brandSaved ? "Saved ✓" : "Save brand"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Shown on the cover and footers, saved to your account. Text and
              colour only — logo image upload is not supported yet.
            </p>
          </div>

          <Button
            className="w-full gap-2"
            variant="ghost"
            disabled={communicationSlides.length === 0}
            onClick={() => setShowPreview(v => !v)}
          >
            {showPreview
              ? "Hide slide preview"
              : "Preview slides (Markdown + Mermaid + CSS)"}
          </Button>
          {showPreview && communicationSlides.length > 0 && (
            <MarpPreview input={marpInput} />
          )}

          <Button
            className="w-full gap-2"
            size="lg"
            variant="outline"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {exporting ? "Generating..." : `Export as ${format.toUpperCase()}`}
          </Button>

          {exportError && (
            <p className="text-sm text-destructive" role="alert">
              {exportError}
            </p>
          )}

          {completedFrameworks.length === 0 && (
            <p className="text-xs text-warning text-center">
              ⚠️ No framework data generated yet. Go to the Diagnose stage and
              generate analyses first.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
