/**
 * Client-side PDF text extraction for engagement sources (sprint 6).
 * Uses pdfjs-dist, dynamically imported so the parser only loads when
 * a user actually uploads a PDF. Extracted text then follows the same
 * path as text-file uploads (2 MB file cap in SourcesPanel, source
 * truncation server-side).
 */

/** Join per-page text items into readable plain text (pure, tested). */
export function joinPdfPages(pages: string[][]): string {
  return pages
    .map((items, index) => {
      const body = items
        .map(item => item.trim())
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      return body ? `[Page ${index + 1}]\n${body}` : "";
    })
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url"))
    .default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const data = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: string[][] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(
      content.items
        .map(item => ("str" in item ? item.str : ""))
        .filter(Boolean),
    );
  }
  const text = joinPdfPages(pages);
  if (!text) {
    throw new Error(
      `${file.name} contains no extractable text (scanned PDFs need OCR — paste the text instead).`,
    );
  }
  return text;
}
