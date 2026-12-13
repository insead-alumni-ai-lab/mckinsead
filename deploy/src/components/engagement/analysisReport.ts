export interface AnalysisTest {
  id: string;
  title: string;
  group?: string;
  method?: string;
  steps: string[];
  dataSources?: string;
  metrics?: string;
  support?: string;
  reject?: string;
  dataGaps?: string;
}

export interface AnalysisReport {
  title: string;
  prioritizationLogic?: string;
  dataGapFlag?: string;
  tests: AnalysisTest[];
}

export function parseAnalysisInputs(
  value?: string | null,
): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function parseTestHeading(line: string): { id: string; title: string } | null {
  const heading = stripInlineMarkdown(line.replace(/^#{1,6}\s*/, "")).replace(
    /^\d+\.\s*/,
    "",
  );
  const match = heading.match(
    /^(?:Test\s+)?(H\d+(?:\.\d+)+)\s*[:–—-]\s*(.+)$/i,
  );
  return match ? { id: match[1].toUpperCase(), title: match[2].trim() } : null;
}

function fieldForLabel(label: string): keyof AnalysisTest | null {
  const normalized = label.toLowerCase().replace(/\s+/g, " ").trim();
  if (normalized === "analysis method" || normalized === "method")
    return "method";
  if (normalized === "steps" || normalized === "execution steps")
    return "steps";
  if (normalized === "required data sources" || normalized === "data sources")
    return "dataSources";
  if (normalized === "metrics" || normalized === "key metrics")
    return "metrics";
  if (/^support(?:\s+h\d+(?:\.\d+)?)?$/.test(normalized)) return "support";
  if (/^reject(?:\s+h\d+(?:\.\d+)?)?$/.test(normalized)) return "reject";
  if (normalized === "data gap" || normalized === "data gaps")
    return "dataGaps";
  return null;
}

function collectFields(lines: string[]): Partial<AnalysisTest> {
  const values: Partial<Record<keyof AnalysisTest, string[]>> = {};
  let currentField: keyof AnalysisTest | null = null;

  for (const line of lines) {
    const labelMatch = line.match(
      /^\s*(?:[-*]\s*)?(?:🟡\s*)?\*\*([^*]+):\*\*\s*(.*)$/,
    );
    if (labelMatch) {
      currentField = fieldForLabel(labelMatch[1]);
      if (currentField) {
        values[currentField] ??= [];
        if (labelMatch[2]) values[currentField]?.push(labelMatch[2].trim());
      }
      continue;
    }

    if (currentField && line.trim()) values[currentField]?.push(line.trim());
  }

  const rawSteps = values.steps?.join("\n") ?? "";
  const steps: string[] = [];
  for (const line of rawSteps.split("\n")) {
    const step = line.trim().match(/^(?:\d+[.)]|[-*])\s+(.+)$/);
    if (step) steps.push(step[1]);
    else if (line.trim() && steps.length > 0) {
      steps[steps.length - 1] += ` ${line.trim()}`;
    } else if (line.trim()) {
      steps.push(line.trim());
    }
  }

  const textField = (field: keyof AnalysisTest) =>
    values[field]?.join(" ").trim() || undefined;

  return {
    method: textField("method"),
    steps,
    dataSources: textField("dataSources"),
    metrics: textField("metrics"),
    support: textField("support"),
    reject: textField("reject"),
    dataGaps: textField("dataGaps"),
  };
}

function extractIntroField(lines: string[], label: string): string | undefined {
  const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const line of lines) {
    const match = line.match(
      new RegExp(
        `^\\s*(?:[-*]\\s*)?\\*\\*${escapedLabel}:\\*\\*\\s*(.*)$`,
        "i",
      ),
    );
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

export function parseAnalysisReport(markdown: string): AnalysisReport {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const headings = lines
    .map((line, index) => {
      if (!/^#{1,6}\s/.test(line)) return null;
      const parsed = parseTestHeading(line);
      return { index, parsed, line };
    })
    .filter(
      (heading): heading is NonNullable<typeof heading> => heading !== null,
    );
  const testHeadings = headings.filter(heading => heading.parsed !== null);
  const firstTestIndex = testHeadings[0]?.index ?? lines.length;
  const introLines = lines.slice(0, firstTestIndex);
  const title =
    headings
      .find(heading => heading.index < firstTestIndex)
      ?.line.replace(/^#{1,6}\s*/, "") ??
    lines.find(line => line.trim()) ??
    "Strategic analysis";

  let group: string | undefined;
  const tests = testHeadings.map((heading, index) => {
    const previousTestIndex = testHeadings[index - 1]?.index ?? -1;
    const groupHeading = headings
      .filter(
        candidate =>
          candidate.index > previousTestIndex &&
          candidate.index < heading.index &&
          candidate.parsed === null,
      )
      .at(-1);
    if (groupHeading) {
      group = stripInlineMarkdown(groupHeading.line.replace(/^#{1,6}\s*/, ""));
    }

    const nextTestIndex = testHeadings[index + 1]?.index ?? lines.length;
    const fields = collectFields(lines.slice(heading.index + 1, nextTestIndex));
    return {
      ...heading.parsed!,
      group,
      steps: fields.steps ?? [],
      method: fields.method,
      dataSources: fields.dataSources,
      metrics: fields.metrics,
      support: fields.support,
      reject: fields.reject,
      dataGaps: fields.dataGaps,
    };
  });

  return {
    title: stripInlineMarkdown(title),
    prioritizationLogic: extractIntroField(introLines, "Prioritization Logic"),
    dataGapFlag: extractIntroField(introLines, "Data Gap Flag"),
    tests,
  };
}

export function validateAnalysisRevision(
  previousMarkdown: string,
  updatedMarkdown: string,
): string {
  if (!updatedMarkdown.trim()) {
    throw new Error(
      "The updated analysis was empty. Your previous analysis was kept.",
    );
  }

  const previous = parseAnalysisReport(previousMarkdown);
  if (previous.tests.length === 0) return updatedMarkdown;

  const updated = parseAnalysisReport(updatedMarkdown);
  const updatedById = new Map(updated.tests.map(test => [test.id, test]));
  const missingIntroContent =
    (previous.prioritizationLogic && !updated.prioritizationLogic) ||
    (previous.dataGapFlag && !updated.dataGapFlag);
  const missing = previous.tests
    .filter(test => {
      const revision = updatedById.get(test.id);
      return (
        !revision ||
        (test.method && !revision.method) ||
        (test.steps.length > 0 && revision.steps.length < test.steps.length) ||
        (test.dataSources && !revision.dataSources) ||
        (test.metrics && !revision.metrics) ||
        (test.support && !revision.support) ||
        (test.reject && !revision.reject) ||
        (test.dataGaps && !revision.dataGaps)
      );
    })
    .map(test => test.id);

  if (missingIntroContent || missing.length > 0) {
    const omittedContent = [
      missingIntroContent ? "report overview" : "",
      missing.length > 0 ? missing.join(", ") : "",
    ].filter(Boolean);
    throw new Error(
      `The updated analysis omitted existing content for ${omittedContent.join(", ")}. Your previous analysis was kept.`,
    );
  }

  return updatedMarkdown;
}
