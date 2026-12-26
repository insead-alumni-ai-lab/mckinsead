import { useAction, useMutation, useQuery } from "convex/react";
import {
  Activity,
  Bot,
  Check,
  Cloud,
  Crown,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/i18n";
import { api } from "../../convex/_generated/api";

const PROVIDER_META = {
  anthropic: {
    label: "Anthropic",
    initial: "A",
    defaultModel: "claude-sonnet-5-6",
    defaultBaseUrl: "https://api.anthropic.com",
    keyPlaceholder: "sk-ant-api03-...",
  },
  openai: {
    label: "OpenAI",
    initial: "O",
    defaultModel: "gpt-6.2-sol",
    defaultBaseUrl: "https://api.openai.com/v1",
    keyPlaceholder: "sk-...",
  },
} as const;

type ProviderName = "anthropic" | "openai";

interface ProviderFormState {
  apiKey: string;
  model: string;
  baseUrl: string;
  showKey: boolean;
  saving: boolean;
  saved: boolean;
  removing: boolean;
}

export function AdminPage() {
  const { t, formatDate, formatNumber } = useLanguage();
  const navigate = useNavigate();
  const isAdmin = useQuery(api.admin.isAdmin);
  const stats = useQuery(api.admin.dashboardStats);
  const users = useQuery(api.admin.listUsers);
  const platformConfig = useQuery(api.admin.getPlatformAiConfig);
  const savePlatformConfig = useAction(api.admin.savePlatformAiConfig);
  const removePlatformConfig = useMutation(api.admin.removePlatformAiConfig);
  const updateUserSessions = useMutation(api.admin.updateUserSessions);
  const [funnelDays, setFunnelDays] = useState<7 | 30>(30);
  const funnel = useQuery(api.admin.funnel, { days: funnelDays });

  const [providerForms, setProviderForms] = useState<
    Record<ProviderName, ProviderFormState>
  >({
    anthropic: {
      apiKey: "",
      model: "",
      baseUrl: "",
      showKey: false,
      saving: false,
      saved: false,
      removing: false,
    },
    openai: {
      apiKey: "",
      model: "",
      baseUrl: "",
      showKey: false,
      saving: false,
      saved: false,
      removing: false,
    },
  });

  // Track editing state for user session limits
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editSessionsUsed, setEditSessionsUsed] = useState(0);
  const [editSessionsLimit, setEditSessionsLimit] = useState(0);

  const handleEditUser = (
    userId: string,
    sessionsUsed: number,
    sessionsLimit: number,
  ) => {
    setEditingUser(userId);
    setEditSessionsUsed(sessionsUsed);
    setEditSessionsLimit(sessionsLimit);
  };

  const handleSaveUserSessions = async (userId: string) => {
    await updateUserSessions({
      userId: userId as any,
      sessionsUsed: editSessionsUsed,
      sessionsLimit: editSessionsLimit,
    });
    setEditingUser(null);
  };

  const handleResetSessions = async (userId: string) => {
    await updateUserSessions({
      userId: userId as any,
      sessionsUsed: 0,
    });
  };

  // Sync platform config into forms
  useEffect(() => {
    if (platformConfig) {
      setProviderForms(prev => {
        const next = { ...prev };
        for (const provider of ["anthropic", "openai"] as const) {
          const cfg = platformConfig[provider];
          if (cfg) {
            next[provider] = {
              ...next[provider],
              apiKey:
                next[provider].apiKey || (cfg.apiKey ? "••••••••••••••••" : ""),
              model: next[provider].model || cfg.model || "",
              baseUrl: next[provider].baseUrl || cfg.baseUrl || "",
            };
          }
        }
        return next;
      });
    }
  }, [platformConfig]);

  const updateForm = (
    provider: ProviderName,
    updates: Partial<ProviderFormState>,
  ) => {
    setProviderForms(prev => ({
      ...prev,
      [provider]: { ...prev[provider], ...updates },
    }));
  };

  const handleSave = async (provider: ProviderName) => {
    const form = providerForms[provider];
    if (!form.apiKey.trim() || form.apiKey === "••••••••••••••••") return;
    updateForm(provider, { saving: true, saved: false });
    try {
      await savePlatformConfig({
        provider,
        apiKey: form.apiKey,
        model: form.model || undefined,
        baseUrl: form.baseUrl || undefined,
      });
      updateForm(provider, { saving: false, saved: true });
      setTimeout(() => updateForm(provider, { saved: false }), 2000);
    } catch {
      updateForm(provider, { saving: false });
    }
  };

  const handleRemove = async (provider: ProviderName) => {
    updateForm(provider, { removing: true });
    try {
      await removePlatformConfig({ provider });
      updateForm(provider, {
        apiKey: "",
        model: "",
        baseUrl: "",
        removing: false,
      });
    } catch {
      updateForm(provider, { removing: false });
    }
  };

  // Access check
  if (isAdmin === undefined) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Shield className="size-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">
          {t("admin.accessRequired")}
        </h2>
        <p className="text-muted-foreground mb-4">
          {t("admin.accessRequiredDesc")}
        </p>
        <Button variant="outline" onClick={() => navigate("/dashboard")}>
          {t("admin.backToDashboard")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="size-7 text-primary" />
          {t("admin.panelTitle")}
        </h1>
        <p className="text-muted-foreground mt-1">{t("admin.panelSubtitle")}</p>
      </div>

      {/* ─── Dashboard Stats ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={Users}
          label={t("admin.totalUsers")}
          value={stats ? formatNumber(stats.totalUsers) : "—"}
          sub={t("admin.signupsThisWeek", {
            count: formatNumber(stats?.recentSignups ?? 0),
          })}
        />
        <StatCard
          icon={Activity}
          label={t("admin.activeSubscriptions")}
          value={stats ? formatNumber(stats.activeSubscriptions) : "—"}
          sub={t("admin.founderCount", {
            count: formatNumber(
              (stats?.planBreakdown?.starter ?? 0) +
                (stats?.planBreakdown?.premium ?? 0),
            ),
          })}
        />
        <StatCard
          icon={Zap}
          label={t("admin.sessionsUsed")}
          value={stats ? formatNumber(stats.totalSessionsUsed) : "—"}
          sub={t("admin.allTime")}
        />
        <StatCard
          icon={Activity}
          label={t("common.engagements")}
          value={stats ? formatNumber(stats.totalEngagements) : "—"}
          sub={t("admin.totalCreated")}
        />
      </div>

      {/* Plan breakdown */}
      {stats && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t("admin.planDistribution")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-6 flex flex-wrap">
              <PlanBadge
                label={t("common.freeTrial")}
                count={stats.planBreakdown.free}
                color="emerald"
                icon={Key}
              />
              <PlanBadge
                label={t("admin.founder")}
                count={stats.planBreakdown.starter}
                color="blue"
                icon={Cloud}
              />
              <PlanBadge
                label={t("admin.founderLegacy")}
                count={stats.planBreakdown.premium}
                color="amber"
                icon={Crown}
              />
              <PlanBadge
                label={t("admin.noPlan")}
                count={stats.planBreakdown.none}
                color="gray"
                icon={Users}
              />
            </div>
            <div className="flex gap-4 mt-4 text-sm text-muted-foreground">
              <span>
                {t("admin.byokLabel")}{" "}
                <strong className="text-foreground">
                  {formatNumber(stats.modeBreakdown.byok)}
                </strong>
              </span>
              <span>
                {t("admin.cloudLabel")}{" "}
                <strong className="text-foreground">
                  {formatNumber(stats.modeBreakdown.cloud)}
                </strong>
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── Funnel (sprint 8) ───────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex flex-wrap">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-muted-foreground" />
              {t("admin.funnelTitle", { days: funnelDays })}
            </CardTitle>
            <div className="flex gap-2">
              {([7, 30] as const).map(days => (
                <Button
                  key={days}
                  size="sm"
                  variant={funnelDays === days ? "default" : "outline"}
                  onClick={() => setFunnelDays(days)}
                >
                  {t("admin.daysButton", { days })}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {t("admin.funnelDesc")}
          </p>
        </CardHeader>
        <CardContent>
          {!funnel ? (
            <p className="text-sm text-muted-foreground">
              {t("admin.funnelLoading")}
            </p>
          ) : funnel.totalEvents === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("admin.funnelEmpty")}
            </p>
          ) : (
            <div className="space-y-3">
              {funnel.steps.map(step => (
                <div key={step.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{step.label}</span>
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">
                        {formatNumber(step.users)}
                      </strong>{" "}
                      {t("admin.funnelStepDetail", {
                        events: formatNumber(step.events),
                        fromPrevious: formatNumber(step.conversionFromPrevious),
                        fromTop: formatNumber(step.conversionFromTop),
                      })}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${Math.min(100, step.conversionFromTop)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="flex gap-6 flex flex-wrap pt-2 text-sm text-muted-foreground">
                <span>
                  {t("admin.sampleViewed")}{" "}
                  <strong className="text-foreground">
                    {formatNumber(funnel.eventCounts.sample_viewed ?? 0)}
                  </strong>
                </span>
                <span>
                  {t("admin.researchRuns")}{" "}
                  <strong className="text-foreground">
                    {formatNumber(funnel.eventCounts.research_run ?? 0)}
                  </strong>
                </span>
                <span>
                  {t("admin.checkoutStarted")}{" "}
                  <strong className="text-foreground">
                    {formatNumber(funnel.eventCounts.checkout_started ?? 0)}
                  </strong>
                </span>
                <span>
                  {t("admin.gates")}{" "}
                  <strong className="text-foreground">
                    {Object.entries(funnel.gates)
                      .map(([gate, count]) => `${gate} ${count}`)
                      .join(" · ") || "—"}
                  </strong>
                </span>
                <span>
                  {t("admin.exportFormats")}{" "}
                  <strong className="text-foreground">
                    {Object.entries(funnel.exportFormats)
                      .map(([format, count]) => `${format} ${count}`)
                      .join(" · ") || "—"}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Managed AI Config ───────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="size-4 text-muted-foreground" />
            {t("admin.managedAi")}
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {t("admin.managedAiDescBefore")}
            <em>{t("admin.managedAiDescEm")}</em>
            {t("admin.managedAiDescAfter")}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {(["anthropic", "openai"] as const).map(provider => {
            const meta = PROVIDER_META[provider];
            const form = providerForms[provider];
            const isConfigured = !!platformConfig?.[provider]?.apiKey;

            return (
              <div key={provider} className="rounded-lg border p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`size-10 rounded-full flex items-center justify-center text-xs font-bold uppercase ${isConfigured ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-secondary text-muted-foreground"}`}
                    >
                      {meta.initial}
                    </div>
                    <div>
                      <p className="font-medium text-sm">
                        {meta.label}
                        {isConfigured && (
                          <Badge
                            variant="secondary"
                            className="ml-2 bg-green-500/15 text-green-600 dark:text-green-400 text-xs"
                          >
                            {t("admin.active")}
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("admin.defaultModel", { model: meta.defaultModel })}
                      </p>
                    </div>
                  </div>
                  {isConfigured && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={form.removing}
                      onClick={() => handleRemove(provider)}
                    >
                      {form.removing ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                      <span className="ml-1 text-xs">{t("common.remove")}</span>
                    </Button>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      {t("admin.apiKeyRequired")}
                    </Label>
                    <div className="relative">
                      <Input
                        type={form.showKey ? "text" : "password"}
                        placeholder={meta.keyPlaceholder}
                        value={form.apiKey}
                        onChange={e =>
                          updateForm(provider, { apiKey: e.target.value })
                        }
                        onFocus={() => {
                          if (form.apiKey === "••••••••••••••••")
                            updateForm(provider, { apiKey: "" });
                        }}
                        className="pr-10 font-mono text-sm"
                      />
                      <button
                        type="button"
                        aria-label={
                          form.showKey ? t("admin.hideKey") : t("admin.showKey")
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          updateForm(provider, { showKey: !form.showKey })
                        }
                        tabIndex={-1}
                      >
                        {form.showKey ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">
                        {t("admin.model")}
                      </Label>
                      <Input
                        type="text"
                        placeholder={meta.defaultModel}
                        value={form.model}
                        onChange={e =>
                          updateForm(provider, { model: e.target.value })
                        }
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">
                        {t("admin.baseUrl")}
                      </Label>
                      <Input
                        type="text"
                        placeholder={meta.defaultBaseUrl}
                        value={form.baseUrl}
                        onChange={e =>
                          updateForm(provider, { baseUrl: e.target.value })
                        }
                        className="text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={
                      form.saving ||
                      !form.apiKey.trim() ||
                      form.apiKey === "••••••••••••••••"
                    }
                    onClick={() => handleSave(provider)}
                    className="gap-1.5"
                  >
                    {form.saving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : form.saved ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    {form.saved ? t("admin.savedBang") : t("common.save")}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ─── User Management ─────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4 text-muted-foreground" />
            {t("admin.users")}
            {users && (
              <Badge variant="secondary" className="ml-2 text-xs">
                {formatNumber(users.length)}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!users ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />{" "}
              {t("admin.loadingUsers")}
            </div>
          ) : users.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              {t("admin.noUsers")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">
                      {t("admin.colUser")}
                    </th>
                    <th className="pb-2 pr-4 font-medium">
                      {t("admin.colPlan")}
                    </th>
                    <th className="pb-2 pr-4 font-medium">
                      {t("admin.colMode")}
                    </th>
                    <th className="pb-2 pr-4 font-medium">
                      {t("admin.colSessions")}
                    </th>
                    <th className="pb-2 pr-4 font-medium">
                      {t("common.status")}
                    </th>
                    <th className="pb-2 pr-4 font-medium">
                      {t("admin.colJoined")}
                    </th>
                    <th className="pb-2 font-medium">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr
                      key={u._id}
                      className="border-b last:border-0 hover:bg-muted/30"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                            {(u.name || u.email || "?").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium flex items-center gap-1.5">
                              {u.name || "—"}
                              {u.isAdmin && (
                                <ShieldCheck className="size-3.5 text-primary" />
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {u.email || "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        {u.plan ? (
                          <Badge
                            variant="secondary"
                            className={`text-xs capitalize ${
                              u.plan === "premium"
                                ? "bg-amber-500/15 text-amber-600"
                                : u.plan === "starter"
                                  ? "bg-blue-500/15 text-blue-600"
                                  : "bg-emerald-500/15 text-emerald-600"
                            }`}
                          >
                            {u.plan === "free"
                              ? t("admin.planFree")
                              : u.plan === "starter"
                                ? t("admin.planStarter")
                                : u.plan === "premium"
                                  ? t("admin.planPremium")
                                  : u.plan}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            —
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {u.mode === "byok"
                          ? t("admin.modeByok")
                          : u.mode === "cloud"
                            ? t("admin.modeCloud")
                            : u.mode || "—"}
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono">
                        {formatNumber(u.sessionsUsed)}/
                        {formatNumber(u.sessionsLimit)}
                      </td>
                      <td className="py-3 pr-4">
                        {u.status ? (
                          <Badge
                            variant="secondary"
                            className={`text-xs ${
                              u.status === "active"
                                ? "bg-green-500/15 text-green-600"
                                : "bg-yellow-500/15 text-yellow-600"
                            }`}
                          >
                            {u.status === "active"
                              ? t("admin.statusActive")
                              : u.status === "trialing"
                                ? t("admin.statusTrialing")
                                : u.status === "past_due"
                                  ? t("admin.statusPastDue")
                                  : u.status === "canceled"
                                    ? t("admin.statusCanceled")
                                    : u.status === "incomplete"
                                      ? t("admin.statusIncomplete")
                                      : u.status}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            —
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-xs text-muted-foreground">
                        {formatDate(u._creationTime)}
                      </td>
                      <td className="py-3 pr-4">
                        {editingUser === u._id ? (
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              value={editSessionsUsed}
                              onChange={e =>
                                setEditSessionsUsed(Number(e.target.value))
                              }
                              className="w-16 h-7 text-xs"
                              min={0}
                            />
                            <span className="text-xs text-muted-foreground">
                              /
                            </span>
                            <Input
                              type="number"
                              value={editSessionsLimit}
                              onChange={e =>
                                setEditSessionsLimit(Number(e.target.value))
                              }
                              className="w-16 h-7 text-xs"
                              min={1}
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("common.save")}
                              onClick={() => handleSaveUserSessions(u._id)}
                              className="h-7 px-2"
                            >
                              <Check className="size-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("common.cancel")}
                              onClick={() => setEditingUser(null)}
                              className="h-7 px-2"
                            >
                              ✕
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                handleEditUser(
                                  u._id,
                                  u.sessionsUsed,
                                  u.sessionsLimit,
                                )
                              }
                              className="h-7 px-2 text-xs"
                            >
                              {t("common.edit")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleResetSessions(u._id)}
                              className="h-7 px-2 text-xs"
                              disabled={u.sessionsUsed === 0}
                            >
                              {t("admin.reset")}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Subcomponents ────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub: string;
}) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center gap-2 mb-2">
          <Icon className="size-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
        </div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
      </CardContent>
    </Card>
  );
}

function PlanBadge({
  label,
  count,
  color,
  icon: Icon,
}: {
  label: string;
  count: number;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const { formatNumber } = useLanguage();
  const colorMap: Record<string, string> = {
    emerald: "bg-emerald-500/15 text-emerald-600",
    blue: "bg-blue-500/15 text-blue-600",
    amber: "bg-amber-500/15 text-amber-600",
    gray: "bg-secondary text-muted-foreground",
  };
  return (
    <div className="flex items-center gap-2">
      <div
        className={`size-8 rounded-full flex items-center justify-center ${colorMap[color] ?? colorMap.gray}`}
      >
        <Icon className="size-4" />
      </div>
      <div>
        <p className="text-sm font-medium">{formatNumber(count)}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
