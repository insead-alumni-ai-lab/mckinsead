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
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type ShareRole = "viewer" | "commenter" | "editor";

const ROLE_LABELS: Record<ShareRole, string> = {
  viewer: "Viewer — view & export only",
  commenter: "Commenter — view, export & chat",
  editor: "Editor — edit & generate too",
};

export function SharePanel({
  engagementId,
  open,
  onOpenChange,
}: {
  engagementId: Id<"engagements">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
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
        `Invited ${email.trim()} as ${role}. Send them the link below — access starts when they sign in with that email.`,
      );
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not invite.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setNote("Link copied. Send it to the people you invited.");
    } catch {
      setError("Could not copy — copy the link manually below.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="size-5" />
            Share this engagement
          </DialogTitle>
          <DialogDescription>
            Invite your co-founder, board member or adviser. We don't send
            invite emails yet — copy the link and send it yourself. Access
            starts when they sign in with the invited email address.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="email"
              placeholder="name@company.com"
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
              aria-label="Role"
            >
              {(Object.keys(ROLE_LABELS) as ShareRole[]).map(value => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={busy || !email.trim()}
              onClick={() => void handleInvite()}
            >
              {busy && <Loader2 className="size-3 animate-spin" />}
              Invite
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
              Copy link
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
                    {share.sharedWithEmail ?? "Link share"}
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    {share.role}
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
                            : "Could not change role.",
                        ),
                      )
                    }
                    className="h-7 rounded-md border bg-background px-1 text-xs"
                    aria-label={`Role for ${share.sharedWithEmail ?? "share"}`}
                  >
                    {(Object.keys(ROLE_LABELS) as ShareRole[]).map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 shrink-0"
                    title="Revoke access"
                    aria-label="Revoke access"
                    onClick={() =>
                      void revokeShare({ id: share._id }).catch(err =>
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Could not revoke access.",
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
              Nobody else has access yet.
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
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
