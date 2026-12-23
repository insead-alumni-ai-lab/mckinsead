/**
 * Sources panel (sprint 4) — attach evidence to an engagement.
 * Uploads are files read in the browser (.txt/.md/.csv/.json, and
 * PDFs extracted client-side with pdfjs-dist) or pasted text. Generation cites attached
 * sources as [S1], [S2], … and labels unsourced figures as
 * estimates (see convex/evidence.ts).
 */
import { useAction, useMutation, useQuery } from "convex/react";
import {
  BookOpenCheck,
  ChevronDown,
  ChevronRight,
  FileText,
  Globe,
  Loader2,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

const ACCEPTED =
  ".txt,.md,.markdown,.csv,.json,.log,.pdf,text/plain,text/markdown,text/csv,application/json,application/pdf";
const MAX_FILE_BYTES = 2_000_000;

export function SourcesPanel({
  engagementId,
  canEdit = true,
}: {
  engagementId: Id<"engagements">;
  /** Viewers/commenters see sources but cannot add/remove/research. */
  canEdit?: boolean;
}) {
  const sources = useQuery(api.sources.list, { engagementId });
  const research = useQuery(api.sources.researchStatus, {});
  const addSource = useMutation(api.sources.add);
  const runWebResearch = useAction(api.sources.runWebResearch);
  const [researchQuery, setResearchQuery] = useState("");
  const [researchNote, setResearchNote] = useState("");
  const removeSource = useMutation(api.sources.remove);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pasteName, setPasteName] = useState("");
  const [pasteText, setPasteText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const count = sources?.length ?? 0;

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (file.size > MAX_FILE_BYTES) {
          throw new Error(
            `${file.name} is too large (max ${MAX_FILE_BYTES / 1_000_000} MB of text).`,
          );
        }
        const isPdf =
          file.type === "application/pdf" ||
          file.name.toLowerCase().endsWith(".pdf");
        const text = isPdf
          ? await (await import("@/lib/pdfText")).extractPdfText(file)
          : await file.text();
        if (!text.trim()) throw new Error(`${file.name} contains no text.`);
        await addSource({
          engagementId,
          name: file.name,
          kind: "upload",
          text,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleResearch() {
    setBusy(true);
    setError("");
    setResearchNote("");
    try {
      const result = await runWebResearch({
        engagementId,
        query: researchQuery.trim() || undefined,
      });
      if (result.success) {
        setResearchNote(result.message);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Web research failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePaste() {
    setBusy(true);
    setError("");
    try {
      await addSource({
        engagementId,
        name: pasteName.trim() || "Pasted notes",
        kind: "paste",
        text: pasteText,
      });
      setPasteName("");
      setPasteText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add source.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="py-3">
        <button
          type="button"
          className="flex items-center gap-2 text-left"
          onClick={() => setOpen(value => !value)}
        >
          {open ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}
          <BookOpenCheck className="size-4 text-primary" />
          <CardTitle className="text-sm">
            Sources &amp; evidence
            {count > 0 ? ` (${count} attached)` : ""}
          </CardTitle>
          {count === 0 && (
            <Badge variant="outline" className="text-[10px]">
              figures will be labelled estimates
            </Badge>
          )}
        </button>
      </CardHeader>
      {open && (
        <CardContent className="space-y-4 pt-0">
          <p className="text-xs text-muted-foreground">
            Attach reports, exports or notes and generation will cite them as
            [S1], [S2], … Anything without a source is labelled an estimate or a
            data gap — never presented as fact. Text files (.txt, .md, .csv,
            .json) and PDFs up to 2 MB; scanned PDFs without text need paste.
          </p>

          {sources && sources.length > 0 && (
            <ul className="space-y-1.5">
              {sources.map((source, index) => (
                <li
                  key={source._id}
                  className="flex items-center gap-2 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-xs"
                >
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    S{index + 1}
                  </Badge>
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="flex-1 truncate font-medium">
                    {source.name}
                  </span>
                  {source.kind === "web" && (
                    <Badge variant="outline" className="shrink-0 text-[9px]">
                      web
                    </Badge>
                  )}
                  <span className="shrink-0 text-muted-foreground">
                    {source.charCount.toLocaleString()} chars
                    {source.truncated ? " (truncated)" : ""}
                  </span>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-6 shrink-0"
                      title={`Remove ${source.name}`}
                      onClick={() =>
                        void removeSource({ sourceId: source._id }).catch(err =>
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Could not remove source.",
                          ),
                        )
                      }
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canEdit && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept={ACCEPTED}
                  multiple
                  className="hidden"
                  onChange={event => void handleFiles(event.target.files)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  {busy ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Upload className="size-3" />
                  )}
                  Upload text files
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  Re-run generation after adding sources to get citations.
                </span>
              </div>

              <div className="space-y-2">
                <Input
                  placeholder="Name for pasted source (e.g. Q3 board pack)"
                  value={pasteName}
                  onChange={event => setPasteName(event.target.value)}
                  className="text-sm"
                />
                <Textarea
                  placeholder="Paste source text here…"
                  value={pasteText}
                  onChange={event => setPasteText(event.target.value)}
                  className="min-h-24 text-sm"
                />
                <Button
                  size="sm"
                  className="text-xs"
                  disabled={busy || !pasteText.trim()}
                  onClick={() => void handlePaste()}
                >
                  Add pasted source
                </Button>
              </div>
            </>
          )}

          {research?.configured && canEdit && (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                <Globe className="size-3.5 text-primary" /> Web research (
                {research.provider})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Optional query — defaults to your strategic question"
                  value={researchQuery}
                  onChange={event => setResearchQuery(event.target.value)}
                  className="min-w-56 flex-1 text-sm"
                />
                <Button
                  size="sm"
                  className="gap-1.5 text-xs"
                  disabled={busy}
                  onClick={() => void handleResearch()}
                >
                  {busy ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Globe className="size-3" />
                  )}
                  Research the web
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Results attach as citable sources above. Only runs when you
                click — no automatic searches.
              </p>
              {researchNote && (
                <p className="text-[11px] text-muted-foreground" role="status">
                  {researchNote}
                </p>
              )}
            </div>
          )}

          {error && (
            <p
              className="flex items-center gap-1.5 text-xs text-destructive"
              role="alert"
            >
              <TriangleAlert className="size-3.5" /> {error}
            </p>
          )}
          {research && (
            <p className="text-[11px] text-muted-foreground">
              {research.message}
            </p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

interface Citation {
  claim?: string;
  source?: string;
  snippet?: string;
}

/**
 * Citations + estimates attached to a generated framework
 * (top-level "citations"/"estimates" fields, sprint 4).
 * Renders nothing for older/sample data without them.
 */
export function FrameworkEvidence({
  data,
}: {
  data?: { status: string; data: string } | null;
}) {
  if (!data || data.status !== "done") return null;
  let citations: Citation[] = [];
  let estimates: string[] = [];
  try {
    const parsed = JSON.parse(data.data) as Record<string, unknown>;
    if (Array.isArray(parsed.citations)) {
      citations = parsed.citations.filter(
        (item): item is Citation => typeof item === "object" && item !== null,
      );
    }
    if (Array.isArray(parsed.estimates)) {
      estimates = parsed.estimates.filter(
        (item): item is string => typeof item === "string",
      );
    }
  } catch {
    return null;
  }
  if (citations.length === 0 && estimates.length === 0) return null;

  return (
    <Card>
      <CardContent className="space-y-3 py-3">
        {citations.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
              <BookOpenCheck className="size-3.5 text-primary" /> Sources cited
            </p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {citations.map((citation, index) => (
                <li key={index}>
                  <span className="font-medium text-foreground">
                    {citation.source ?? "Source"}
                  </span>
                  {citation.claim ? ` — ${citation.claim}` : ""}
                  {citation.snippet ? (
                    <span className="italic"> “{citation.snippet}”</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
        {estimates.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
              <TriangleAlert className="size-3.5 text-amber-500" /> Estimates —
              no source attached
            </p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {estimates.map((estimate, index) => (
                <li key={index} className="flex items-start gap-1.5">
                  <Badge
                    variant="outline"
                    className="mt-px shrink-0 text-[9px]"
                  >
                    estimate
                  </Badge>
                  <span>{estimate}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
