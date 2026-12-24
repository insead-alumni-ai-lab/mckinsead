import { useAuthActions } from "@convex-dev/auth/react";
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
import { AppIcon, ICON } from "@/components/AppIcon";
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
import { useLanguage } from "@/i18n";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

// ─── Stage config ─────────────────────────────────────────────────────────────

const STAGES = [
  {
    id: "scoping",
    labelKey: "engagement.stage.scope",
    icon: ICON.scope,
    gate: "G1",
  },
  {
    id: "frameworks",
    labelKey: "engagement.stage.diagnose",
    icon: ICON.diagnose,
    gate: "G2",
  },
  {
    id: "hypothesis",
    labelKey: "engagement.stage.hypothesize",
    icon: ICON.hypothesize,
    gate: "G3",
  },
  { id: "analysis", labelKey: "engagement.stage.analyze", icon: ICON.analyze },
  {
    id: "synthesis",
    labelKey: "engagement.stage.synthesize",
    icon: ICON.synthesize,
    gate: "G4",
  },
  {
    id: "communication",
    labelKey: "engagement.stage.communicate",
    icon: ICON.communicate,
    gate: "G5",
  },
  { id: "export", labelKey: "engagement.stage.export", icon: ICON.export },
] as const satisfies ReadonlyArray<{
  id: Stage;
  labelKey: string;
  icon: string;
  gate?: string;
}>;

const FRAMEWORK_TABS = [
  { id: "swot", label: "SWOT", icon: ICON.swot },
  { id: "pestel", label: "PESTEL", icon: ICON.pestel },
  {
    id: "porter5",
    labelKey: "engagement.framework.porter5",
    icon: ICON.porter5,
  },
  { id: "bcg", label: "BCG", icon: ICON.bcg },
  { id: "ansoff", label: "Ansoff", icon: ICON.ansoff },
  { id: "sipoc", label: "SIPOC", icon: ICON.sipoc },
  {
    id: "value_chain",
    labelKey: "engagement.framework.valueChain",
    icon: ICON.valueChain,
  },
  {
    id: "root_cause",
    labelKey: "engagement.framework.rootCause",
    icon: ICON.rootCause,
  },
] as const satisfies ReadonlyArray<{
  id: FrameworkTab;
  label?: string;
  labelKey?: string;
  icon: string;
}>;

// ─── Main Engagement Page ─────────────────────────────────────────────────────

export function EngagementPage() {
  const { t, formatDate, formatNumber } = useLanguage();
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
  const currentUser = useQuery(api.auth.currentUser);
  const { signOut } = useAuthActions();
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
              : t("engagement.page.couldNotReturn"),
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
    t,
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
      const checkpointStage: Record<string, Stage> = {
        G1: "scoping",
        G3: "hypothesis",
        G4: "synthesis",
        G5: "communication",
      };
      const checkpointStageId = checkpointStage[missingGate];
      setStageNavigationError(
        t("engagement.page.approveCheckpointBefore", {
          stage: t(
            STAGES.find(s => s.id === checkpointStageId)?.labelKey ??
              "engagement.stage.scope",
          ),
        }),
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
          : t("engagement.page.couldNotChangeStage"),
      );
    }
  };

  // undefined = still loading; null = loaded, no access (not shared
  // with this account, revoked, or wrong account). Never spin on null.
  if (engagement === undefined) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label={t("engagement.page.loading")}
      >
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (engagement === null) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-xl font-semibold">
          {t("engagement.page.noAccessTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("engagement.page.noAccessBody", {
            email:
              currentUser?.email ?? t("engagement.page.noAccessUnknownEmail"),
          })}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => navigate("/dashboard")}>
            {t("engagement.page.backToDashboard")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void signOut().then(() =>
                navigate(
                  `/login?next=${encodeURIComponent(`/engagement/${engagementId}`)}`,
                ),
              );
            }}
          >
            {t("engagement.page.switchAccount")}
          </Button>
        </div>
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
          aria-label={t("engagement.page.backToDashboard")}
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
            {t(
              STAGES.find(s => s.id === currentStage)?.labelKey ??
                "engagement.stage.scope",
            )}
          </Badge>
          {myRole && myRole !== "owner" && (
            <Badge variant="outline">
              {t("engagement.page.sharedRole", {
                role: t(
                  myRole === "editor"
                    ? "common.editor"
                    : myRole === "commenter"
                      ? "common.commenter"
                      : "common.viewer",
                ),
              })}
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
              {t("common.share")}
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
              {t("engagement.autopilot")}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setShowVersions(true)}
          >
            <History className="size-3" />
            {t("engagement.page.versions")}
            {versions && versions.length > 0
              ? ` (${formatNumber(versions.length)})`
              : ""}
          </Button>
        </div>
      </div>

      {/* Version Management Dialog */}
      <Dialog open={showVersions} onOpenChange={setShowVersions}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="size-5" />
              {t("engagement.page.versionHistory")}
            </DialogTitle>
            <DialogDescription>
              {t("engagement.page.versionHistoryDesc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-2">
              <Input
                placeholder={t("engagement.page.versionLabelPlaceholder")}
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
                {t("common.save")}
              </Button>
            </div>
            <Separator />
            <div className="max-h-[240px] overflow-y-auto space-y-2">
              {(!versions || versions.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {t("engagement.page.noVersions")}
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
                      {formatDate(ver.createdAt, {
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
                          t("engagement.page.restoreConfirm", {
                            label: ver.label ?? "",
                          }),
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
                    {t("common.restore")}
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersions(false)}>
              {t("common.close")}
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
              ? t("engagement.page.viewerNotice")
              : t("engagement.page.commenterNotice")}
          </CardContent>
        </Card>
      )}

      {/* Overall Progress Bar */}
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground text-xs font-medium">
          {t("engagement.page.progress")}
        </span>
        <div className="flex-1 bg-muted rounded-full h-2">
          <div
            className="bg-primary rounded-full h-2 transition-all duration-500"
            style={{ width: `${engagement.progress}%` }}
          />
        </div>
        <span className="text-xs font-semibold">
          {formatNumber(engagement.progress)}%
        </span>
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
                    aria-label={t(
                      "gate" in stage && stage.gate
                        ? "engagement.page.stageCheckpointAria"
                        : "engagement.page.stageAria",
                      { stage: t(stage.labelKey) },
                    )}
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
                      {t(stage.labelKey)}
                    </span>
                    {"gate" in stage && stage.gate && (
                      <span
                        title={t("common.checkpoint")}
                        className={`text-xs ml-1 px-1 rounded ${isCurrent ? "bg-primary-foreground/20" : "bg-muted-foreground/10"}`}
                      >
                        {t("common.checkpoint")}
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
                        {"labelKey" in fw && fw.labelKey
                          ? t(fw.labelKey)
                          : fw.label}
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
                    {t("engagement.page.frameworksCompleted", {
                      done: formatNumber(completedFrameworks),
                    })}
                    {generatingFrameworks > 0 &&
                      t("engagement.page.frameworksGenerating", {
                        count: formatNumber(generatingFrameworks),
                      })}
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
          title={t("engagement.page.openConsultant")}
          aria-label={t("engagement.page.openConsultantChat")}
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
