import { Link } from "@tanstack/react-router";
import { Activity, Building2, Briefcase, FileText, FolderKanban, LayoutDashboard, MessageSquare, Settings } from "lucide-react";
import { useWorkspace } from "./WorkspaceStore";
import { useAuth } from "../lib/auth";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/projects", label: "Projects", icon: FolderKanban, exact: false },
  { to: "/documents", label: "Documents", icon: FileText, exact: false },
  { to: "/feedback", label: "Feedback", icon: MessageSquare, exact: false },
  { to: "/activity", label: "Activity", icon: Activity, exact: false },
  { to: "/settings", label: "Settings", icon: Settings, exact: false },
] as const;

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { workspace, setWorkspace, allProjects, workingOn, setWorkingOn, members } = useWorkspace();
  const { user } = useAuth();
  // Partner = the other member of the organization (real registration data,
  // never a hardcoded placeholder). Membership is separate from presence.
  const partner = members.find((m) => m.id !== user?.id);

  return (
    <div className="flex h-full flex-col gap-8 p-6">
      <div role="group" aria-label="Workspace" className="space-y-1">
        <button
          type="button"
          aria-pressed={workspace === "client"}
          onClick={() => setWorkspace("client")}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
            workspace === "client" ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"
          }`}
        >
          <Briefcase className="h-5 w-5" aria-hidden="true" />
          Client work
        </button>
        <button
          type="button"
          aria-pressed={workspace === "company"}
          onClick={() => setWorkspace("company")}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
            workspace === "company" ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"
          }`}
        >
          <Building2 className="h-5 w-5" aria-hidden="true" />
          Company
        </button>
      </div>

      <nav aria-label="Primary" className="space-y-1">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            activeOptions={{ exact: item.exact }}
            className="flex items-center gap-3 rounded-lg border-l-2 border-transparent px-3 py-2.5 text-sm text-muted-foreground transition-all duration-200 hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            activeProps={{ className: "border-foreground bg-secondary font-medium text-foreground" }}
          >
            <item.icon className="h-5 w-5" aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="working-now" className="space-y-3">
        <h2 id="working-now" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Working now
        </h2>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
              Y
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">You</p>
              <select
                aria-label="What you are working on"
                value={workingOn}
                onChange={(e) => setWorkingOn(e.target.value)}
                className="mt-1 w-full truncate rounded-lg border border-border bg-white px-2 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50"
              >
                <option value="">Not working on anything</option>
                {allProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium text-muted-foreground">
              {partner ? partner.initials : "P"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{partner ? partner.name : "Partner"}</p>
              {partner ? (
                <p className="truncate text-xs text-muted-foreground" title={partner.email || undefined}>
                  Organization member
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Not connected</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
