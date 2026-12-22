interface HypothesisNode {
  id: string;
  text: string;
  status: string;
  evidence?: string;
  priority?: string;
  children: unknown[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describeNode(value: unknown, fallbackId: string): string[] {
  if (!isRecord(value)) return [];

  const node: HypothesisNode = {
    id: typeof value.id === "string" ? value.id : fallbackId,
    text: typeof value.text === "string" ? value.text : "",
    status:
      typeof value.status === "string" ? value.status.toLowerCase() : "open",
    evidence: typeof value.evidence === "string" ? value.evidence : undefined,
    priority: typeof value.priority === "string" ? value.priority : undefined,
    children: Array.isArray(value.children) ? value.children : [],
  };
  const status = ["open", "testing", "confirmed", "rejected"].includes(
    node.status,
  )
    ? node.status.toUpperCase()
    : "OPEN";
  const lines = [`- ${node.id} [${status}]: ${node.text}`];
  if (node.evidence) lines.push(`  Evidence: ${node.evidence}`);
  if (node.priority) lines.push(`  Priority: ${node.priority}`);

  node.children.forEach((child, index) => {
    lines.push(
      ...describeNode(child, `${node.id}.${index + 1}`).map(
        line => `  ${line}`,
      ),
    );
  });
  return lines;
}

export function formatHypothesesForAnalysis(
  hypothesisData?: string | null,
): string {
  if (!hypothesisData) return "No saved hypothesis tree.";

  try {
    const parsed: unknown = JSON.parse(hypothesisData);
    if (!Array.isArray(parsed)) return "No saved hypothesis tree.";
    const formatted = parsed.flatMap((node, index) =>
      describeNode(node, `H${index + 1}`),
    );
    return formatted.length > 0
      ? formatted.join("\n")
      : "No saved hypothesis tree.";
  } catch {
    return "Saved hypothesis tree could not be read.";
  }
}
