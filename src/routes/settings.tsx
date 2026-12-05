import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Mail, ShieldCheck, User, UserPlus, UserX } from "lucide-react";
import { useAuth } from "../lib/auth";
import { toast } from "react-toastify";
import { getSupabase } from "../lib/supabase";
import { useWorkspace } from "../components/WorkspaceStore";
import { btnPrimary, btnGhost, inputClass, Labeled } from "../components/Fields";
import { seo } from "../meku-seo";

export const Route = createFileRoute("/settings")({
  ssr: false,
  head: () => seo({ title: "Settings", path: "/settings", noindex: true }),
  component: SettingsPage,
});

export default function SettingsPage() {
  const { user, organization, memberRole, signOut } = useAuth();
  const { organizations, currentOrganization } = useWorkspace();
  const navigate = useNavigate();
  const [inviteEmail, setInviteEmail] = useState("");
  [inviteEmail];

  const isOwner = memberRole === "owner";
  const isAdmin = memberRole === "owner" || memberRole === "admin";

  const onInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !currentOrganization) return;
    const sb = getSupabase();
    if (!sb) return;
    const { data, error } = await (sb as any).rpc("invite_partner", {
        p_organization_id: currentOrganization.id,
        p_email: inviteEmail,
        p_role: "member",
        p_invited_by: user.id,
      });
    if (error) {
      toast.error(error.message || "Failed to send invitation");
    } else {
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
    }
  };

  const onRevoke = async (invitationId: string) => {
    if (!currentOrganization) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await (sb as any).rpc("revoke_invitation", { p_invitation_id: invitationId, p_organization_id: currentOrganization.id });
    if (error) {
      toast.error(error.message || "Failed to revoke invitation");
    } else {
      toast.success("Invitation revoked");
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Settings & Members</h1>
      </div>

      <section aria-label="Your account" className="mt-12 space-y-6 border-t border-border pt-8">
        <h2 className="text-sm font-semibold text-foreground">Your account</h2>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary">
              <User className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{user?.email ?? "Unknown user"}</p>
              <p className="text-xs text-muted-foreground">Role: {memberRole ?? "member"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className={btnGhost}
          >
            <UserX className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </section>

      {currentOrganization && (
        <>
          <section aria-label="Organization" className="mt-12 space-y-6 border-t border-border pt-8">
            <h2 className="text-sm font-semibold text-foreground">Organization</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary">
                  <ShieldCheck className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{currentOrganization.name}</p>
                  <p className="text-xs text-muted-foreground">{currentOrganization.slug}</p>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Members" className="mt-8 space-y-6 border-t border-border pt-8">
            <h2 className="text-sm font-semibold text-foreground">Team members</h2>
            <p className="text-xs text-muted-foreground">
              Both partners share the same organization and workspace data. Invitations are single-use and expire after 7 days.
            </p>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                    Y
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">You (owner)</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                </div>
                {isOwner && (
                  <span className="text-[10px] font-medium text-forest">Owner</span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Partner (pending invitation)</span>
                <span>Not yet joined</span>
              </div>
            </div>
          </section>

          {isAdmin && (
            <section aria-label="Invitations" className="mt-8 space-y-6 border-t border-border pt-8">
              <h2 className="text-sm font-semibold text-foreground">Invite partner</h2>
              <form onSubmit={onInvite} className="space-y-4 no-validate">
                <Labeled label="Partner email address">
                  <input
                    name="email"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className={inputClass}
                    placeholder="partner@agency.com"
                    required
                  />
                </Labeled>
                <button type="submit" className={btnPrimary}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Send invitation
                </button>
              </form>
              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">Pending invitations</h3>
                <p className="text-xs text-muted-foreground">No pending invitations.</p>
              </div>
            </section>
          )}
        </>
      )}

      <nav className="mt-12 flex items-center gap-4 border-t border-border pt-8">
        <Link to="/" className={btnGhost}>
          Back to dashboard
        </Link>
      </nav>
    </div>
  );
}
