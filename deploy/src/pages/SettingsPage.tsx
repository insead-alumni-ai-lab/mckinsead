import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useMutation, useQuery } from "convex/react";
import {
  Bell,
  Bot,
  Check,
  ChevronRight,
  Cloud,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Moon,
  Palette,
  Save,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/i18n";
import { notify } from "@/lib/toast";
import { api } from "../../convex/_generated/api";

const PROVIDER_DEFAULTS = {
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

export function SettingsPage() {
  const { t, formatNumber } = useLanguage();
  const user = useQuery(api.auth.currentUser);
  const { theme, toggleTheme, switchable } = useTheme();
  const { signIn, signOut } = useAuthActions();
  const deleteAccount = useAction(api.users.deleteAccount);
  const exportData = useQuery(api.users.exportMyData);
  const navigate = useNavigate();

  // AI config
  const userAiConfigs = useQuery(api.userAiConfig.list) ?? [];
  const saveAiConfig = useAction(api.userAiConfig.save);
  const removeAiConfig = useMutation(api.userAiConfig.remove);

  // Subscription
  const subscription = useQuery(api.subscriptions.current);
  const createPortal = useAction(api.stripe.createPortal);
  const [portalLoading, setPortalLoading] = useState(false);

  // Password / account
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [passwordStep, setPasswordStep] = useState<"request" | "verify">(
    "request",
  );

  // User preferences (DB-persisted, #7)
  const dbPrefs = useQuery(api.userPreferences.getAll) ?? {};
  const setPref = useMutation(api.userPreferences.set);
  const getPref = (key: string, fallback: string) => dbPrefs[key] ?? fallback;

  // AI provider form states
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

  // Sync existing configs into form state
  useEffect(() => {
    if (userAiConfigs.length > 0) {
      setProviderForms(prev => {
        const next = { ...prev };
        for (const cfg of userAiConfigs) {
          const p = cfg.provider as ProviderName;
          next[p] = {
            ...next[p],
            apiKey: next[p].apiKey || (cfg.apiKeySet ? "••••••••••••••••" : ""),
            model: next[p].model || cfg.model || "",
            baseUrl: next[p].baseUrl || cfg.baseUrl || "",
          };
        }
        return next;
      });
    }
  }, [userAiConfigs]);

  const updateProviderForm = (
    provider: ProviderName,
    updates: Partial<ProviderFormState>,
  ) => {
    setProviderForms(prev => ({
      ...prev,
      [provider]: { ...prev[provider], ...updates },
    }));
  };

  const handleSaveProvider = async (provider: ProviderName) => {
    const form = providerForms[provider];
    if (!form.apiKey.trim() || form.apiKey === "••••••••••••••••") {
      // If key is masked and user hasn't changed it, skip
      const existingCfg = userAiConfigs.find(c => c.provider === provider);
      if (existingCfg?.apiKeySet && form.apiKey === "••••••••••••••••") {
        // Only updating model/baseUrl — we need a real key though
        // For now, we can't patch without re-entering the key
        return;
      }
      return;
    }

    updateProviderForm(provider, { saving: true, saved: false });
    try {
      await saveAiConfig({
        provider,
        apiKey: form.apiKey,
        model: form.model || undefined,
        baseUrl: form.baseUrl || undefined,
      });
      updateProviderForm(provider, { saving: false, saved: true });
      notify.success(t("common.toast.saved"));
      setTimeout(() => updateProviderForm(provider, { saved: false }), 2000);
    } catch {
      updateProviderForm(provider, { saving: false });
      notify.error(t("common.toast.saveFailed"));
    }
  };

  const handleRemoveProvider = async (provider: ProviderName) => {
    updateProviderForm(provider, { removing: true });
    try {
      await removeAiConfig({ provider });
      updateProviderForm(provider, {
        apiKey: "",
        model: "",
        baseUrl: "",
        removing: false,
      });
      notify.success(t("common.toast.deleted"));
    } catch {
      updateProviderForm(provider, { removing: false });
      notify.error(t("common.toast.error"));
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData();
    formData.append("email", user?.email || "");
    formData.append("flow", "reset");

    try {
      await signIn("password", formData);
      setPasswordStep("verify");
    } catch {
      setError(t("settings.resetCodeError"));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    formData.append("email", user?.email || "");
    formData.append("flow", "reset-verification");

    try {
      await signIn("password", formData);
      setSuccess(t("settings.passwordChanged"));
      setTimeout(() => {
        setChangePasswordOpen(false);
        setPasswordStep("request");
        setSuccess("");
      }, 1500);
    } catch {
      setError(t("settings.invalidCodeError"));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setLoading(true);
    setError("");

    try {
      await deleteAccount();
      await signOut();
      navigate("/");
    } catch {
      setError(t("settings.deleteAccountError"));
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          {t("common.settings")}
        </h1>
        <p className="text-muted-foreground mt-1">{t("settings.subtitle")}</p>
      </div>

      {/* Profile card */}
      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent" />
        <CardContent className="-mt-10 pb-6">
          <div className="flex items-end gap-4">
            <Avatar className="size-16 border-4 border-background shadow-lg">
              <AvatarFallback className="text-xl bg-primary text-primary-foreground">
                {user?.name?.charAt(0).toUpperCase() || (
                  <User className="size-6" />
                )}
              </AvatarFallback>
            </Avatar>
            <div className="pb-1">
              <p className="font-semibold">
                {user?.name || t("settings.userFallback")}
              </p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscription */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="size-4 text-muted-foreground" />
            {t("settings.subscription")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {subscription ? (
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex items-center gap-4">
                <div
                  className={`size-10 rounded-full flex items-center justify-center ${
                    subscription.plan === "premium"
                      ? "bg-warning/15 text-warning"
                      : subscription.plan === "starter"
                        ? "bg-info/15 text-info"
                        : "bg-success/15 text-success"
                  }`}
                >
                  {subscription.plan === "premium" ? (
                    <Crown className="size-5" />
                  ) : subscription.plan === "starter" ? (
                    <Cloud className="size-5" />
                  ) : (
                    <Key className="size-5" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-sm">
                    {subscription.plan === "free"
                      ? t("settings.freeTrialPlan")
                      : t("settings.founderPlanName")}
                    <span
                      className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                        subscription.status === "active"
                          ? "bg-success/15 text-success"
                          : "bg-warning/15 text-warning"
                      }`}
                    >
                      {subscription.status === "active"
                        ? t("settings.statusActive")
                        : subscription.status === "trialing"
                          ? t("settings.statusTrialing")
                          : subscription.status === "past_due"
                            ? t("settings.statusPastDue")
                            : subscription.status === "canceled"
                              ? t("settings.statusCanceled")
                              : subscription.status === "incomplete"
                                ? t("settings.statusIncomplete")
                                : subscription.status}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {subscription.mode === "byok"
                      ? t("settings.byokMode")
                      : t("settings.cloudMode")}{" "}
                    ·{" "}
                    {t(
                      subscription.plan === "free"
                        ? "settings.engagementsUsedTrial"
                        : "settings.engagementsUsedMonth",
                      {
                        used: formatNumber(subscription.sessionsUsed),
                        limit: formatNumber(subscription.sessionsLimit),
                      },
                    )}
                  </p>
                </div>
              </div>
              {subscription.stripeCustomerId && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={portalLoading}
                  onClick={async () => {
                    setPortalLoading(true);
                    try {
                      const result = await createPortal();
                      if (result?.url) window.location.href = result.url;
                      else notify.error(t("settings.portalError"));
                    } catch {
                      notify.error(t("settings.portalError"));
                    } finally {
                      setPortalLoading(false);
                    }
                  }}
                >
                  {portalLoading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      {t("settings.manage")}{" "}
                      <ExternalLink className="size-3 ml-1" />
                    </>
                  )}
                </Button>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground px-4">
              {t("settings.noSubscription")}
            </p>
          )}
        </CardContent>
      </Card>

      {/* AI Providers — editable forms */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="size-4 text-muted-foreground" />
            {t("settings.aiProviders")}
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {t("settings.aiProvidersDesc")}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {(["anthropic", "openai"] as const).map(provider => {
            const meta = PROVIDER_DEFAULTS[provider];
            const form = providerForms[provider];
            const existingCfg = userAiConfigs.find(
              c => c.provider === provider,
            );
            const isConfigured = !!existingCfg?.apiKeySet;

            return (
              <div key={provider} className="rounded-lg border p-4 space-y-4">
                {/* Provider header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`size-10 rounded-full flex items-center justify-center text-xs font-bold uppercase ${
                        isConfigured
                          ? "bg-success/15 text-success"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {meta.initial}
                    </div>
                    <div>
                      <p className="font-medium text-sm">
                        {meta.label}
                        {isConfigured && (
                          <Badge
                            variant="secondary"
                            className="ml-2 bg-success/15 text-success text-xs"
                          >
                            {t("settings.connected")}
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("settings.defaultModel", {
                          model: meta.defaultModel,
                        })}
                      </p>
                    </div>
                  </div>
                  {isConfigured && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={form.removing}
                      onClick={() => handleRemoveProvider(provider)}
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

                {/* Form fields */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">
                      {t("settings.apiKeyRequired")}
                    </Label>
                    <div className="relative">
                      <Input
                        type={form.showKey ? "text" : "password"}
                        placeholder={meta.keyPlaceholder}
                        value={form.apiKey}
                        onChange={e =>
                          updateProviderForm(provider, {
                            apiKey: e.target.value,
                          })
                        }
                        onFocus={() => {
                          if (form.apiKey === "••••••••••••••••") {
                            updateProviderForm(provider, { apiKey: "" });
                          }
                        }}
                        className="pr-10 font-mono text-sm"
                      />
                      <button
                        type="button"
                        aria-label={
                          form.showKey
                            ? t("settings.hideKey")
                            : t("settings.showKey")
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() =>
                          updateProviderForm(provider, {
                            showKey: !form.showKey,
                          })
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
                        {t("settings.model")}
                      </Label>
                      <Input
                        type="text"
                        placeholder={meta.defaultModel}
                        value={form.model}
                        onChange={e =>
                          updateProviderForm(provider, {
                            model: e.target.value,
                          })
                        }
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">
                        {t("settings.baseUrl")}
                      </Label>
                      <Input
                        type="text"
                        placeholder={meta.defaultBaseUrl}
                        value={form.baseUrl}
                        onChange={e =>
                          updateProviderForm(provider, {
                            baseUrl: e.target.value,
                          })
                        }
                        className="text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Save button */}
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={
                      form.saving ||
                      !form.apiKey.trim() ||
                      form.apiKey === "••••••••••••••••"
                    }
                    onClick={() => handleSaveProvider(provider)}
                    className="gap-1.5"
                  >
                    {form.saving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : form.saved ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    {form.saved ? t("settings.savedBang") : t("common.save")}
                  </Button>
                </div>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground px-1">
            {t("settings.keysNote")}
          </p>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="size-4 text-muted-foreground" />
            {t("settings.appearance")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {switchable ? (
            <div className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50">
              <div className="flex items-center gap-4">
                <div className="size-10 rounded-full bg-secondary flex items-center justify-center">
                  {theme === "light" ? (
                    <Moon className="size-5 text-foreground" />
                  ) : (
                    <Sun className="size-5 text-foreground" />
                  )}
                </div>
                <div>
                  <Label htmlFor="dark-mode" className="font-medium">
                    {t("settings.darkMode")}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t("settings.darkModeDesc")}
                  </p>
                </div>
              </div>
              <Switch
                id="dark-mode"
                checked={theme === "dark"}
                onCheckedChange={toggleTheme}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground px-4 py-2">
              {t("settings.themeSystem")}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Custom Domain */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <ExternalLink className="size-4 text-muted-foreground" />
            {t("settings.customDomain")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <div className="size-2.5 rounded-full bg-warning animate-pulse" />
              <div>
                <p className="font-medium text-sm">mckinsead.com</p>
                <p className="text-sm text-muted-foreground">
                  {t("settings.configPending")}
                </p>
              </div>
            </div>
            <span className="text-xs px-2 py-1 rounded-full bg-warning/10 text-warning font-medium">
              {t("common.pending")}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Webhook & API Access (#12) */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Key className="size-4 text-muted-foreground" />
            {t("settings.apiWebhooks")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
            {t("settings.apiWebhooksDesc")}
          </div>
          <div className="space-y-2">
            <Label>{t("settings.apiKey")}</Label>
            <div className="flex items-center gap-2">
              <Input
                value="mk_••••••••••••••••••••••••"
                readOnly
                className="text-sm font-mono"
              />
              <Button variant="outline" size="sm">
                {t("common.regenerate")}
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("settings.webhookUrl")}</Label>
            <Input
              placeholder={t("settings.webhookPlaceholder")}
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {t("settings.webhookDesc")}
            </p>
          </div>
          <Badge variant="secondary" className="text-xs">
            {t("settings.notYetAvailable")}
          </Badge>
        </CardContent>
      </Card>

      {/* White-Label & Client Portal (#13) */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="size-4 text-muted-foreground" />
            {t("settings.whiteLabel")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
            {t("settings.whiteLabelDesc")}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("settings.companyName")}</Label>
              <Input
                placeholder={t("settings.companyPlaceholder")}
                value={getPref("brand_name", "")}
                onChange={e =>
                  setPref({ key: "brand_name", value: e.target.value })
                }
                className="text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("settings.accentColor")}</Label>
              <Input
                type="color"
                value={getPref("brand_color", "#0c3b3c")}
                onChange={e =>
                  setPref({ key: "brand_color", value: e.target.value })
                }
                className="h-9 w-full cursor-pointer"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("settings.logoUrl")}</Label>
            <Input
              placeholder="https://example.com/logo.png"
              value={getPref("brand_logo", "")}
              onChange={e =>
                setPref({ key: "brand_logo", value: e.target.value })
              }
              className="text-sm"
            />
          </div>
          <Badge variant="secondary" className="text-xs">
            {t("settings.notYetAvailable")}
          </Badge>
        </CardContent>
      </Card>

      {/* Localization (#15) */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <svg
              className="size-4 text-muted-foreground"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            {t("settings.languageRegion")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
            <div>
              <Label>{t("settings.interfaceLanguage")}</Label>
              <p className="text-sm text-muted-foreground">
                {t("settings.interfaceLanguageDesc")}
              </p>
            </div>
            <LanguageToggle />
          </div>
          <div className="space-y-2">
            <Label>{t("settings.aiResponseLanguage")}</Label>
            <select
              className="w-full h-9 rounded-md border bg-background px-3 text-sm"
              value={getPref("ai_lang", "en")}
              onChange={e => setPref({ key: "ai_lang", value: e.target.value })}
            >
              <option value="en">{t("settings.englishDefault")}</option>
              <option value="fr">Français</option>
              <option value="es">Español</option>
              <option value="de">Deutsch</option>
              <option value="zh">中文</option>
              <option value="ja">日本語</option>
              <option value="ar">العربية</option>
            </select>
            <p className="text-xs text-muted-foreground">
              {t("settings.aiLanguageDesc")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="size-4 text-muted-foreground" />
            {t("settings.notifications")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            {
              id: "engagement_complete",
              label: t("settings.notifEngagementComplete"),
              desc: t("settings.notifEngagementCompleteDesc"),
              defaultOn: true,
            },
            {
              id: "ai_generation",
              label: t("settings.notifAiReady"),
              desc: t("settings.notifAiReadyDesc"),
              defaultOn: true,
            },
            {
              id: "weekly_summary",
              label: t("settings.notifWeekly"),
              desc: t("settings.notifWeeklyDesc"),
              // Opt-out: reminders on unless explicitly disabled.
              defaultOn: true,
            },
          ].map(notif => {
            const prefKey = `notif_${notif.id}`;
            const prefVal = dbPrefs[prefKey];
            const isOn =
              prefVal !== undefined ? prefVal === "1" : notif.defaultOn;
            return (
              <div
                key={notif.id}
                className="flex items-center justify-between rounded-lg border p-4"
              >
                <div>
                  <p className="font-medium text-sm">{notif.label}</p>
                  <p className="text-sm text-muted-foreground">{notif.desc}</p>
                </div>
                <button
                  onClick={() => {
                    setPref({ key: prefKey, value: isOn ? "0" : "1" });
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isOn ? "bg-primary" : "bg-muted"}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isOn ? "translate-x-6" : "translate-x-1"}`}
                  />
                </button>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground text-center pt-1">
            {t("settings.notificationsNote")}
          </p>
        </CardContent>
      </Card>

      {/* Account */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="size-4 text-muted-foreground" />
            {t("settings.account")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <button
            onClick={() => setChangePasswordOpen(true)}
            className="w-full flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50 text-left"
          >
            <div>
              <p className="font-medium text-sm">
                {t("settings.changePassword")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("settings.changePasswordDesc")}
              </p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
          <button
            onClick={() => {
              if (!exportData) {
                notify.error(t("settings.exportDataError"));
                return;
              }
              const blob = new Blob([JSON.stringify(exportData, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "mckinsead-my-data.json";
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="w-full flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50 text-left"
          >
            <div>
              <p className="font-medium text-sm">{t("settings.exportData")}</p>
              <p className="text-sm text-muted-foreground">
                {t("settings.exportDataDesc")}
              </p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
          <div className="flex flex-wrap gap-4 rounded-lg border p-4 text-sm">
            <span className="font-medium">{t("settings.legal")}</span>
            <Link to="/cgv" className="text-muted-foreground hover:underline">
              {t("common.terms")}
            </Link>
            <Link
              to="/confidentialite"
              className="text-muted-foreground hover:underline"
            >
              {t("common.privacy")}
            </Link>
            <Link
              to="/mentions-legales"
              className="text-muted-foreground hover:underline"
            >
              {t("common.legalNotice")}
            </Link>
          </div>
          <button
            onClick={() => setDeleteAccountOpen(true)}
            className="w-full flex items-center justify-between rounded-lg border border-destructive/20 p-4 transition-colors hover:bg-destructive/5 text-left"
          >
            <div>
              <p className="font-medium text-sm text-destructive">
                {t("settings.deleteAccount")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("settings.deleteAccountDesc")}
              </p>
            </div>
            <ChevronRight className="size-4 text-destructive" />
          </button>
        </CardContent>
      </Card>

      {/* Change Password Dialog */}
      <Dialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.changePasswordTitle")}</DialogTitle>
            <DialogDescription>
              {passwordStep === "request"
                ? t("settings.pwRequestDesc")
                : t("settings.pwVerifyDesc")}
            </DialogDescription>
          </DialogHeader>

          {passwordStep === "request" ? (
            <form onSubmit={handleRequestPasswordReset}>
              <div className="py-4">
                <p className="text-sm text-muted-foreground">
                  {t("settings.resetCodeSentTo")}{" "}
                  <span className="font-medium text-foreground">
                    {user?.email}
                  </span>
                </p>
              </div>
              {error && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2 mb-4">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setChangePasswordOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  {t("settings.sendCode")}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">{t("settings.verificationCode")}</Label>
                <Input
                  id="code"
                  name="code"
                  type="text"
                  placeholder={t("settings.codePlaceholder")}
                  autoComplete="one-time-code"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">{t("settings.newPassword")}</Label>
                <Input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  placeholder="••••••••"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>
              {error && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
              {success && (
                <p className="text-sm text-success bg-success/10 rounded-lg px-3 py-2">
                  {success}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPasswordStep("request");
                    setError("");
                  }}
                >
                  {t("common.back")}
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  {t("settings.changePasswordTitle")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog */}
      <Dialog open={deleteAccountOpen} onOpenChange={setDeleteAccountOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.deleteAccountTitle")}</DialogTitle>
            <DialogDescription>
              {t("settings.deleteAccountWarning")}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              {t("settings.deleteAccountConfirm")}
            </p>
          </div>
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteAccountOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={loading}
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {t("settings.deleteAccountTitle")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
