import { useMutation, useQuery } from "convex/react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  MessageSquare,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChatSidebar } from "@/components/ChatSidebar";
import { AutopilotPanel } from "@/components/engagement/AutopilotPanel";
import { ExportPanel } from "@/components/engagement/ExportPanel";
import {
  AnsoffCanvas,
  BcgCanvas,
  GenerateAllButton,
  PestelCanvas,
  Porter5Canvas,
  RootCauseCanvas,
  SipocCanvas,
  SwotCanvas,
  ValueChainCanvas,
} from "@/components/engagement/FrameworkCanvases";
import { HypothesisPanel } from "@/components/engagement/HypothesisPanel";
import { ScopingPanel } from "@/components/engagement/ScopingPanel";
import { SharePanel } from "@/components/engagement/SharePanel";
import {
  FrameworkEvidence,
  SourcesPanel,
} from "@/components/engagement/SourcesPanel";
import {
  AnalysisPanel,
  CommunicationPanel,
  SynthesisPanel,
} from "@/components/engagement/StagePanels";
// Extracted sub-components (#5 — EngagementPage split)
import {
  type FrameworkTab,
  parseApprovedGates,
  type Stage,
} from "@/components/engagement/types";
import { AppIcon, ICON } from "@/components/AppIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

// ─── Stage config ─────────────────────────────────────────────────────────────

const STAGES: Array<{ id: Stage; label: string; icon: string; gate?: string }> =
  [
    { id: "scoping", label: "Scope", icon: ICON.scope, gate: "G1" },
    { id: "frameworks", label: "Diagnose", icon: ICON.diagnose, gate: "G2" },
    {
      id: "hypothesis",
      label: "Hypothesize",
      icon: ICON.hypothesize,
      gate: "G3",
    },
    { id: "analysis", label: "Analyze", icon: ICON.analyze },
    { id: "synthesis", label: "Synthesize", icon: ICON.synthesize, gate: "G4" },
    {
      id: "communication",
      label: "Communicate",
      icon: ICON.communicate,
      gate: "G5",
    },
    { id: "export", label: "Export", icon: ICON.export },
  ];

const FRAMEWORK_TABS: Array<{ id: FrameworkTab; label: string; icon: string }> =
  [
    { id: "swot", label: "SWOT", icon: ICON.swot },
    { id: "pestel", label: "PESTEL", icon: ICON.pestel },
    { id: "porter5", label: "Porter's 5", icon: ICON.porter5 },
    { id: "bcg", label: "BCG", icon: ICON.bcg },
    { id: "ansoff", label: "Ansoff", icon: ICON.ansoff },
    { id: "sipoc", label: "SIPOC", icon: ICON.sipoc },
    { id: "value_chain", label: "Value Chain", icon: ICON.valueChain },
    { id: "root_cause", label: "Root Cause", icon: ICON.rootCause },
  ];

// ─── Main Engagement Page ─────────────────────────────────────────────────────

export function EngagementPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const engagementId = id as Id<"engagements">;
  const [currentStage, setCurrentStage] = useState<Stage>("scoping");
  const [activeFramework, setActiveFramework] = useState<FrameworkTab>("swot");
  const [chatOpen, setChatOpen] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [versionLabel, setVersionLabel] = useState("");
  const [savingVersion, setSavingVersion] = useState(false);
  const [stageNavigationError, setStageNavigationError] = useState("");
  const [showAutopilot, setShowAutopilot] = useState(false);
  const [showShare, setShowShare] = useState(false);

  // ─── Load engagement from Convex ─────────────────────────
  const engagement = useQuery(api.engagements.get, { id: engagementId });
  const myRole = useQuery(api.collaboration.myRole, { engagementId });
  const canEdit = myRole === "owner" || myRole === "editor";
  const canComment = canEdit || myRole === "commenter";
  const isOwner = myRole === "owner";
  const frameworkDataList = useQuery(api.frameworkData.listByEngagement, {
    engagementId,
  });
  const versions = useQuery(api.audit.listVersions, { engagementId });
  const initializeFrameworks = useMutation(api.frameworkData.initializeAll);
  const updateStage = useMutation(api.engagements.updateStage);
  const saveVersion = useMutation(api.audit.saveVersion);
  const restoreVersion = useMutation(api.audit.restoreVersion);

  // Initialize frameworks on first load
  useEffect(() => {
    if (
      canEdit &&
      engagement &&
      frameworkDataList &&
      frameworkDataList.length === 0
    ) {
      initializeFrameworks({ engagementId });
    }
  }, [engagement?._id, frameworkDataList?.length, canEdit]);

  // Sync stage from engagement
  useEffect(() => {
    if (!engagement?.stage) return;
    const stageIndex = STAGES.findIndex(stage => stage.id === engagement.stage);
    const approvedGates = new Set(parseApprovedGates(engagement.gatesApproved));
    const requiredGates = [
      ...(stageIndex >= 1 ? ["G1"] : []),
      ...(stageIndex >= 3 ? ["G3"] : []),
      ...(stageIndex >= 5 ? ["G4"] : []),
      ...(stageIndex >= 6 ? ["G5"] : []),
    ];
    const missingGate = requiredGates.find(gate => !approvedGates.has(gate));
    if (missingGate) {
      const returnStage: Record<string, Stage> = {
        G1: "scoping",
        G3: "hypothesis",
        G4: "synthesis",
        G5: "communication",
      };
      const stage = returnStage[missingGate];
      setCurrentStage(stage);
      if (canEdit && engagement.stage !== stage) {
        void updateStage({
          id: engagementId,
          stage,
          progress: engagement.progress,
        }).catch(err => {
          setStageNavigationError(
            err instanceof Error
              ? err.message
              : "Could not return to the stage that needs approval.",
          );
        });
      }
      return;
    }

    setCurrentStage(engagement.stage as Stage);
    setStageNavigationError("");
  }, [
    engagement?.stage,
    engagement?.gatesApproved,
    engagement?.progress,
    engagementId,
    updateStage,
  ]);

  // Get framework data by type
  const getFrameworkData = useCallback(
    (fw: string) => {
      return frameworkDataList?.find(f => f.framework === fw);
    },
    [frameworkDataList],
  );

  // Count completed frameworks
  const completedFrameworks =
    frameworkDataList?.filter(f => f.status === "done").length ?? 0;
  const generatingFrameworks =
    frameworkDataList?.filter(f => f.status === "generating").length ?? 0;

  const autopilotEnabled = (() => {
    try {
      return engagement?.autopilotData
        ? (JSON.parse(engagement.autopilotData) as { enabled?: boolean })
            .enabled === true
        : false;
    } catch {
      return false;
    }
  })();

  const handleStageChange = async (stage: Stage) => {
    if (!canEdit) {
      // Viewers/commenters browse locally without moving the
      // engagement's stage for everyone else.
      setStageNavigationError("");
      setCurrentStage(stage);
      return;
    }
    const stageIndex = STAGES.findIndex(s => s.id === stage);
    const approvedGates = new Set(
      parseApprovedGates(engagement?.gatesApproved),
    );
    const requiredGates = [
      ...(stageIndex >= 1 ? ["G1"] : []),
      ...(stageIndex >= 3 ? ["G3"] : []),
      ...(stageIndex >= 5 ? ["G4"] : []),
      ...(stageIndex >= 6 ? ["G5"] : []),
    ];
    const missingGate = requiredGates.find(gate => !approvedGates.has(gate));
    if (missingGate) {
      setStageNavigationError(
        `Approve ${missingGate} before proceeding to ${stage}.`,
      );
      return;
    }

    const progress = Math.round(((stageIndex + 1) / STAGES.length) * 100);
    setStageNavigationError("");
    try {
      await updateStage({
        id: engagementId,
        stage,
        progress: Math.max(engagement?.progress ?? 0, progress),
      });
      setCurrentStage(stage);
    } catch (err) {
      setStageNavigationError(
        err instanceof Error
          ? err.message
          : "Could not change the engagement stage.",
      );
    }
  };

  if (!engagement) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading engagement"
      >
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start gap-3 sm:items-center sm:gap-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to dashboard"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{engagement.company}</h1>
          <p className="text-sm text-muted-foreground">
            {engagement.industry}
            {engagement.question ? ` — ${engagement.question}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            {STAGES.find(s => s.id === currentStage)?.label || currentStage}
          </Badge>
          {myRole && myRole !== "owner" && (
            <Badge variant="outline" className="capitalize">
              Shared · {myRole}
            </Badge>
          )}
          {isOwner && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setShowShare(true)}
            >
              <Share2 className="size-3" />
              Share
            </Button>
          )}
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setShowAutopilot(true)}
            >
              <Sparkles className="size-3" />
              Autopilot
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setShowVersions(true)}
          >
            <History className="size-3" />
            Versions
            {versions && versions.length > 0 ? ` (${versions.length})` : ""}
          </Button>
        </div>
      </div>

      {/* Version Management Dialog */}
      <Dialog open={showVersions} onOpenChange={setShowVersions}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="size-5" />
              Version History
            </DialogTitle>
            <DialogDescription>
              Save snapshots of your engagement and restore previous versions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Version label (optional)"
                value={versionLabel}
                onChange={e => setVersionLabel(e.target.value)}
                className="text-sm"
              />
              <Button
                size="sm"
                className="gap-1.5 shrink-0"
                disabled={savingVersion || !canEdit}
                onClick={async () => {
                  setSavingVersion(true);
                  try {
                    await saveVersion({
                      engagementId,
                      label: versionLabel || undefined,
                    });
                    setVersionLabel("");
                  } catch (err) {
                    console.error("Save version failed:", err);
                  } finally {
                    setSavingVersion(false);
                  }
                }}
              >
                {savingVersion ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Save className="size-3" />
                )}
                Save
              </Button>
            </div>
            <Separator />
            <div className="max-h-[240px] overflow-y-auto space-y-2">
              {(!versions || versions.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No versions saved yet. Save a snapshot to track your progress.
                </p>
              )}
              {versions?.map(ver => (
                <div
                  key={ver._id}
                  className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div>
                    <div className="text-sm font-medium">{ver.label}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="size-2.5" />
                      {new Date(ver.createdAt).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-xs"
                    disabled={!canEdit}
                    onClick={async () => {
                      if (
                        confirm(
                          `Restore "${ver.label}"? Current unsaved changes will be overwritten.`,
                        )
                      ) {
                        await restoreVersion({
                          engagementId,
                          versionId: ver._id as Id<"engagementVersions">,
                        });
                        setShowVersions(false);
                      }
                    }}
                  >
                    <RotateCcw className="size-3" />
                    Restore
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersions(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SharePanel
        engagementId={engagementId}
        open={showShare}
        onOpenChange={setShowShare}
      />

      {myRole && !canEdit && (
        <Card>
          <CardContent className="py-3 text-sm text-muted-foreground">
            {myRole === "viewer"
              ? "You're viewing this engagement read-only. You can browse every stage and export the deck; ask the owner for editor access to make changes."
              : "You can view, export and chat on this engagement. Ask the owner for editor access to change the work or run generation."}
          </CardContent>
        </Card>
      )}

      {/* Overall Progress Bar */}
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground text-xs font-medium">
          Progress
        </span>
        <div className="flex-1 bg-muted rounded-full h-2">
          <div
            className="bg-primary rounded-full h-2 transition-all duration-500"
            style={{ width: `${engagement.progress}%` }}
          />
        </div>
        <span className="text-xs font-semibold">{engagement.progress}%</span>
      </div>

      {/* Workflow Stepper */}
      <Card>
        <CardContent className="py-3">
          {stageNavigationError && (
            <p className="mb-3 text-sm text-destructive" role="alert">
              {stageNavigationError}
            </p>
          )}
          <div className="flex items-center gap-1 overflow-x-auto">
            {STAGES.map((stage, i) => {
              const isCurrent = stage.id === currentStage;
              const isPast = STAGES.findIndex(s => s.id === currentStage) > i;
              return (
                <div key={stage.id} className="flex items-center">
                  {i > 0 && (
                    <div
                      className={`w-6 h-px mx-1 ${isPast ? "bg-primary" : "bg-border"}`}
                    />
                  )}
                  <button
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={`${stage.label} stage${stage.gate ? `, checkpoint ${stage.gate}` : ""}`}
                    onClick={() => handleStageChange(stage.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : isPast
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <AppIcon icon={stage.icon} className="text-xs" />
                    <span className={isCurrent ? "inline" : "hidden sm:inline"}>
                      {stage.label}
                    </span>
                    {stage.gate && (
                      <span
                        className={`text-xs ml-1 px-1 rounded ${isCurrent ? "bg-primary-foreground/20" : "bg-muted-foreground/10"}`}
                      >
                        {stage.gate}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {canEdit && (showAutopilot || autopilotEnabled) && (
        <AutopilotPanel
          engagement={engagement}
          engagementId={engagementId}
          frameworkDataList={frameworkDataList ?? []}
          onNavigate={stage => void handleStageChange(stage)}
          onClose={() => setShowAutopilot(false)}
        />
      )}

      <SourcesPanel engagementId={engagementId} canEdit={canEdit} />

      {/* Stage Content — fieldset disables every edit/generate
          control for viewers/commenters; export stays enabled. */}
      <fieldset
        disabled={!canEdit && currentStage !== "export"}
        className="space-y-6 min-w-0"
      >
        {currentStage === "scoping" && (
          <ScopingPanel engagement={engagement} engagementId={engagementId} />
        )}
        {currentStage === "frameworks" && (
          <div className="space-y-4">
            {/* Framework Tabs */}
            <Card>
              <CardContent className="py-2">
                <div className="flex flex-wrap gap-1">
                  {FRAMEWORK_TABS.map(fw => {
                    const fwData = getFrameworkData(fw.id);
                    const isDone = fwData?.status === "done";
                    const isGenerating = fwData?.status === "generating";
                    return (
                      <button
                        type="button"
                        key={fw.id}
                        aria-pressed={activeFramework === fw.id}
                        onClick={() => setActiveFramework(fw.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          activeFramework === fw.id
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                        }`}
                      >
                        <AppIcon icon={fw.icon} className="text-xs" />
                        {fw.label}
                        {isDone && (
                          <CheckCircle2 className="size-3 text-success" />
                        )}
                        {isGenerating && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t">
                  <span className="text-xs text-muted-foreground">
                    {completedFrameworks}/8 frameworks completed
                    {generatingFrameworks > 0 &&
                      ` · ${generatingFrameworks} generating...`}
                  </span>
                  <GenerateAllButton engagementId={engagementId} />
                </div>
              </CardContent>
            </Card>
            {activeFramework === "swot" && (
              <SwotCanvas
                engagementId={engagementId}
                data={getFrameworkData("swot")}
              />
            )}
            {activeFramework === "pestel" && (
              <PestelCanvas
                engagementId={engagementId}
                data={getFrameworkData("pestel")}
              />
            )}
            {activeFramework === "porter5" && (
              <Porter5Canvas
                engagementId={engagementId}
                data={getFrameworkData("porter5")}
              />
            )}
            {activeFramework === "bcg" && (
              <BcgCanvas
                engagementId={engagementId}
                data={getFrameworkData("bcg")}
              />
            )}
            {activeFramework === "ansoff" && (
              <AnsoffCanvas
                engagementId={engagementId}
                data={getFrameworkData("ansoff")}
              />
            )}
            {activeFramework === "sipoc" && (
              <SipocCanvas
                engagementId={engagementId}
                data={getFrameworkData("sipoc")}
              />
            )}
            {activeFramework === "value_chain" && (
              <ValueChainCanvas
                engagementId={engagementId}
                data={getFrameworkData("value_chain")}
              />
            )}
            {activeFramework === "root_cause" && (
              <RootCauseCanvas
                engagementId={engagementId}
                data={getFrameworkData("root_cause")}
              />
            )}
            <FrameworkEvidence data={getFrameworkData(activeFramework)} />
          </div>
        )}
        {currentStage === "hypothesis" && (
          <HypothesisPanel
            engagement={engagement}
            engagementId={engagementId}
            frameworkDataList={frameworkDataList ?? []}
          />
        )}
        {currentStage === "analysis" && (
          <AnalysisPanel
            engagement={engagement}
            frameworkDataList={frameworkDataList ?? []}
          />
        )}
        {currentStage === "synthesis" && (
          <SynthesisPanel
            engagement={engagement}
            engagementId={engagementId}
            frameworkDataList={frameworkDataList ?? []}
          />
        )}
        {currentStage === "communication" && (
          <CommunicationPanel
            engagement={engagement}
            engagementId={engagementId}
            frameworkDataList={frameworkDataList ?? []}
          />
        )}
        {currentStage === "export" && (
          <ExportPanel
            engagement={engagement}
            engagementId={engagementId}
            frameworkDataList={frameworkDataList ?? []}
          />
        )}
      </fieldset>

      {/* Chat FAB */}
      {!chatOpen && (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 size-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all hover:scale-105 flex items-center justify-center"
          title="Open AI Strategy Consultant"
          aria-label="Open AI strategy consultant chat"
        >
          <MessageSquare className="size-6" />
        </button>
      )}

      {/* Chat Sidebar */}
      <ChatSidebar
        engagementId={engagementId}
        stage={currentStage}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        canSend={canComment}
        isOwner={isOwner}
      />
    </div>
  );
}
