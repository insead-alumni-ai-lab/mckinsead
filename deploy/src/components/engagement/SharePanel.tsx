/**
 * Share dialog (sprint 7) — owner invites people by email with a
 * role. No invite email is sent (no email infra): the owner
 * copies the engagement link and sends it themselves; access
 * activates when the recipient signs in with the invited email.
 */
import { useMutation, useQuery } from "convex/react";
import { Copy, Loader2, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/i18n";
import { notify } from "@/lib/toast";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type ShareRole = "viewer" | "commenter" | "editor";

const ROLE_LABEL_KEYS = {
  viewer: "engagement.share.roleViewer",
  commenter: "engagement.share.roleCommenter",
  editor: "engagement.share.roleEditor",
} as const satisfies Record<ShareRole, string>;

const ROLE_NAME_KEYS = {
  viewer: "common.viewer",
  commenter: "common.commenter",
  editor: "common.editor",
} as const satisfies Record<ShareRole, string>;

export function SharePanel({
  engagementId,
  open,
  onOpenChange,
}: {
  engagementId: Id<"engagements">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const shares = useQuery(
    api.collaboration.listShares,
    open ? { engagementId } : "skip",
  );
  const createShare = useMutation(api.collaboration.createShare);
  const updateShareRole = useMutation(api.collaboration.updateShareRole);
  const revokeShare = useMutation(api.collaboration.revokeShare);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const inviteLink = `${window.location.origin}/engagement/${engagementId}`;

  async function handleInvite() {
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      await createShare({ engagementId, email: email.trim(), role });
      setNote(
        t("engagement.share.invited", {
          email: email.trim(),
          role: t(ROLE_NAME_KEYS[role]),
        }),
      );
      setEmail("");
      notify.success(t("common.toast.shared"));
    } catch (err) {
      notify.error(t("common.toast.shareFailed"));
      setError(
        err instanceof Error
          ? err.message
          : t("engagement.share.couldNotInvite"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setNote(t("engagement.share.linkCopied"));
      notify.success(t("common.toast.copied"));
    } catch {
      setError(t("engagement.share.couldNotCopy"));
      notify.error(t("common.toast.copyFailed"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="size-5" />
            {t("engagement.share.title")}
          </DialogTitle>
          <DialogDescription>{t("engagement.share.desc")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="email"
              placeholder={t("engagement.share.emailPlaceholder")}
              value={email}
              onChange={event => setEmail(event.target.value)}
              className="min-w-44 flex-1 text-sm"
              onKeyDown={event => {
                if (event.key === "Enter") void handleInvite();
              }}
            />
            <select
              value={role}
              onChange={event => setRole(event.target.value as ShareRole)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
              aria-label={t("common.role")}
            >
              {(Object.keys(ROLE_LABEL_KEYS) as ShareRole[]).map(value => (
                <option key={value} value={value}>
                  {t(ROLE_LABEL_KEYS[value])}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={busy || !email.trim()}
              onClick={() => void handleInvite()}
            >
              {busy && <Loader2 className="size-3 animate-spin" />}
              {t("engagement.share.invite")}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Input readOnly value={inviteLink} className="text-xs" />
            <Button
              size="sm"
              variant="outline"
              className="shrink-0 gap-1.5 text-xs"
              onClick={() => void copyLink()}
            >
              <Copy className="size-3" />
              {t("engagement.share.copyLink")}
            </Button>
          </div>

          {shares && shares.length > 0 && (
            <ul className="space-y-1.5">
              {shares.map(share => (
                <li
                  key={share._id}
                  className="flex items-center gap-2 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-xs"
                >
                  <span className="flex-1 truncate font-medium">
                    {share.sharedWithEmail ?? t("engagement.share.linkShare")}
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    {t(
                      ROLE_NAME_KEYS[share.role as ShareRole] ??
                        "common.viewer",
                    )}
                  </Badge>
                  <select
                    value={share.role}
                    onChange={event =>
                      void updateShareRole({
                        id: share._id,
                        role: event.target.value as ShareRole,
                      }).catch(err =>
                        setError(
                          err instanceof Error
                            ? err.message
                            : t("engagement.share.couldNotChangeRole"),
                        ),
                      )
                    }
                    className="h-7 rounded-md border bg-background px-1 text-xs"
                    aria-label={t("engagement.share.roleFor", {
                      email:
                        share.sharedWithEmail ??
                        t("engagement.share.shareFallback"),
                    })}
                  >
                    {(Object.keys(ROLE_LABEL_KEYS) as ShareRole[]).map(
                      value => (
                        <option key={value} value={value}>
                          {t(ROLE_NAME_KEYS[value])}
                        </option>
                      ),
                    )}
                  </select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 shrink-0"
                    title={t("engagement.share.revoke")}
                    aria-label={t("engagement.share.revoke")}
                    onClick={() =>
                      void revokeShare({ id: share._id }).catch(err =>
                        setError(
                          err instanceof Error
                            ? err.message
                            : t("engagement.share.couldNotRevoke"),
                        ),
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {shares && shares.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {t("engagement.share.nobodyElse")}
            </p>
          )}
          {note && (
            <p className="text-xs text-muted-foreground" role="status">
              {note}
            </p>
          )}
          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
