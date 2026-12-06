import { Calendar, CircleEllipsis, Rocket, Users } from "lucide-react";
import { formatDate, initialsOf, useWorkspace, type Project } from "./WorkspaceStore";
import { useAuth } from "../lib/auth";

function Meta({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Calendar }) {
  return (
    <div className="min-w-[108px] flex-1 border-l border-border px-3 first:border-l-0 first:pl-0">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-1 flex items-center gap-1 text-xs font-medium whitespace-nowrap text-foreground">
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
        {value || "—"}
      </p>
    </div>
  );
}

export default function ProjectHeader({ project }: { project: Project }) {
  const { members } = useWorkspace();
  const { user } = useAuth();
  const byId = new Map(members.map((m) => [m.id, m]));

  // Shared organization projects belong to every member of the organization.
  // Show the union of project membership and organization membership so the
  // header is correct even before the repair migration has been applied.
  const memberIds = Array.from(new Set([...project.members, ...members.map((m) => m.id)]));
  const projectMembers = memberIds.map(
    (id) => byId.get(id) ?? { id, name: "Member", email: "", role: "member", initials: "?" },
  );

  return (
    <section aria-label="Project">
      <div className="mb-4 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>
          Company <span className="px-1">›</span> Projects <span className="px-1">›</span>{" "}
          <b className="text-foreground">{project.name}</b>
        </span>
        <button
          type="button"
          aria-label="Project actions"
          className="rounded-md border border-border p-2 transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <CircleEllipsis className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-charcoal">
          <Rocket className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="font-heading text-[22px] font-semibold leading-6 text-foreground">{project.name}</h1>
          <p className="mt-1 text-xs text-muted-foreground">{project.description || "No project description yet."}</p>
        </div>
      </div>
      <div className="mt-5 flex overflow-x-auto border-y border-border py-3">
        <Meta label="Status" value={project.status} />
        <Meta label="Start date" value={formatDate(project.start)} icon={Calendar} />
        <Meta label="Deadline" value={formatDate(project.deadline)} icon={Calendar} />
        <Meta label="Planned go-live" value={formatDate(project.goLive)} icon={Rocket} />
        <Meta label="Actual go-live" value={formatDate(project.actualGoLive)} icon={Calendar} />
        <Meta
          label="Members"
          value={`${projectMembers.length} member${projectMembers.length === 1 ? "" : "s"}`}
          icon={Users}
        />
        {projectMembers.length > 0 && (
          <div className="flex items-center gap-1.5 border-l border-border px-3" aria-label="Project member names">
            {projectMembers.map((m) => (
              <span
                key={m.id}
                title={`${m.name}${m.email ? ` · ${m.email}` : ""}${m.id === user?.id ? " (you)" : ""}`}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-secondary text-[10px] font-semibold text-foreground"
              >
                {m.initials || initialsOf(m.name)}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
