import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/i18n";
import { buildDeckSlides, deckColors, type MarpDeckInput } from "./marpDeck";

/**
 * Render Mermaid sources to inline SVG. Mermaid is heavy, so it is
 * dynamically imported only when a preview or HTML export needs it —
 * it never lands in the main bundle. Failures degrade to showing the
 * diagram source instead of breaking the export.
 */
export async function renderMermaidDiagrams(
  sources: string[],
): Promise<Map<string, string>> {
  const rendered = new Map<string, string>();
  const unique = [...new Set(sources.filter(Boolean))];
  if (unique.length === 0) return rendered;
  try {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "neutral",
    });
    for (const [index, source] of unique.entries()) {
      try {
        const { svg } = await mermaid.render(
          `mckinsead-diagram-${index}-${Math.random().toString(36).slice(2, 8)}`,
          source,
        );
        rendered.set(source, svg);
      } catch {
        // Leave unrendered: caller falls back to the diagram source.
      }
    }
  } catch {
    // Mermaid failed to load: preview/HTML still work without diagrams.
  }
  return rendered;
}

/** In-app 16:9 slide preview using the same model as the exports. */
export function MarpPreview({ input }: { input: MarpDeckInput }) {
  const { t } = useLanguage();
  const slides = useMemo(() => buildDeckSlides(input), [input]);
  const colors = deckColors(input);
  const [diagrams, setDiagrams] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const sources = slides
      .map(s => s.mermaid)
      .filter((s): s is string => Boolean(s));
    if (sources.length === 0) return;
    setLoading(true);
    void renderMermaidDiagrams(sources).then(rendered => {
      if (!cancelled) {
        setDiagrams(rendered);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [slides]);

  return (
    <div className="space-y-4">
      {loading && (
        <p className="text-xs text-muted-foreground">
          {t("common.renderingDiagrams")}
        </p>
      )}
      {slides.map((slide, index) => (
        <div
          key={`${slide.kind}-${index}`}
          className="relative aspect-video w-full overflow-hidden rounded-lg border p-[4%] shadow-sm"
          style={{ background: colors.bg, color: colors.text }}
        >
          {slide.kind === "cover" ? (
            <div className="flex h-full flex flex-col justify-center">
              <h3
                className="text-2xl font-bold leading-tight md:text-4xl"
                style={{ color: colors.primary }}
              >
                {slide.title}
              </h3>
              {slide.subtitle && (
                <p
                  className="mt-3 whitespace-pre-line text-sm md:text-lg"
                  style={{ color: colors.muted }}
                >
                  {slide.subtitle}
                </p>
              )}
            </div>
          ) : (
            <>
              <h3
                className="border border-b-[3px] pb-2 text-lg font-bold leading-snug md:text-2xl"
                style={{ color: colors.primary, borderColor: colors.accent }}
              >
                {slide.title}
              </h3>
              {slide.mermaid &&
                (diagrams.get(slide.mermaid) ? (
                  <div
                    className="mt-3 [&_svg]:max-h-64 [&_svg]:w-auto [&_svg]:max-w-full"
                    // Mermaid SVG from sanitised labels, securityLevel strict.
                    dangerouslySetInnerHTML={{
                      __html: diagrams.get(slide.mermaid) ?? "",
                    }}
                  />
                ) : (
                  <pre
                    className="mt-3 whitespace-pre-wrap text-xs"
                    style={{ color: colors.muted }}
                  >
                    {slide.mermaid}
                  </pre>
                ))}
              {slide.bullets.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed md:text-base">
                  {slide.bullets.map((bullet, i) => (
                    <li key={i}>{bullet}</li>
                  ))}
                </ul>
              )}
              {slide.footnotes.length > 0 && (
                <p
                  className="mt-3 text-xs md:text-xs"
                  style={{ color: colors.muted }}
                >
                  {slide.footnotes.join(" · ")}
                </p>
              )}
            </>
          )}
          <span
            className="absolute bottom-2 right-3 text-xs"
            style={{ color: colors.muted }}
          >
            {index + 1} / {slides.length}
          </span>
        </div>
      ))}
    </div>
  );
}
